package controller

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/lib/pq"
)

// ShareContractRequest for POST /contracts/:id/share
type ShareContractRequest struct {
	RecipientEmails []string `json:"recipientEmails" binding:"required"`
	Message         string   `json:"message"`
	TTLDays         int      `json:"ttlDays"`
}

// ShareContractResponse for share endpoint
type ShareContractResponse struct {
	Recipients []RecipientShareInfo `json:"recipients"`
}

type RecipientShareInfo struct {
	Email     string `json:"email"`
	ShareLink string `json:"shareLink"`
}

// UpdateContractRequest for PUT /contracts/:id
type UpdateContractRequest struct {
	Parameters     map[string]interface{}     `json:"parameters"`
	Status         *string                    `json:"status"`
	FileData       map[string]interface{}     `json:"fileData"`
	Metadata       map[string]interface{}     `json:"metadata"`
	Content        *string                    `json:"content"`
	Parties        []CreateContractPartyInput `json:"parties"`
	SignatoriesIDs []string                   `json:"signatoriesIds"`
}

// UpdateContractStatusRequest for PUT /contracts/:id/status
type UpdateContractStatusRequest struct {
	Status   string  `json:"status" binding:"required"`
	FileHash *string `json:"fileHash"`
}

// GeneratePublicShareLinkRequest for POST /contracts/:id/public-share
type GeneratePublicShareLinkRequest struct {
	TTLDays int `json:"ttlDays"`
}

// GetContracts returns all contracts for current user (creator or signatory).
// Implements auto-register: for EmailVerified users, finds active share tokens by email,
// adds user to SignatoriesIDs and ContractParty, updates recipientID in token.
// @Summary Получить контракты
// @Description Получает список контрактов пользователя
// @Tags Contracts
// @Accept json
// @Produce json
// @Success 200 {array} models.Contract
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /contracts [get]
func (c *Controller) GetContracts(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Auto-register: for user with EmailVerified, find active share tokens by email
	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err == nil && user != nil && user.EmailVerified && user.Email != "" {
		tokens, err := c.storage.ContractShare.GetActiveByEmail(ctx, user.Email)
		if err == nil {
			for _, st := range tokens {
				contract, err := c.storage.Contract.GetByDBID(ctx, st.ContractID)
				if err != nil || contract == nil {
					continue
				}
				// Check if user already in signatories
				found := false
				for _, sid := range contract.SignatoriesIDs {
					if sid == userID {
						found = true
						break
					}
				}
				if !found {
					_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
					// Add ContractParty for user
					party := &models.ContractParty{
						PartyID:    user.Email,
						Parameters: map[string]interface{}{},
						ContractID: contract.ID,
					}
					_ = c.storage.ContractParty.Create(ctx, party)
					_ = c.storage.ContractShare.UpdateRecipientID(ctx, st.ID, userID)
				}
			}
		}
	}

	contracts, err := c.storage.Contract.GetByUserID(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting contracts by user ID: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contracts_get_failed"})
		return
	}

	// Fallback: for EmailVerified users, include contracts where user's email matches partyId
	if user != nil && user.EmailVerified && user.Email != "" {
		byEmail, err := c.storage.Contract.GetByPartyEmail(ctx, user.Email)
		if err == nil && len(byEmail) > 0 {
			seen := make(map[uint]bool)
			for _, contr := range contracts {
				seen[contr.ID] = true
			}
			for _, contract := range byEmail {
				if !seen[contract.ID] {
					// Auto-register user as signatory for subsequent requests
					found := false
					for _, sid := range contract.SignatoriesIDs {
						if sid == userID {
							found = true
							break
						}
					}
					if !found {
						_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
					}
					contracts = append(contracts, contract)
					seen[contract.ID] = true
				}
			}
		}
	}

	// Enrich parties with user data (PhotoURL)
	c.enrichPartiesWithUserData(ctx, contracts)

	ctx.JSON(http.StatusOK, gin.H{"contracts": contracts})
}

// CreateContractRequest for creating a contract.
type CreateContractRequest struct {
	TemplateID     string                     `json:"templateId" binding:"required"`
	Parameters     map[string]interface{}     `json:"parameters"`
	Parties        []CreateContractPartyInput `json:"parties"`
	SignatoriesIDs []string                   `json:"signatoriesIds"`
	ContractKey    string                     `json:"contractKey"`
}

type CreateContractPartyInput struct {
	PartyID    string                 `json:"partyId"`
	Parameters map[string]interface{} `json:"parameters"`
	Role       int                    `json:"role"`
	RoleName   string                 `json:"roleName"`
	Type       string                 `json:"type"`
	LevelName  string                 `json:"levelName"`
}

// CreateContract создает новый контракт в статусе DRAFT.
// @Summary Создать новый контракт
// @Description Создает новый контракт в статусе DRAFT
// @Tags Contracts
// @Accept json
// @Produce json
// @Param request body CreateContractRequest true "Данные контракта"
// @Success 201 {object} models.Contract
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /contracts [post]
func (c *Controller) CreateContract(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err != nil || user == nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "user_not_found"})
		return
	}
	if user.ContractsRemaining <= 0 {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "contract_limit_reached", "message": "No contracts remaining"})
		return
	}

	var req CreateContractRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}

	if req.TemplateID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "template_id_required"})
		return
	}

	// Ensure creator is among signatories.
	signatories := req.SignatoriesIDs
	found := false
	for _, id := range signatories {
		if id == userID {
			found = true
			break
		}
	}
	if !found {
		signatories = append([]string{userID}, signatories...)
	}

	contractID := uuid.New().String()
	contract := &models.Contract{
		ExternalID:     contractID,
		TemplateID:     req.TemplateID,
		CreatorID:      userID,
		SignatoriesIDs: pq.StringArray(signatories),
		Status:         models.ContractStatusDraft,
		Parameters:     req.Parameters,
		FileData:       map[string]interface{}{},
		Metadata:       map[string]interface{}{},
		ContractKey:    req.ContractKey,
	}

	if err := c.storage.Contract.Create(ctx, contract); err != nil {
		c.log.Errorf("error creating contract: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_creation_failed"})
		return
	}

	if err := c.storage.User.DecrementContractsRemaining(ctx, user.ID); err != nil {
		c.log.Warnf("failed to decrement contracts remaining for user %d: %v", user.ID, err)
	}

	// Create parties.
	var createdParties []*models.ContractParty
	for _, p := range req.Parties {
		party := &models.ContractParty{
			PartyID:    p.PartyID,
			Parameters: p.Parameters,
			Role:       p.Role,
			RoleName:   p.RoleName,
			Type:       p.Type,
			LevelName:  p.LevelName,
			ContractID: contract.ID,
		}
		if err := c.storage.ContractParty.Create(ctx, party); err != nil {
			c.log.Errorf("error creating contract party: %v", err)
		} else {
			createdParties = append(createdParties, party)
		}
	}

	// Generate contract content
	c.log.Infof("Fetching template with ID: %s", req.TemplateID)
	template, err := c.storage.Template.GetByID(ctx, req.TemplateID)
	if err != nil {
		c.log.Errorf("failed to fetch template %s: %v", req.TemplateID, err)
	} else if template == nil {
		c.log.Warnf("template %s not found (nil)", req.TemplateID)
	} else {
		c.log.Infof("Template found: %s, generating content...", template.Name)
		content, err := c.services.ContractGenerator.GenerateContract(template, req.Parameters, createdParties)
		if err == nil {
			c.log.Infof("Content generated successfully, updating contract...")
			contract.FileData = content
			if err := c.storage.Contract.Update(ctx, contract); err != nil {
				c.log.Errorf("failed to update contract with generated content: %v", err)
			} else {
				c.log.Infof("Contract updated successfully with generated content")
			}
		} else {
			c.log.Errorf("failed to generate contract content: %v", err)
		}
	}

	// Send email notifications and create in-app notifications for all parties
	go func() {
		contractTitle := "Contract"
		if titleParam, ok := req.Parameters["title"].(string); ok && titleParam != "" {
			contractTitle = titleParam
		} else if template != nil {
			contractTitle = template.Name
		}

		contractType := "Legal Document"
		if template != nil {
			contractType = template.Name
		}

		// Get backend URL for share link generation
		backendURL := c.cfg.AppConfig.Api.BaseURL
		if backendURL == "" {
			backendURL = "http://localhost:8006"
		}

		// Get creator name for notifications
		creator, _ := c.storage.User.GetByEmail(ctx, userID)
		creatorName := userID
		if creator != nil {
			if creator.FirstName != "" {
				creatorName = creator.FirstName
				if creator.LastName != "" {
					creatorName += " " + creator.LastName
				}
			}
		}

		// Collect recipient IDs for notification
		var recipientIDs []string

		for _, party := range createdParties {
			if party.PartyID == "" {
				continue
			}

			// Skip the creator (don't send notification to yourself)
			if party.PartyID != userID {
				recipientIDs = append(recipientIDs, party.PartyID)
			}

			// Extract party name from parameters
			var partyParams map[string]interface{}
			if party.Parameters != nil {
				partyParams = party.Parameters
			}

			recipientName := "User"
			if name, ok := partyParams["name"].(string); ok && name != "" {
				recipientName = name
			} else {
				recipientName = party.PartyID
			}

			// Generate share token for this recipient (30 days validity)
			shareToken, err := c.services.ContractShare.GenerateShareToken(
				contract.ExternalID,
				"",
				party.PartyID, // recipient email
				30*24*time.Hour,
			)
			if err != nil {
				c.log.Errorf("failed to generate share token for %s: %v", party.PartyID, err)
				continue
			}

			// Save share token to database
			shareTokenModel := &models.ContractShareToken{
				Token:          shareToken,
				ContractID:     contract.ID,
				RecipientEmail: party.PartyID,
				ExpiresAt:      time.Now().UTC().Add(30 * 24 * time.Hour),
			}
			if err := c.storage.ContractShare.Create(ctx, shareTokenModel); err != nil {
				c.log.Errorf("failed to save share token for %s: %v", party.PartyID, err)
				continue
			}

			// Generate view link with share token
			contractURL := fmt.Sprintf("%s/api/v1/contracts/view/%s", backendURL, shareToken)

			// Send signature request email
			err = c.services.Email.SendSignatureRequest(
				party.PartyID, // email
				recipientName,
				contractTitle,
				contractURL,
				contractType,
			)

			if err != nil {
				c.log.Warnf("failed to send email to %s: %v", party.PartyID, err)
			} else {
				c.log.Infof("📧 Signature request email sent to %s with share link", party.PartyID)
			}
		}

		// Create in-app notifications for all recipients (except creator)
		if len(recipientIDs) > 0 {
			err := c.services.Notification.NotifySignatureRequested(
				ctx,
				contract.ExternalID,
				contractTitle,
				recipientIDs,
				creatorName,
			)
			if err != nil {
				c.log.Errorf("failed to create signature request notifications: %v", err)
			} else {
				c.log.Infof("📬 Created signature request notifications for %d recipients", len(recipientIDs))
			}
		}
	}()

	ctx.JSON(http.StatusCreated, contract)
}

// SignContractRequest is simplified signature payload.
type SignContractRequest struct {
	FileHash      string `json:"fileHash" binding:"required"`
	SignatureData string `json:"signatureData" binding:"required"`
}

// GetSignaturesResponse represents response with contract signatures.
type GetSignaturesResponse struct {
	ContractID uint                 `json:"contractId"`
	Signatures models.SignatureData `json:"signatures"`
}

// SignContract сохраняет подпись пользователя и обновляет статус.
// @Summary Sign a contract
// @Description Saves a user's signature for a contract
// @Tags Contracts
// @Accept json
// @Produce json
// @Param id path string true "Contract ID (external or numeric)"
// @Param request body SignContractRequest true "Signature data"
// @Success 200 {object} models.SignatureData
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /contracts/{id}/sign [post]
func (c *Controller) SignContract(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err != nil || user == nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "user_not_found"})
		return
	}
	if !user.EmailVerified {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "email_not_verified", "message": "Email must be verified before signing"})
		return
	}

	contractID := ctx.Param("id")
	if contractID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_contract_id"})
		return
	}

	contract, err := c.resolveContract(ctx, contractID)
	if err != nil {
		c.log.Errorf("error getting contract: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_get_failed"})
		return
	}
	if contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	// Determine partyID: prefer email if found in contract.Parties, else userID
	partyID := userID
	for _, p := range contract.Parties {
		if p.PartyID == user.Email && user.Email != "" {
			partyID = user.Email
			break
		}
	}

	// Create ContractParty if missing (user is signatory but not in parties)
	partyFound := false
	for _, p := range contract.Parties {
		if p.PartyID == partyID || p.PartyID == userID {
			partyFound = true
			break
		}
	}
	if !partyFound {
		party := &models.ContractParty{
			PartyID:    partyID,
			Parameters: map[string]interface{}{},
			ContractID: contract.ID,
		}
		if err := c.storage.ContractParty.Create(ctx, party); err != nil {
			c.log.Errorf("error creating contract party: %v", err)
		} else {
			_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
			contract.Parties = append(contract.Parties, *party)
		}
	}

	var req SignContractRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}

	sigRec, err := c.storage.ContractSignature.GetByContractID(ctx, contract.ID)
	if err != nil {
		c.log.Errorf("error getting contract signature: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_get_signatures_failed"})
		return
	}

	signatureData := models.SignatureData{
		FileHash:   req.FileHash,
		Signatures: []models.UserSignature{},
	}
	if sigRec != nil && sigRec.Signatures != nil {
		if sigRec.Signatures != nil { data := sigRec.Signatures
			if fh, ok := data["fileHash"].(string); ok {
				signatureData.FileHash = fh
			}
			if sigs, ok := data["signatures"].([]interface{}); ok {
				for _, sVal := range sigs {
					if m, ok := sVal.(map[string]interface{}); ok {
						us := models.UserSignature{}
						if uid, ok := m["userId"].(string); ok {
							us.UserID = uid
						}
						if sd, ok := m["signatureData"].(string); ok {
							us.SignatureData = sd
						}
						if sa, ok := m["signedAt"].(string); ok {
							us.SignedAt = sa
						}
						signatureData.Signatures = append(signatureData.Signatures, us)
					}
				}
			}
		}
	}

	now := time.Now().UTC().Format(time.RFC3339)
	updated := false
	for i, sVal := range signatureData.Signatures {
		if sVal.UserID == partyID || sVal.UserID == userID {
			signatureData.Signatures[i].SignatureData = req.SignatureData
			signatureData.Signatures[i].SignedAt = now
			signatureData.Signatures[i].UserID = partyID
			updated = true
			break
		}
	}
	if !updated {
		signatureData.Signatures = append(signatureData.Signatures, models.UserSignature{
			UserID:        partyID,
			SignatureData: req.SignatureData,
			SignedAt:      now,
		})
	}

	jsonbData := map[string]interface{}{
		"fileHash":   signatureData.FileHash,
		"signatures": signatureData.Signatures,
	}

	if sigRec != nil {
		sigRec.Signatures = jsonbData
		if err := c.storage.ContractSignature.Update(ctx, sigRec); err != nil {
			c.log.Errorf("error updating contract signature: %v", err)
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_signature_update_failed"})
			return
		}
	} else {
		sigRec = &models.ContractSignature{
			ContractID: contract.ID,
			Signatures: jsonbData,
		}
		if err := c.storage.ContractSignature.Create(ctx, sigRec); err != nil {
			c.log.Errorf("error creating contract signature: %v", err)
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_signature_create_failed"})
			return
		}
	}

	// Persist fileHash on contract if not yet set
	if contract.FileHash == "" {
		contract.FileHash = req.FileHash
	}

	// Reload contract to get latest Parties (in case a second signatory was added in another request)
	reloadedContract, err := c.resolveContract(ctx, contractID)
	if err != nil {
		c.log.Errorf("error reloading contract after signing: %v", err)
		reloadedContract = contract
	} else if reloadedContract != nil {
		contract = reloadedContract
	}

	// Status update: signed if all parties have signed. Supports single-party contracts.
	totalSignatories := len(contract.Parties)
	totalSignatures := len(signatureData.Signatures)
	if totalSignatories > 0 {
		var newStatus models.ContractStatus
		if totalSignatures >= totalSignatories {
			newStatus = models.ContractStatusSigned
			c.log.Infof("contract %s fully signed: %d/%d signatures", contract.ExternalID, totalSignatures, totalSignatories)
		} else if totalSignatures > 0 {
			newStatus = models.ContractStatusPartiallySigned
			c.log.Infof("contract %s partially signed: %d/%d signatures", contract.ExternalID, totalSignatures, totalSignatories)
		}
		if newStatus != "" {
			contract.Status = newStatus
			// Update metadata.status to match contract status
			if contract.Metadata == nil {
				contract.Metadata = make(map[string]interface{})
			}
			metadataMap := contract.Metadata
			if metadataMap == nil {
				metadataMap = make(map[string]interface{})
				if contract.Metadata != nil {
					metadataMap["data"] = contract.Metadata
				}
			}
			metadataMap["status"] = string(newStatus)
			contract.Metadata = metadataMap
		}
	}
	// Persist contract (fileHash, status, metadata)
	if err := c.storage.Contract.Update(ctx, contract); err != nil {
		c.log.Errorf("error updating contract: %v", err)
	}

	// Create notifications for other parties
	go func() {
		contractTitle := "Contract"
		if contract.Parameters != nil {
			if contract.Parameters != nil { params := contract.Parameters
				if titleParam, ok := params["title"].(string); ok && titleParam != "" {
					contractTitle = titleParam
				}
			}
		}

		signerName := user.Email
		if user.FirstName != "" {
			signerName = user.FirstName
			if user.LastName != "" {
				signerName += " " + user.LastName
			}
		}

		// Notify all other parties (not the signer)
		var recipientIDs []string
		for _, sid := range contract.SignatoriesIDs {
			if sid != userID {
				recipientIDs = append(recipientIDs, sid)
			}
		}

		if len(recipientIDs) > 0 {
			if totalSignatures >= totalSignatories {
				// Contract fully signed - notify everyone
				_ = c.services.Notification.NotifyContractFullySigned(ctx, contract.ExternalID, contractTitle, recipientIDs)
			} else {
				// Partially signed - notify others about this signature
				_ = c.services.Notification.NotifyContractSigned(ctx, contract.ExternalID, contractTitle, recipientIDs, signerName, user.Email)
			}
		}
	}()

	ctx.JSON(http.StatusOK, GetSignaturesResponse{
		ContractID: contract.ID,
		Signatures: signatureData,
	})
}

// resolveContract finds contract either by numeric DB ID or by external ID.
func (c *Controller) resolveContract(ctx *gin.Context, id string) (*models.Contract, error) {
	if id == "" {
		return nil, nil
	}
	// Try numeric ID first.
	if num, err := strconv.ParseUint(id, 10, 64); err == nil {
		return c.storage.Contract.GetByDBID(ctx, uint(num))
	}
	// Fallback to external ID.
	return c.storage.Contract.GetByID(ctx, id)
}

// enrichPartiesWithUserData loads User by email for each party with PartyID (email) and fills PhotoURL.
func (c *Controller) enrichPartiesWithUserData(ctx *gin.Context, contracts []models.Contract) {
	for i := range contracts {
		for j := range contracts[i].Parties {
			partyID := contracts[i].Parties[j].PartyID
			if partyID == "" || !strings.Contains(partyID, "@") {
				continue
			}
			user, err := c.storage.User.GetByEmail(ctx, partyID)
			if err != nil || user == nil {
				continue
			}
			contracts[i].Parties[j].PhotoURL = user.PhotoURL
		}
	}
}

func getStatusesForCategory(category string) map[models.ContractStatus]bool {
	switch category {
	case "drafts":
		return map[models.ContractStatus]bool{models.ContractStatusDraft: true}
	case "onSigning":
		return map[models.ContractStatus]bool{
			models.ContractStatusPendingSignature: true,
			models.ContractStatusReadyForSign:     true,
			models.ContractStatusPartiallySigned:  true,
		}
	case "signed":
		return map[models.ContractStatus]bool{models.ContractStatusSigned: true}
	case "archived":
		return map[models.ContractStatus]bool{
			models.ContractStatusDeclined:  true,
			models.ContractStatusExpired:   true,
			models.ContractStatusCancelled: true,
		}
	default:
		return nil
	}
}

// GetContractByID returns contract details. Handles invite_token and email for auto-binding user.
// @Summary Получить контракт по ID
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Param invite_token query string false "Invite token for auto-binding"
// @Param email query string false "Email for auto-binding"
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id} [get]
func (c *Controller) GetContractByID(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	if contractID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_contract_id"})
		return
	}

	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	// Auto-bind: invite_token + email
	inviteToken := ctx.Query("invite_token")
	email := ctx.Query("email")
	if inviteToken != "" && email != "" {
		user, _ := c.storage.User.GetByEmail(ctx, userID)
		if user != nil && user.Email == email {
			shareToken, _ := c.storage.ContractShare.GetByToken(ctx, inviteToken)
			if shareToken != nil && shareToken.ContractID == contract.ID && shareToken.RecipientEmail == email {
				// Add user to signatories if not already
				found := false
				for _, sid := range contract.SignatoriesIDs {
					if sid == userID {
						found = true
						break
					}
				}
				if !found {
					_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
					party := &models.ContractParty{PartyID: user.Email, ContractID: contract.ID}
					_ = c.storage.ContractParty.Create(ctx, party)
					_ = c.storage.ContractShare.UpdateRecipientID(ctx, shareToken.ID, userID)
					contract, _ = c.resolveContract(ctx, contractID)
				}
			}
		}
	}

	// Check access
	hasAccess := contract.CreatorID == userID
	for _, sid := range contract.SignatoriesIDs {
		if sid == userID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	c.enrichPartiesWithUserData(ctx, []models.Contract{*contract})
	ctx.JSON(http.StatusOK, contract)
}

// UpdateContract updates contract parameters, status, fileData, metadata, parties.
// @Summary Обновить контракт
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id} [put]
func (c *Controller) UpdateContract(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}
	if contract.CreatorID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_can_update"})
		return
	}

	var req UpdateContractRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}

	if req.Parameters != nil {
		contract.Parameters = req.Parameters
	}
	if req.Status != nil {
		contract.Status = models.ContractStatus(*req.Status)
	}
	if req.FileData != nil {
		contract.FileData = req.FileData
	}
	if req.Metadata != nil {
		contract.Metadata = req.Metadata
	}
	if req.Content != nil {
		contract.Content = *req.Content
	}
	if req.SignatoriesIDs != nil {
		contract.SignatoriesIDs = pq.StringArray(req.SignatoriesIDs)
	}

	if err := c.storage.Contract.Update(ctx, contract); err != nil {
		c.log.Errorf("error updating contract: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_update_failed"})
		return
	}

	if req.Parties != nil && contract.Status != models.ContractStatusSigned {
		creatorUser, _ := c.storage.User.GetByID(ctx, contract.CreatorID)
		creatorPartyID := contract.CreatorID
		if creatorUser != nil && creatorUser.Email != "" {
			creatorPartyID = creatorUser.Email
		}
		for _, p := range req.Parties {
			if p.PartyID == creatorPartyID || p.PartyID == contract.CreatorID {
				continue
			}
			params := p.Parameters
			if params != nil {
				if d, ok := params["data"].(map[string]interface{}); ok {
					params = d
				}
			}
			existingIdx := -1
			for i := range contract.Parties {
				if contract.Parties[i].PartyID == p.PartyID {
					existingIdx = i
					break
				}
			}
			if existingIdx >= 0 {
				party := &contract.Parties[existingIdx]
				party.Parameters = params
				party.Role = p.Role
				party.RoleName = p.RoleName
				party.Type = p.Type
				party.LevelName = p.LevelName
				_ = c.storage.ContractParty.Update(ctx, party)
			} else {
				party := &models.ContractParty{
					PartyID:    p.PartyID,
					Parameters: params,
					Role:       p.Role,
					RoleName:   p.RoleName,
					Type:       p.Type,
					LevelName:  p.LevelName,
					ContractID: contract.ID,
				}
				_ = c.storage.ContractParty.Create(ctx, party)
			}
		}
	}

	// Reload contract with parties
	contract, _ = c.resolveContract(ctx, contractID)
	ctx.JSON(http.StatusOK, contract)
}

// DeleteContract deletes contract (creator only).
// @Summary Удалить контракт
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id} [delete]
func (c *Controller) DeleteContract(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}
	if contract.CreatorID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_can_delete"})
		return
	}

	if err := c.storage.Contract.Delete(ctx, contract.ExternalID); err != nil {
		c.log.Errorf("error deleting contract: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contract_delete_failed"})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// SearchContracts returns contracts matching filters.
// @Summary Поиск контрактов
// @Tags Contracts
// @Param q query string false "Search query"
// @Param contractType query string false "Contract type"
// @Param parties query string false "Parties filter"
// @Param jurisdiction query string false "Jurisdiction"
// @Param dateFrom query string false "Date from"
// @Param dateTo query string false "Date to"
// @Param status query string false "Status"
// @Security BearerAuth
// @Router /contracts/search [get]
func (c *Controller) SearchContracts(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	filters := storage.ContractSearchFilters{
		Query:        ctx.Query("q"),
		ContractType: ctx.Query("contractType"),
		Parties:      ctx.Query("parties"),
		Jurisdiction: ctx.Query("jurisdiction"),
		Status:       ctx.Query("status"),
	}
	if df := ctx.Query("dateFrom"); df != "" {
		if t, err := time.Parse(time.RFC3339, df); err == nil {
			filters.DateFrom = &t
		}
	}
	if dt := ctx.Query("dateTo"); dt != "" {
		if t, err := time.Parse(time.RFC3339, dt); err == nil {
			filters.DateTo = &t
		}
	}

	contracts, err := c.storage.Contract.Search(ctx, filters, userID)
	if err != nil {
		c.log.Errorf("error searching contracts: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "search_failed"})
		return
	}
	c.enrichPartiesWithUserData(ctx, contracts)
	ctx.JSON(http.StatusOK, gin.H{"contracts": contracts})
}

// GetContractsByStatus returns contracts by status.
// @Summary Контракты по статусу
// @Tags Contracts
// @Param status query string true "Status"
// @Security BearerAuth
// @Router /contracts/by-status [get]
func (c *Controller) GetContractsByStatus(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	status := ctx.Query("status")
	if status == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "status_required"})
		return
	}

	contracts, err := c.storage.Contract.GetByStatus(ctx, userID, models.ContractStatus(status))
	if err != nil {
		c.log.Errorf("error getting contracts by status: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contracts_get_failed"})
		return
	}
	c.enrichPartiesWithUserData(ctx, contracts)
	ctx.JSON(http.StatusOK, gin.H{"contracts": contracts})
}

// GetContractsByCategory returns contracts by category (drafts, onSigning, signed, archived).
// When category is empty, returns all four groups as ContractsByStatusResponse.
// @Summary Контракты по категории
// @Tags Contracts
// @Param category query string false "Category (empty = all)"
// @Security BearerAuth
// @Router /contracts/by-category [get]
func (c *Controller) GetContractsByCategory(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	category := ctx.Query("category")

	if category == "" {
		drafts, _ := c.storage.Contract.GetByStatusCategory(ctx, userID, "drafts")
		onSigning, _ := c.storage.Contract.GetByStatusCategory(ctx, userID, "onSigning")
		signed, _ := c.storage.Contract.GetByStatusCategory(ctx, userID, "signed")
		archived, _ := c.storage.Contract.GetByStatusCategory(ctx, userID, "archived")

		// Fallback: add contracts from GetByPartyEmail for EmailVerified users
		user, err := c.storage.User.GetByEmail(ctx, userID)
		if err == nil && user != nil && user.EmailVerified && user.Email != "" {
			byEmail, err := c.storage.Contract.GetByPartyEmail(ctx, user.Email)
			if err == nil && len(byEmail) > 0 {
				seenAll := make(map[uint]bool)
				for _, contr := range drafts {
					seenAll[contr.ID] = true
				}
				for _, contr := range onSigning {
					seenAll[contr.ID] = true
				}
				for _, contr := range signed {
					seenAll[contr.ID] = true
				}
				for _, contr := range archived {
					seenAll[contr.ID] = true
				}

				draftsStatuses := map[models.ContractStatus]bool{models.ContractStatusDraft: true}
				onSigningStatuses := map[models.ContractStatus]bool{
					models.ContractStatusReadyForSign:    true,
					models.ContractStatusPartiallySigned: true,
				}
				signedStatuses := map[models.ContractStatus]bool{models.ContractStatusSigned: true}
				archivedStatuses := map[models.ContractStatus]bool{
					models.ContractStatusDeclined:  true,
					models.ContractStatusExpired:   true,
					models.ContractStatusCancelled: true,
				}

				for _, contract := range byEmail {
					if seenAll[contract.ID] {
						continue
					}
					seenAll[contract.ID] = true

					found := false
					for _, sid := range contract.SignatoriesIDs {
						if sid == userID {
							found = true
							break
						}
					}
					if !found {
						_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
					}

					if draftsStatuses[contract.Status] {
						drafts = append(drafts, contract)
					} else if onSigningStatuses[contract.Status] {
						onSigning = append(onSigning, contract)
					} else if signedStatuses[contract.Status] {
						signed = append(signed, contract)
					} else if archivedStatuses[contract.Status] {
						archived = append(archived, contract)
					}
				}
			}
		}

		c.enrichPartiesWithUserData(ctx, drafts)
		c.enrichPartiesWithUserData(ctx, onSigning)
		c.enrichPartiesWithUserData(ctx, signed)
		c.enrichPartiesWithUserData(ctx, archived)
		ctx.JSON(http.StatusOK, models.ContractsByStatusResponse{
			Drafts:    drafts,
			OnSigning: onSigning,
			Signed:    signed,
			Archived:  archived,
		})
		return
	}

	contracts, err := c.storage.Contract.GetByStatusCategory(ctx, userID, category)
	if err != nil {
		c.log.Errorf("error getting contracts by category: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contracts_get_failed"})
		return
	}

	// Fallback: add contracts from GetByPartyEmail for EmailVerified users
	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err == nil && user != nil && user.EmailVerified && user.Email != "" {
		byEmail, err := c.storage.Contract.GetByPartyEmail(ctx, user.Email)
		if err == nil && len(byEmail) > 0 {
			statuses := getStatusesForCategory(category)
			seen := make(map[uint]bool)
			for _, contr := range contracts {
				seen[contr.ID] = true
			}
			for _, contract := range byEmail {
				if seen[contract.ID] || !statuses[contract.Status] {
					continue
				}
				seen[contract.ID] = true
				found := false
				for _, sid := range contract.SignatoriesIDs {
					if sid == userID {
						found = true
						break
					}
				}
				if !found {
					_ = c.storage.Contract.AddSignatory(ctx, contract.ID, userID)
				}
				contracts = append(contracts, contract)
			}
		}
	}

	c.enrichPartiesWithUserData(ctx, contracts)
	ctx.JSON(http.StatusOK, gin.H{"contracts": contracts})
}

// GetContractsByTemplate returns contracts by template ID.
// @Summary Контракты по шаблону
// @Tags Contracts
// @Param templateId path string true "Template ID"
// @Security BearerAuth
// @Router /contracts/template/{templateId} [get]
func (c *Controller) GetContractsByTemplate(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	templateID := ctx.Param("templateId")
	if templateID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "template_id_required"})
		return
	}

	contracts, err := c.storage.Contract.GetByTemplateID(ctx, userID, templateID)
	if err != nil {
		c.log.Errorf("error getting contracts by template: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "contracts_get_failed"})
		return
	}
	c.enrichPartiesWithUserData(ctx, contracts)
	ctx.JSON(http.StatusOK, gin.H{"contracts": contracts})
}

// UpdateContractStatus updates only contract status.
// @Summary Обновить статус контракта
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id}/status [put]
func (c *Controller) UpdateContractStatus(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}
	if contract.CreatorID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_can_update_status"})
		return
	}

	var req UpdateContractStatusRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}

	if err := c.storage.Contract.UpdateStatus(ctx, contract.ExternalID, models.ContractStatus(req.Status)); err != nil {
		c.log.Errorf("error updating contract status: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "status_update_failed"})
		return
	}
	contract.Status = models.ContractStatus(req.Status)

	if req.FileHash != nil && *req.FileHash != "" {
		contract.FileHash = *req.FileHash
		if err := c.storage.Contract.Update(ctx, contract); err != nil {
			c.log.Errorf("error updating contract fileHash: %v", err)
		}
	}

	ctx.JSON(http.StatusOK, contract)
}

// ShareContract shares contract with recipients via email.
// @Summary Поделиться контрактом
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id}/share [post]
func (c *Controller) ShareContract(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}
	if contract.CreatorID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_can_share"})
		return
	}

	var req ShareContractRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}
	if len(req.RecipientEmails) == 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "recipient_emails_required"})
		return
	}

	ttlDays := req.TTLDays
	if ttlDays <= 0 {
		ttlDays = 30
	}

	infos, err := c.services.ContractShare.ShareContract(ctx, contract.ExternalID, req.RecipientEmails, req.Message, ttlDays)
	if err != nil {
		c.log.Errorf("error sharing contract: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "share_failed"})
		return
	}

	recipients := make([]RecipientShareInfo, len(infos))
	for i, info := range infos {
		recipients[i] = RecipientShareInfo{Email: info.Email, ShareLink: info.ShareLink}
	}

	// Create notifications for recipients
	go func() {
		creator, err := c.storage.User.GetByEmail(ctx, userID)
		if err != nil {
			c.log.Errorf("error getting creator for notification: %v", err)
			return
		}

		contractTitle := "Contract"
		if contract.Parameters != nil {
			if contract.Parameters != nil { params := contract.Parameters
				if titleParam, ok := params["title"].(string); ok && titleParam != "" {
					contractTitle = titleParam
				}
			}
		}

		senderName := creator.Email
		if creator.FirstName != "" {
			senderName = creator.FirstName
			if creator.LastName != "" {
				senderName += " " + creator.LastName
			}
		}

		// Find recipient user IDs and create notifications
		for _, email := range req.RecipientEmails {
			recipient, err := c.storage.User.GetByEmail(ctx, email)
			if err == nil && recipient != nil {
				recipientID := fmt.Sprintf("%d", recipient.ID)
				_ = c.services.Notification.NotifyContractShared(ctx, contract.ExternalID, contractTitle, []string{recipientID}, senderName, creator.Email)
			}
		}
	}()

	ctx.JSON(http.StatusOK, ShareContractResponse{Recipients: recipients})
}

// GetPendingContracts returns contracts shared with user's email that are not yet signed.
// @Summary Ожидающие контракты
// @Tags Contracts
// @Security BearerAuth
// @Router /contracts/pending [get]
func (c *Controller) GetPendingContracts(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err != nil || user == nil || user.Email == "" {
		ctx.JSON(http.StatusOK, models.PendingContractsResponse{Contracts: []models.PendingContractItem{}, Count: 0})
		return
	}

	tokens, err := c.storage.ContractShare.GetActiveByEmail(ctx, user.Email)
	if err != nil {
		ctx.JSON(http.StatusOK, models.PendingContractsResponse{Contracts: []models.PendingContractItem{}, Count: 0})
		return
	}

	var items []models.PendingContractItem
	seen := make(map[uint]bool)
	for _, st := range tokens {
		if seen[st.ContractID] {
			continue
		}
		seen[st.ContractID] = true
		contract, err := c.storage.Contract.GetByDBID(ctx, st.ContractID)
		if err != nil || contract == nil {
			continue
		}
		sigRec, _ := c.storage.ContractSignature.GetByContractID(ctx, contract.ID)
		hasSigned := false
		if sigRec != nil && sigRec.Signatures != nil {
			if sigRec.Signatures != nil { data := sigRec.Signatures
				if sigs, ok := data["signatures"].([]interface{}); ok {
					for _, sVal := range sigs {
						if m, ok := sVal.(map[string]interface{}); ok {
							if uid, ok := m["userId"].(string); ok && (uid == userID || uid == user.Email) {
								hasSigned = true
								break
							}
						}
					}
				}
			}
		}
		if !hasSigned {
			items = append(items, models.PendingContractItem{
				Contract:  *contract,
				Token:     st.Token,
				SharedAt:  st.CreatedAt.Format(time.RFC3339),
				ExpiresAt: st.ExpiresAt.Format(time.RFC3339),
			})
		}
	}
	var contracts []models.Contract
	for i := range items {
		contracts = append(contracts, items[i].Contract)
	}
	c.enrichPartiesWithUserData(ctx, contracts)
	for i := range contracts {
		items[i].Contract = contracts[i]
	}
	ctx.JSON(http.StatusOK, models.PendingContractsResponse{Contracts: items, Count: len(items)})
}

// ViewContractByToken redirects to frontend with token (public, no JWT).
// @Summary Просмотр контракта по токену (редирект)
// @Tags Contracts
// @Param token path string true "Share token"
// @Router /contracts/view/{token} [get]
func (c *Controller) ViewContractByToken(ctx *gin.Context) {
	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_token"})
		return
	}

	_, recipientEmail, err := c.services.ContractShare.GetContractByShareToken(ctx, token)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "token_not_found_or_expired"})
		return
	}

	frontendURL := c.cfg.AppConfig.Api.BaseURL
	if frontendURL == "" {
		frontendURL = "http://localhost:8006"
	}
	// Redirect to frontend view page with token and email
	redirectURL := strings.TrimSuffix(frontendURL, "/") + "/view?token=" + token + "&email=" + recipientEmail
	ctx.Redirect(http.StatusFound, redirectURL)
}

// GeneratePublicShareLink creates a public share token and returns the link.
// @Summary Создать публичную ссылку
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id}/public-share [post]
func (c *Controller) GeneratePublicShareLink(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	// Check if user is creator or a signatory
	hasAccess := contract.CreatorID == userID
	for _, sid := range contract.SignatoriesIDs {
		if sid == userID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_or_signatory_can_share"})
		return
	}

	var req GeneratePublicShareLinkRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		req.TTLDays = 30
	}
	if req.TTLDays <= 0 {
		req.TTLDays = 30
	}

	shareLink, expiresAt, err := c.services.ContractShare.GeneratePublicShareLink(ctx, contract.ExternalID, req.TTLDays)
	if err != nil {
		c.log.Errorf("error generating public share link: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "public_share_failed"})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"shareLink": shareLink, "expiresAt": expiresAt.Format(time.RFC3339)})
}

// ViewPublicContract returns contract JSON for public share token (recipientEmail == "public@share").
// @Summary Публичный просмотр контракта
// @Tags Contracts
// @Param token path string true "Public share token"
// @Router /contracts/public/{token} [get]
func (c *Controller) ViewPublicContract(ctx *gin.Context) {
	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_token"})
		return
	}

	contract, recipientEmail, err := c.services.ContractShare.GetContractByShareToken(ctx, token)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "token_not_found_or_expired"})
		return
	}
	if recipientEmail != "public@share" {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "invalid_public_token"})
		return
	}
	ctx.JSON(http.StatusOK, contract)
}

// GetContractSignatures returns signatures for a contract.
// @Summary Подписи контракта
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id}/signatures [get]
func (c *Controller) GetContractSignatures(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	hasAccess := contract.CreatorID == userID
	for _, sid := range contract.SignatoriesIDs {
		if sid == userID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	sigRec, err := c.storage.ContractSignature.GetByContractID(ctx, contract.ID)
	if err != nil {
		c.log.Errorf("error getting signatures: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "signatures_get_failed"})
		return
	}

	signatureData := models.SignatureData{
		FileHash:   contract.FileHash,
		Signatures: []models.UserSignature{},
	}
	if sigRec != nil && sigRec.Signatures != nil {
		if sigRec.Signatures != nil { data := sigRec.Signatures
			if fh, ok := data["fileHash"].(string); ok && fh != "" {
				signatureData.FileHash = fh
			}
			if sigs, ok := data["signatures"].([]interface{}); ok {
				for _, sVal := range sigs {
					if m, ok := sVal.(map[string]interface{}); ok {
						us := models.UserSignature{}
						if uid, ok := m["userId"].(string); ok {
							us.UserID = uid
						}
						if sd, ok := m["signatureData"].(string); ok {
							us.SignatureData = sd
						}
						if sa, ok := m["signedAt"].(string); ok {
							us.SignedAt = sa
						}
						signatureData.Signatures = append(signatureData.Signatures, us)
					}
				}
			}
		}
	}
	if signatureData.Signatures == nil {
		signatureData.Signatures = []models.UserSignature{}
	}
	ctx.JSON(http.StatusOK, models.GetSignaturesResponse{
		ContractID: contract.ID,
		Signatures: signatureData,
	})
}

// RequestSignatures sends email notifications to all unsigned parties (creator only).
// @Summary Request signatures from unsigned parties
// @Tags Contracts
// @Param id path string true "Contract ID"
// @Security BearerAuth
// @Router /contracts/{id}/request-signatures [post]
func (c *Controller) RequestSignatures(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	// Only creator can request signatures
	if contract.CreatorID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_creator_can_request_signatures"})
		return
	}

	// Get current signatures to determine who hasn't signed
	sigRec, err := c.storage.ContractSignature.GetByContractID(ctx, contract.ID)
	if err != nil {
		c.log.Errorf("error getting signatures: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "signatures_get_failed"})
		return
	}

	// Build map of who has signed
	signedParties := make(map[string]bool)
	if sigRec != nil && sigRec.Signatures != nil {
		if sigRec.Signatures != nil { data := sigRec.Signatures
			if sigs, ok := data["signatures"].([]interface{}); ok {
				for _, sVal := range sigs {
					if m, ok := sVal.(map[string]interface{}); ok {
						if uid, ok := m["userId"].(string); ok {
							signedParties[uid] = true
						}
					}
				}
			}
		}
	}

	// Get template for email content
	template, _ := c.storage.Template.GetByID(ctx, contract.TemplateID)

	// Prepare contract info for email
	contractTitle := "Contract"
	if contract.Parameters != nil {
		if contract.Parameters != nil { params := contract.Parameters
			if titleParam, ok := params["title"].(string); ok && titleParam != "" {
				contractTitle = titleParam
			}
		}
	}
	if contractTitle == "Contract" && template != nil {
		contractTitle = template.Name
	}

	contractType := "Legal Document"
	if template != nil {
		contractType = template.Name
	}

	// Get backend URL for share link generation
	backendURL := c.cfg.AppConfig.Api.BaseURL
	if backendURL == "" {
		backendURL = "http://localhost:8006"
	}

	// Get requester name for notifications
	requester, _ := c.storage.User.GetByEmail(ctx, userID)
	requesterName := userID
	if requester != nil {
		if requester.FirstName != "" {
			requesterName = requester.FirstName
			if requester.LastName != "" {
				requesterName += " " + requester.LastName
			}
		}
	}

	// Send emails to unsigned parties
	emailsSent := 0
	var recipientIDs []string
	for _, party := range contract.Parties {
		if party.PartyID == "" {
			continue
		}

		// Skip if already signed
		if signedParties[party.PartyID] {
			continue
		}

		// Skip the requester (don't send notification to yourself)
		if party.PartyID != userID {
			recipientIDs = append(recipientIDs, party.PartyID)
		}

		// Extract party name from parameters
		var partyParams map[string]interface{}
		if party.Parameters != nil {
			if party.Parameters != nil { params := party.Parameters
				partyParams = params
			}
		}

		recipientName := "User"
		if name, ok := partyParams["name"].(string); ok && name != "" {
			recipientName = name
		} else {
			recipientName = party.PartyID
		}

		// Generate share token for this recipient (30 days validity)
		shareToken, err := c.services.ContractShare.GenerateShareToken(
			contract.ExternalID,
			"",
			party.PartyID, // recipient email
			30*24*time.Hour,
		)
		if err != nil {
			c.log.Errorf("failed to generate share token for %s: %v", party.PartyID, err)
			continue
		}

		// Save share token to database
		shareTokenModel := &models.ContractShareToken{
			Token:          shareToken,
			ContractID:     contract.ID,
			RecipientEmail: party.PartyID,
			ExpiresAt:      time.Now().UTC().Add(30 * 24 * time.Hour),
		}
		if err := c.storage.ContractShare.Create(ctx, shareTokenModel); err != nil {
			c.log.Errorf("failed to save share token for %s: %v", party.PartyID, err)
			continue
		}

		// Generate view link with share token
		contractURL := fmt.Sprintf("%s/api/v1/contracts/view/%s", backendURL, shareToken)

		// Send signature request email
		err = c.services.Email.SendSignatureRequest(
			party.PartyID, // email
			recipientName,
			contractTitle,
			contractURL,
			contractType,
		)

		if err != nil {
			c.log.Warnf("failed to send signature request to %s: %v", party.PartyID, err)
		} else {
			c.log.Infof("📧 Signature request email sent to %s", party.PartyID)
			emailsSent++
		}
	}

	// Create in-app notifications for all recipients (except requester)
	if len(recipientIDs) > 0 {
		err := c.services.Notification.NotifySignatureRequested(
			ctx,
			contract.ExternalID,
			contractTitle,
			recipientIDs,
			requesterName,
		)
		if err != nil {
			c.log.Errorf("failed to create signature request notifications: %v", err)
		} else {
			c.log.Infof("📬 Created signature request notifications for %d recipients", len(recipientIDs))
		}
	}

	ctx.JSON(http.StatusOK, gin.H{
		"status":      "success",
		"emails_sent": emailsSent,
		"message":     fmt.Sprintf("Signature requests sent to %d %s", emailsSent, map[bool]string{true: "party", false: "parties"}[emailsSent == 1]),
	})
}

// UploadContractFile uploads a file attachment to a contract.
// @Summary Upload contract file
// @Description Upload a PDF, DOC, or other document file to attach to a contract
// @Tags Contracts
// @Accept multipart/form-data
// @Produce json
// @Param id path string true "Contract ID"
// @Param file formData file true "Contract file (PDF, DOC, DOCX, TXT)"
// @Success 200 {object} map[string]interface{} "fileKey, fileURL"
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Failure 413 {object} ErrorResponse "File too large"
// @Security BearerAuth
// @Router /contracts/{id}/upload [post]
func (c *Controller) UploadContractFile(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	contractID := ctx.Param("id")
	contract, err := c.resolveContract(ctx, contractID)
	if err != nil || contract == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "contract_not_found"})
		return
	}

	// Check if user has access to this contract
	hasAccess := contract.CreatorID == userID
	for _, sid := range contract.SignatoriesIDs {
		if sid == userID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	// Get the uploaded file
	file, header, err := ctx.Request.FormFile("file")
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "file_required", "details": err.Error()})
		return
	}
	defer file.Close()

	// Upload file using file storage service
	fileKey, err := c.services.FileStorage.UploadContractFile(file, header, contract.ExternalID, userID)
	if err != nil {
		c.log.Errorf("error uploading contract file: %v", err)
		if err.Error() == "file too large" {
			ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file_too_large", "max_size": "50MB"})
		} else if err.Error() == "invalid file type" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_file_type", "allowed": "PDF, DOC, DOCX, TXT"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "upload_failed"})
		}
		return
	}

	// Get the file URL
	fileURL := c.services.FileStorage.GetFileURL(fileKey)

	// Optionally update contract metadata with file reference
	if contract.Metadata == nil {
		contract.Metadata = make(map[string]interface{})
	}
	if contract.Metadata != nil { metadata := contract.Metadata
		if attachments, ok := metadata["attachments"].([]interface{}); ok {
			attachments = append(attachments, map[string]interface{}{
				"fileKey":  fileKey,
				"fileURL":  fileURL,
				"filename": header.Filename,
				"size":     header.Size,
				"uploadedBy": userID,
				"uploadedAt": time.Now().Format(time.RFC3339),
			})
			metadata["attachments"] = attachments
		} else {
			metadata["attachments"] = []interface{}{
				map[string]interface{}{
					"fileKey":  fileKey,
					"fileURL":  fileURL,
					"filename": header.Filename,
					"size":     header.Size,
					"uploadedBy": userID,
					"uploadedAt": time.Now().Format(time.RFC3339),
				},
			}
		}
		contract.Metadata = metadata
		if err := c.storage.Contract.Update(ctx, contract); err != nil {
			c.log.Warnf("failed to update contract metadata: %v", err)
		}
	}

	c.log.Infof("Contract file uploaded: contract=%s, file=%s, size=%d", contract.ExternalID, fileKey, header.Size)

	ctx.JSON(http.StatusOK, gin.H{
		"fileKey":  fileKey,
		"fileURL":  fileURL,
		"filename": header.Filename,
		"size":     header.Size,
	})
}

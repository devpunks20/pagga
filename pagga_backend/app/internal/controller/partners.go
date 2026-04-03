package controller

// Deprecated: All partner functionality moved to partners_agents.go

// CreatePartnerRequest represents the request body for creating a partner
type CreatePartnerRequest struct {
	LegalName           string   `json:"legal_name" binding:"required"`
	DBA                 string   `json:"dba"`
	Industry            string   `json:"industry"`
	BusinessType        string   `json:"business_type"`
	IsWeb3Native        bool     `json:"is_web3_native"`
	Blockchains         []string `json:"blockchains"`
	EmployeeCount       string   `json:"employee_count"`
	AnnualRevenue       string   `json:"annual_revenue"`
	PrimaryContactEmail string   `json:"primary_contact_email" binding:"required,email"`
	Website             string   `json:"website"`
	Address             string   `json:"address"`
	City                string   `json:"city"`
	State               string   `json:"state"`
	PostalCode          string   `json:"postal_code"`
	Country             string   `json:"country"`
}

// UpdatePartnerRequest represents the request body for updating a partner
type UpdatePartnerRequest struct {
	LegalName           *string  `json:"legal_name"`
	DBA                 *string  `json:"dba"`
	Industry            *string  `json:"industry"`
	BusinessType        *string  `json:"business_type"`
	IsWeb3Native        *bool    `json:"is_web3_native"`
	Blockchains         []string `json:"blockchains"`
	EmployeeCount       *string  `json:"employee_count"`
	AnnualRevenue       *string  `json:"annual_revenue"`
	PrimaryContactEmail *string  `json:"primary_contact_email"`
	Website             *string  `json:"website"`
	Status              *string  `json:"status"`
	HasEntity           *bool    `json:"has_entity"`
	Address             *string  `json:"address"`
	City                *string  `json:"city"`
	State               *string  `json:"state"`
	PostalCode          *string  `json:"postal_code"`
	Country             *string  `json:"country"`
}

/* DEPRECATED: Using PartnersAgentsController instead
// CreatePartner creates a new partner
func (c *Controller) CreatePartner(ctx *gin.Context) {
	var req CreatePartnerRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Get user ID from context (set by auth middleware)
	userID, exists := ctx.Get("user_id")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "user not authenticated"})
		return
	}

	// Convert blockchains to JSON
	blockchainsJSON, _ := json.Marshal(req.Blockchains)

	partner := &models.Partner{
		ExternalID:          "ptr_" + uuid.New().String(),
		UserID:              userID.(string),
		LegalName:           req.LegalName,
		DBA:                 req.DBA,
		Industry:            req.Industry,
		BusinessType:        req.BusinessType,
		IsWeb3Native:        req.IsWeb3Native,
		Blockchains:         blockchainsJSON,
		EmployeeCount:       req.EmployeeCount,
		AnnualRevenue:       req.AnnualRevenue,
		PrimaryContactEmail: req.PrimaryContactEmail,
		Website:             req.Website,
		Status:              models.PartnerStatusPending,
		HasEntity:           false,
		Address:             req.Address,
		City:                req.City,
		State:               req.State,
		PostalCode:          req.PostalCode,
		Country:             req.Country,
	}

	if partner.Country == "" {
		partner.Country = "United States"
	}

	if err := c.storage.Partner.Create(ctx, partner); err != nil {
		c.log.Errorf("Failed to create partner: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create partner"})
		return
	}

	ctx.JSON(http.StatusCreated, partner)
}

// GetPartner retrieves a partner by ID
func (c *Controller) GetPartner(ctx *gin.Context) {
	partnerID := ctx.Param("id")

	partner, err := c.storage.Partner.GetByID(ctx, partnerID)
	if err != nil {
		c.log.Errorf("Failed to get partner %s: %v", partnerID, err)
		ctx.JSON(http.StatusNotFound, gin.H{"error": "partner not found"})
		return
	}

	ctx.JSON(http.StatusOK, partner)
}

// GetPartnerByExternalID retrieves a partner by external ID
func (c *Controller) GetPartnerByExternalID(ctx *gin.Context) {
	externalID := ctx.Param("externalId")

	partner, err := c.storage.Partner.GetByExternalID(ctx, externalID)
	if err != nil {
		c.log.Errorf("Failed to get partner by external ID %s: %v", externalID, err)
		ctx.JSON(http.StatusNotFound, gin.H{"error": "partner not found"})
		return
	}

	ctx.JSON(http.StatusOK, partner)
}

// ListPartners retrieves all partners for the authenticated user
func (c *Controller) ListPartners(ctx *gin.Context) {
	// Get user ID from context
	userID, exists := ctx.Get("user_id")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "user not authenticated"})
		return
	}

	partners, err := c.storage.Partner.GetByUserID(ctx, userID.(string))
	if err != nil {
		c.log.Errorf("Failed to list partners for user %s: %v", userID, err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list partners"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"partners": partners,
		"count":    len(partners),
	})
}

// UpdatePartner updates an existing partner
func (c *Controller) UpdatePartner(ctx *gin.Context) {
	partnerID := ctx.Param("id")

	var req UpdatePartnerRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	partner, err := c.storage.Partner.GetByID(ctx, partnerID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "partner not found"})
		return
	}

	// Update fields if provided
	if req.LegalName != nil {
		partner.LegalName = *req.LegalName
	}
	if req.DBA != nil {
		partner.DBA = *req.DBA
	}
	if req.Industry != nil {
		partner.Industry = *req.Industry
	}
	if req.BusinessType != nil {
		partner.BusinessType = *req.BusinessType
	}
	if req.IsWeb3Native != nil {
		partner.IsWeb3Native = *req.IsWeb3Native
	}
	if req.Blockchains != nil {
		blockchainsJSON, _ := json.Marshal(req.Blockchains)
		partner.Blockchains = blockchainsJSON
	}
	if req.EmployeeCount != nil {
		partner.EmployeeCount = *req.EmployeeCount
	}
	if req.AnnualRevenue != nil {
		partner.AnnualRevenue = *req.AnnualRevenue
	}
	if req.PrimaryContactEmail != nil {
		partner.PrimaryContactEmail = *req.PrimaryContactEmail
	}
	if req.Website != nil {
		partner.Website = *req.Website
	}
	if req.Status != nil {
		partner.Status = models.PartnerStatus(*req.Status)
	}
	if req.HasEntity != nil {
		partner.HasEntity = *req.HasEntity
	}
	if req.Address != nil {
		partner.Address = *req.Address
	}
	if req.City != nil {
		partner.City = *req.City
	}
	if req.State != nil {
		partner.State = *req.State
	}
	if req.PostalCode != nil {
		partner.PostalCode = *req.PostalCode
	}
	if req.Country != nil {
		partner.Country = *req.Country
	}

	if err := c.storage.Partner.Update(ctx, partner); err != nil {
		c.log.Errorf("Failed to update partner %s: %v", partnerID, err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update partner"})
		return
	}

	ctx.JSON(http.StatusOK, partner)
}

// DeletePartner deletes a partner
func (c *Controller) DeletePartner(ctx *gin.Context) {
	partnerID := ctx.Param("id")

	if err := c.storage.Partner.Delete(ctx, partnerID); err != nil {
		c.log.Errorf("Failed to delete partner %s: %v", partnerID, err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete partner"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "partner deleted successfully"})
}
*/ // End DEPRECATED block

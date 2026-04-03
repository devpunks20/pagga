package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
)

// CreateCompanyRequest for POST /companies
type CreateCompanyRequest struct {
	Name               string `json:"name" binding:"required"`
	LegalName          string `json:"legal_name"`
	DBA                string `json:"dba"`
	CompanyType        string `json:"company_type"`
	Industry           string `json:"industry"`
	Description        string `json:"description"`
	Address            string `json:"address"`
	City               string `json:"city"`
	State              string `json:"state"`
	Country            string `json:"country"`
	PostalCode         string `json:"postal_code"`
	TaxID              string `json:"tax_id"`
	RegistrationNumber string `json:"registration_number"`
	FoundedYear        *int   `json:"founded_year"`
	Email              string `json:"email"`
	Phone              string `json:"phone"`
	Website            string `json:"website"`
	EmployeeCount      string `json:"employee_count"`
	AnnualRevenue      string `json:"annual_revenue"`
}

// UpdateCompanyRequest for PUT /companies/:id
type UpdateCompanyRequest struct {
	Name               *string `json:"name"`
	LegalName          *string `json:"legal_name"`
	DBA                *string `json:"dba"`
	CompanyType        *string `json:"company_type"`
	Industry           *string `json:"industry"`
	Description        *string `json:"description"`
	Address            *string `json:"address"`
	City               *string `json:"city"`
	State              *string `json:"state"`
	Country            *string `json:"country"`
	PostalCode         *string `json:"postal_code"`
	TaxID              *string `json:"tax_id"`
	RegistrationNumber *string `json:"registration_number"`
	FoundedYear        *int    `json:"founded_year"`
	Email              *string `json:"email"`
	Phone              *string `json:"phone"`
	Website            *string `json:"website"`
	EmployeeCount      *string `json:"employee_count"`
	AnnualRevenue      *string `json:"annual_revenue"`
}

// GetCompanies returns all companies for current user.
// @Summary Get user's companies
// @Description Get list of companies owned by the authenticated user
// @Tags Companies
// @Accept json
// @Produce json
// @Success 200 {array} models.Company
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /companies [get]
func (c *Controller) GetCompanies(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	companies, err := c.storage.Company.GetByUserID(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting companies: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "companies_get_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"companies": companies})
}

// GetCompanyByID returns company details by ID.
// @Summary Get company by ID
// @Description Get company details (owner only)
// @Tags Companies
// @Accept json
// @Produce json
// @Param id path string true "Company ID (external or numeric)"
// @Success 200 {object} models.Company
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /companies/{id} [get]
func (c *Controller) GetCompanyByID(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	companyID := ctx.Param("id")
	if companyID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_company_id"})
		return
	}

	company, err := c.resolveCompany(ctx, companyID)
	if err != nil || company == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "company_not_found"})
		return
	}

	// Check ownership
	if company.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	ctx.JSON(http.StatusOK, company)
}

// CreateCompany creates a new company.
// @Summary Create company
// @Description Create a new company owned by the authenticated user
// @Tags Companies
// @Accept json
// @Produce json
// @Param request body CreateCompanyRequest true "Company data"
// @Success 201 {object} models.Company
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /companies [post]
func (c *Controller) CreateCompany(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req CreateCompanyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	company := &models.Company{
		Name:               req.Name,
		LegalName:          req.LegalName,
		DBA:                req.DBA,
		CompanyType:        req.CompanyType,
		Industry:           req.Industry,
		Description:        req.Description,
		Address:            req.Address,
		City:               req.City,
		State:              req.State,
		Country:            req.Country,
		PostalCode:         req.PostalCode,
		TaxID:              req.TaxID,
		RegistrationNumber: req.RegistrationNumber,
		FoundedYear:        req.FoundedYear,
		Email:              req.Email,
		Phone:              req.Phone,
		Website:            req.Website,
		EmployeeCount:      req.EmployeeCount,
		AnnualRevenue:      req.AnnualRevenue,
		UserID:             userID,
	}

	if err := c.storage.Company.Create(ctx, company); err != nil {
		c.log.Errorf("error creating company: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "company_creation_failed"})
		return
	}

	ctx.JSON(http.StatusCreated, company)
}

// UpdateCompany updates an existing company.
// @Summary Update company
// @Description Update company details (owner only)
// @Tags Companies
// @Accept json
// @Produce json
// @Param id path string true "Company ID (external or numeric)"
// @Param request body UpdateCompanyRequest true "Company update data"
// @Success 200 {object} models.Company
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /companies/{id} [put]
func (c *Controller) UpdateCompany(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	companyID := ctx.Param("id")
	company, err := c.resolveCompany(ctx, companyID)
	if err != nil || company == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "company_not_found"})
		return
	}

	// Check ownership
	if company.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_owner_can_update"})
		return
	}

	var req UpdateCompanyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	// Update fields if provided
	if req.Name != nil {
		company.Name = *req.Name
	}
	if req.LegalName != nil {
		company.LegalName = *req.LegalName
	}
	if req.DBA != nil {
		company.DBA = *req.DBA
	}
	if req.CompanyType != nil {
		company.CompanyType = *req.CompanyType
	}
	if req.Industry != nil {
		company.Industry = *req.Industry
	}
	if req.Description != nil {
		company.Description = *req.Description
	}
	if req.Address != nil {
		company.Address = *req.Address
	}
	if req.City != nil {
		company.City = *req.City
	}
	if req.State != nil {
		company.State = *req.State
	}
	if req.Country != nil {
		company.Country = *req.Country
	}
	if req.PostalCode != nil {
		company.PostalCode = *req.PostalCode
	}
	if req.TaxID != nil {
		company.TaxID = *req.TaxID
	}
	if req.RegistrationNumber != nil {
		company.RegistrationNumber = *req.RegistrationNumber
	}
	if req.FoundedYear != nil {
		company.FoundedYear = req.FoundedYear
	}
	if req.Email != nil {
		company.Email = *req.Email
	}
	if req.Phone != nil {
		company.Phone = *req.Phone
	}
	if req.Website != nil {
		company.Website = *req.Website
	}
	if req.EmployeeCount != nil {
		company.EmployeeCount = *req.EmployeeCount
	}
	if req.AnnualRevenue != nil {
		company.AnnualRevenue = *req.AnnualRevenue
	}

	if err := c.storage.Company.Update(ctx, company); err != nil {
		c.log.Errorf("error updating company: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "company_update_failed"})
		return
	}

	ctx.JSON(http.StatusOK, company)
}

// DeleteCompany deletes a company.
// @Summary Delete company
// @Description Delete company (owner only)
// @Tags Companies
// @Accept json
// @Produce json
// @Param id path string true "Company ID (external or numeric)"
// @Success 200 {object} SuccessResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /companies/{id} [delete]
func (c *Controller) DeleteCompany(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	companyID := ctx.Param("id")
	company, err := c.resolveCompany(ctx, companyID)
	if err != nil || company == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "company_not_found"})
		return
	}

	// Check ownership
	if company.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_owner_can_delete"})
		return
	}

	if err := c.storage.Company.Delete(ctx, company.ExternalID); err != nil {
		c.log.Errorf("error deleting company: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "company_delete_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// resolveCompany finds company either by numeric DB ID or by external ID.
func (c *Controller) resolveCompany(ctx *gin.Context, id string) (*models.Company, error) {
	if id == "" {
		return nil, nil
	}
	// Try numeric ID first
	if num, err := strconv.ParseUint(id, 10, 64); err == nil {
		return c.storage.Company.GetByDBID(ctx, uint(num))
	}
	// Fallback to external ID
	return c.storage.Company.GetByID(ctx, id)
}

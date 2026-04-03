package services

import (
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/models"
)

// StateAPIService handles interactions with state filing systems
type StateAPIService struct {
	// In production, these would be real API clients
	delawareClient *DelawareAPIClient
	wyomingClient  *WyomingAPIClient
}

// DelawareAPIClient handles Delaware Division of Corporations API
type DelawareAPIClient struct {
	BaseURL string
	APIKey  string
}

// WyomingAPIClient handles Wyoming Secretary of State API
type WyomingAPIClient struct {
	BaseURL string
	APIKey  string
}

// NewStateAPIService creates a new state API service
func NewStateAPIService() *StateAPIService {
	return &StateAPIService{
		delawareClient: &DelawareAPIClient{
			BaseURL: "https://corp.delaware.gov/api",
			APIKey:  "your-delaware-api-key",
		},
		wyomingClient: &WyomingAPIClient{
			BaseURL: "https://sos.wyo.gov/api",
			APIKey:  "your-wyoming-api-key",
		},
	}
}

// CheckNameAvailability checks if company name is available in jurisdiction
func (s *StateAPIService) CheckNameAvailability(companyName, jurisdiction string) (bool, error) {
	// Normalize name
	normalizedName := strings.ToUpper(strings.TrimSpace(companyName))

	switch jurisdiction {
	case "DE":
		return s.checkDelawareName(normalizedName)
	case "WY":
		return s.checkWyomingName(normalizedName)
	default:
		return false, fmt.Errorf("unsupported jurisdiction: %s", jurisdiction)
	}
}

// checkDelawareName checks Delaware name availability
func (s *StateAPIService) checkDelawareName(name string) (bool, error) {
	// TODO: Implement real Delaware API call
	// For now, simulate with basic logic

	// Simulate API delay
	time.Sleep(500 * time.Millisecond)

	// Reserved names (simplified example)
	reserved := []string{"DELAWARE", "BANK", "TRUST", "INSURANCE"}
	for _, r := range reserved {
		if strings.Contains(name, r) {
			return false, nil
		}
	}

	// Simulate 90% availability rate
	// In production, this would call Delaware's API
	return true, nil
}

// checkWyomingName checks Wyoming name availability
func (s *StateAPIService) checkWyomingName(name string) (bool, error) {
	// TODO: Implement real Wyoming API call
	// For now, simulate with basic logic

	time.Sleep(500 * time.Millisecond)

	// Simulate 90% availability rate
	return true, nil
}

// SubmitFiling submits a filing to the state
func (s *StateAPIService) SubmitFiling(filing *models.Filing) (string, error) {
	switch filing.Jurisdiction {
	case "DE":
		return s.submitDelawareFiling(filing)
	case "WY":
		return s.submitWyomingFiling(filing)
	default:
		return "", fmt.Errorf("unsupported jurisdiction: %s", filing.Jurisdiction)
	}
}

// submitDelawareFiling submits filing to Delaware
func (s *StateAPIService) submitDelawareFiling(filing *models.Filing) (string, error) {
	// TODO: Implement real Delaware filing submission
	// This would use Delaware's electronic filing system

	// Simulate submission delay
	time.Sleep(2 * time.Second)

	// Generate mock confirmation number
	confirmationNumber := fmt.Sprintf("DE-%s-%d", filing.FilingType, time.Now().Unix())

	return confirmationNumber, nil
}

// submitWyomingFiling submits filing to Wyoming
func (s *StateAPIService) submitWyomingFiling(filing *models.Filing) (string, error) {
	// TODO: Implement real Wyoming filing submission

	time.Sleep(2 * time.Second)

	confirmationNumber := fmt.Sprintf("WY-%s-%d", filing.FilingType, time.Now().Unix())

	return confirmationNumber, nil
}

// CheckFilingStatus checks status of a submitted filing
func (s *StateAPIService) CheckFilingStatus(filing *models.Filing) (string, error) {
	switch filing.Jurisdiction {
	case "DE":
		return s.checkDelawareFilingStatus(filing.StateConfirmation)
	case "WY":
		return s.checkWyomingFilingStatus(filing.StateConfirmation)
	default:
		return "", fmt.Errorf("unsupported jurisdiction: %s", filing.Jurisdiction)
	}
}

// checkDelawareFilingStatus checks Delaware filing status
func (s *StateAPIService) checkDelawareFilingStatus(confirmationNumber string) (string, error) {
	// TODO: Implement real status check
	// Possible statuses: pending, approved, rejected

	// Simulate: most filings get approved within 3-5 business days
	return "approved", nil
}

// checkWyomingFilingStatus checks Wyoming filing status
func (s *StateAPIService) checkWyomingFilingStatus(confirmationNumber string) (string, error) {
	// TODO: Implement real status check
	return "approved", nil
}

// GetAnnualReportDeadline returns annual report deadline for entity
func (s *StateAPIService) GetAnnualReportDeadline(jurisdiction string, formationDate time.Time) time.Time {
	switch jurisdiction {
	case "DE":
		// Delaware: March 1st annually
		nextYear := time.Now().Year()
		if time.Now().Month() >= time.March && time.Now().Day() > 1 {
			nextYear++
		}
		return time.Date(nextYear, time.March, 1, 23, 59, 59, 0, time.UTC)
	case "WY":
		// Wyoming: Anniversary of formation
		nextYear := formationDate.Year() + 1
		return time.Date(nextYear, formationDate.Month(), formationDate.Day(), 23, 59, 59, 0, time.UTC)
	default:
		return time.Time{}
	}
}

// CalculateFranchiseTax calculates Delaware franchise tax
func (s *StateAPIService) CalculateFranchiseTax(authorizedShares int, parValue float64) float64 {
	// Delaware franchise tax calculation (simplified)
	// Minimum tax: $175 + $50 filing fee = $225
	// For authorized shares method: $175 + ($75 per 10,000 shares)

	if authorizedShares == 0 {
		return 225.0 // Minimum for LLC
	}

	baseTax := 175.0
	filingFee := 50.0
	sharesTax := float64(authorizedShares/10000) * 75.0

	total := baseTax + filingFee + sharesTax
	if total < 225.0 {
		total = 225.0
	}

	return total
}

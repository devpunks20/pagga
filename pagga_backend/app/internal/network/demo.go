package network

import (
	"fmt"

	"pagga_backend/app/internal/models"
)

// DemoCompanyData holds the seed data for demo companies
type DemoCompanyData struct {
	InitiatorNodeID string
	ReceiverNodeID  string
	InitiatorName   string
	ReceiverName    string
}

// SeedDemoData creates two demo companies and registers their agents as network nodes
// This function is idempotent - it won't create duplicates if run multiple times
func (s *NetworkService) SeedDemoData() (*DemoCompanyData, error) {
	s.Log.Infof("🌱 Seeding demo data for Pagga Agent Network...")

	// Check if demo companies already exist
	var existingCompanyA, existingCompanyB models.Company

	// Company A: NovaTech Labs
	companyAResult := s.DB.Where("name = ?", "NovaTech Labs").First(&existingCompanyA)
	if companyAResult.Error != nil {
		// Create Company A
		existingCompanyA = models.Company{
			Name:          "NovaTech Labs",
			LegalName:     "NovaTech Laboratories Inc.",
			CompanyType:   "C-Corp",
			Industry:      "Technology",
			Description:   "Innovative blockchain technology company",
			City:          "San Francisco",
			State:         "CA",
			Country:       "United States",
			Email:         "contact@novalabs.tech",
			EmployeeCount: "11-50",
			AnnualRevenue: "$1M-$10M",
			UserID:        "demo-user-1", // Demo user ID
		}
		if err := s.DB.Create(&existingCompanyA).Error; err != nil {
			return nil, fmt.Errorf("failed to create Company A: %w", err)
		}
		s.Log.Infof("✅ Created demo company: %s (ID: %d)", existingCompanyA.Name, existingCompanyA.ID)
	} else {
		s.Log.Infof("ℹ️  Demo company already exists: %s (ID: %d)", existingCompanyA.Name, existingCompanyA.ID)
	}

	// Company B: BlockForge Studio
	companyBResult := s.DB.Where("name = ?", "BlockForge Studio").First(&existingCompanyB)
	if companyBResult.Error != nil {
		// Create Company B
		existingCompanyB = models.Company{
			Name:          "BlockForge Studio",
			LegalName:     "BlockForge Security Studio LLC",
			CompanyType:   "LLC",
			Industry:      "Blockchain Security",
			Description:   "Smart contract auditing and security services",
			City:          "Austin",
			State:         "TX",
			Country:       "United States",
			Email:         "contact@blockforge.studio",
			EmployeeCount: "1-10",
			AnnualRevenue: "$500K-$1M",
			UserID:        "demo-user-2", // Demo user ID
		}
		if err := s.DB.Create(&existingCompanyB).Error; err != nil {
			return nil, fmt.Errorf("failed to create Company B: %w", err)
		}
		s.Log.Infof("✅ Created demo company: %s (ID: %d)", existingCompanyB.Name, existingCompanyB.ID)
	} else {
		s.Log.Infof("ℹ️  Demo company already exists: %s (ID: %d)", existingCompanyB.Name, existingCompanyB.ID)
	}

	// Check if network nodes already exist
	var existingNodeA, existingNodeB models.AgentNetworkNode

	nodeAResult := s.DB.Where("company_id = ? AND agent_type = ?", existingCompanyA.ID, "cfo").First(&existingNodeA)
	if nodeAResult.Error != nil {
		// Register NovaTech CFO agent as network node
		capabilitiesA := map[string]interface{}{
			"services":       []string{"procurement", "vendor_management", "treasury"},
			"budget_range":   "$15K-$60K",
			"payment_method": "USDC",
			"industries":     []string{"blockchain", "security", "auditing"},
		}

		nodeA, err := s.RegisterNode(
			existingCompanyA.ID,
			"cfo",
			capabilitiesA,
			"7xK9m2RpQVz3FtNhWbC8uL4vE1sD6aG5yJ3kP9wX2fR8", // Demo wallet
		)
		if err != nil {
			return nil, fmt.Errorf("failed to register node A: %w", err)
		}
		existingNodeA = *nodeA

		// Update display name
		existingNodeA.DisplayName = "NovaTech CFO Agent"
		s.DB.Save(&existingNodeA)
	} else {
		s.Log.Infof("ℹ️  Network node already exists: %s (ID: %s)", existingNodeA.DisplayName, existingNodeA.ID)
	}

	nodeBResult := s.DB.Where("company_id = ? AND agent_type = ?", existingCompanyB.ID, "cfo").First(&existingNodeB)
	if nodeBResult.Error != nil {
		// Register BlockForge CFO agent as network node
		capabilitiesB := map[string]interface{}{
			"services":        []string{"smart_contract_audit", "security_review", "penetration_testing"},
			"pricing":         "$16K-$22K per audit",
			"accepts_payments": true,
			"turnaround":      "2-3 weeks per contract",
			"specialties":     []string{"Solana", "Ethereum", "DeFi"},
		}

		nodeB, err := s.RegisterNode(
			existingCompanyB.ID,
			"cfo",
			capabilitiesB,
			"9wX2fR8QVz3FtNhWbC8uL4vE1sD6aG5yJ3kP9xK7m2Rp", // Demo wallet
		)
		if err != nil {
			return nil, fmt.Errorf("failed to register node B: %w", err)
		}
		existingNodeB = *nodeB

		// Update display name
		existingNodeB.DisplayName = "BlockForge CFO Agent"
		s.DB.Save(&existingNodeB)
	} else {
		s.Log.Infof("ℹ️  Network node already exists: %s (ID: %s)", existingNodeB.DisplayName, existingNodeB.ID)
	}

	s.Log.Infof("✅ Demo data seeded successfully!")

	return &DemoCompanyData{
		InitiatorNodeID: existingNodeA.ID,
		ReceiverNodeID:  existingNodeB.ID,
		InitiatorName:   existingCompanyA.Name,
		ReceiverName:    existingCompanyB.Name,
	}, nil
}

// GetDefaultDemoContext returns the default demo negotiation context
func GetDefaultDemoContext() DemoContext {
	return DemoContext{
		BuyerCompanyName:  "NovaTech Labs",
		BuyerNeed:         "3 smart contract security audits for our DeFi protocol",
		BuyerBudget:       "$45,000-$50,000",
		BuyerRequirements: "Solana-native contracts, comprehensive security review, 2-3 week turnaround per contract, detailed reports",

		SellerCompanyName: "BlockForge Studio",
		SellerServices:    "smart contract audits, security reviews, and penetration testing",
		SellerPricing:     "$18,000 per standard audit, discounts available for packages",
		SellerTurnaround:  "2-3 weeks per contract",
	}
}

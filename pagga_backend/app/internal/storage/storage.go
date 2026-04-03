package storage

import (
	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// Storage aggregates all repositories to simplify dependency wiring.
type Storage struct {
	User              UserRepository
	Contract          ContractRepository
	ContractParty     ContractPartyRepository
	ContractShare     ContractShareTokenRepository
	ContractSignature ContractSignatureRepository
	Template          TemplateRepository
	Company           CompanyRepository
	Invoice           InvoiceRepository
	Notification      NotificationRepository
	TeamMember        TeamMemberRepository
	Reimbursement     ReimbursementRepository
	Incorporation     IncorporationRepository
	Partner            PartnerRepository
	PaggaOrder         PaggaOrderRepository
	SalesIntelligence  SalesIntelligenceRepository
	Report             ReportRepository
	CompanyMemory      CompanyMemoryRepository
	KnowledgeBase      KBRepository
}

// NewStorage initialises repositories over shared DB connection.
func NewStorage(log logging.Logger, cfg *config.Config, db *gorm.DB) *Storage {
	return &Storage{
		User:              NewUserRepository(db, log),
		Contract:          NewContractRepository(db, log),
		ContractParty:     NewContractPartyRepository(db, log),
		ContractShare:     NewContractShareTokenRepository(db, log),
		ContractSignature: NewContractSignatureRepository(db, log),
		Template:          NewTemplateRepository(db, log),
		Company:           NewCompanyRepository(db, log),
		Invoice:           NewInvoiceRepository(db, log),
		Notification:      NewNotificationRepository(db, log),
		TeamMember:        NewTeamMemberRepository(db, log),
		Reimbursement:     NewReimbursementRepository(db, log),
		Incorporation:     NewIncorporationRepository(db, log),
		Partner:            NewPartnerRepository(db),
		PaggaOrder:         NewPaggaOrderRepository(db, log),
		SalesIntelligence:  NewSalesIntelligenceRepository(db, log),
		Report:             NewReportRepository(db, log),
		CompanyMemory:      NewCompanyMemoryRepository(db, log),
		KnowledgeBase:      NewKBRepository(db),
	}
}

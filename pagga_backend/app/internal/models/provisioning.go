package models

import (
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ProvisioningPlan groups a set of AgentActions triggered by an event (e.g. post-formation).
type ProvisioningPlan struct {
	ID               string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID        string     `gorm:"type:uuid;not null;index" json:"company_id"`
	EntityID         string     `gorm:"type:uuid;index" json:"entity_id,omitempty"`
	WorkflowID       string     `gorm:"type:uuid;index" json:"workflow_id,omitempty"`
	Status           string     `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, in_progress, completed, partial, failed
	TotalActions     int        `gorm:"default:0" json:"total_actions"`
	CompletedActions int        `gorm:"default:0" json:"completed_actions"`
	PendingApproval  int        `gorm:"default:0" json:"pending_approval"`
	TriggeredBy      string     `gorm:"type:varchar(50);not null" json:"triggered_by"` // post_formation, manual, agent
	CreatedAt        time.Time  `json:"created_at"`
	CompletedAt      *time.Time `json:"completed_at,omitempty"`

	// Relations
	Actions []AgentAction `gorm:"foreignKey:ProvisioningPlanID" json:"actions,omitempty"`
}

func (p *ProvisioningPlan) BeforeCreate(tx *gorm.DB) error {
	if p.ID == "" {
		p.ID = uuid.New().String()
	}
	return nil
}

// AgentAction represents a single provisioning action queued for execution.
// Actions go through an approval pipeline gated by the company's trust level.
type AgentAction struct {
	ID                 string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID          string     `gorm:"type:uuid;not null;index:idx_agent_action_company_status" json:"company_id"`
	ProvisioningPlanID string     `gorm:"type:uuid;index" json:"provisioning_plan_id,omitempty"`
	AgentID            string     `gorm:"type:varchar(50);not null" json:"agent_id"`
	ActionType         string     `gorm:"type:varchar(100);not null;index" json:"action_type"`
	Status             string     `gorm:"type:varchar(50);default:'pending_approval';index:idx_agent_action_company_status" json:"status"` // pending_approval, approved, executing, completed, failed, rejected
	ApprovalRequired   bool       `gorm:"default:true" json:"approval_required"`
	ApprovedBy         string     `gorm:"type:varchar(255)" json:"approved_by,omitempty"` // user ID or "auto"
	Input              JSONB      `gorm:"type:jsonb;not null;default:'{}'" json:"input"`
	Output             JSONB      `gorm:"type:jsonb;default:'{}'" json:"output"`
	ErrorMessage       string     `gorm:"type:text" json:"error_message,omitempty"`
	Priority           int        `gorm:"default:2" json:"priority"` // 1=high, 2=medium, 3=low
	CreatedAt          time.Time  `json:"created_at"`
	ApprovedAt         *time.Time `json:"approved_at,omitempty"`
	StartedAt          *time.Time `json:"started_at,omitempty"`
	CompletedAt        *time.Time `json:"completed_at,omitempty"`
}

func (a *AgentAction) BeforeCreate(tx *gorm.DB) error {
	if a.ID == "" {
		a.ID = uuid.New().String()
	}
	return nil
}

// CompanyFeature tracks a provisioned service/capability for a company.
type CompanyFeature struct {
	ID             string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID      string     `gorm:"type:uuid;not null;index:idx_company_feature_type,unique" json:"company_id"`
	FeatureType    string     `gorm:"type:varchar(100);not null;index:idx_company_feature_type,unique" json:"feature_type"` // bank_account, virtual_card, onchain_signature, wallet, compliance_monitoring, cap_table
	Status         string     `gorm:"type:varchar(50);default:'pending'" json:"status"`                                     // pending, provisioning, active, failed, disabled
	Provider       string     `gorm:"type:varchar(50)" json:"provider,omitempty"`                                           // wirex, solana, internal
	AgentActionID  string     `gorm:"type:uuid" json:"agent_action_id,omitempty"`                                           // which action provisioned this
	Metadata       JSONB      `gorm:"type:jsonb;default:'{}'" json:"metadata"`                                              // provider-specific details
	CreatedAt      time.Time  `json:"created_at"`
	ActivatedAt    *time.Time `json:"activated_at,omitempty"`
}

func (f *CompanyFeature) BeforeCreate(tx *gorm.DB) error {
	if f.ID == "" {
		f.ID = uuid.New().String()
	}
	return nil
}

// Feature type constants
const (
	FeatureBankAccount          = "bank_account"
	FeatureVirtualCard          = "virtual_card"
	FeatureOnchainSignature     = "onchain_signature"
	FeatureWallet               = "wallet"
	FeatureComplianceMonitoring = "compliance_monitoring"
	FeatureCapTable             = "cap_table"
)

// Action type constants — infrastructure provisioning
const (
	ActionProvisionBankAccount  = "provision_bank_account"
	ActionProvisionCard         = "provision_card"
	ActionSetupOnchainSignature = "setup_onchain_signature"
	ActionInitCompliance        = "init_compliance"
	ActionCreateWallet          = "create_wallet"
	ActionInitCapTable          = "init_cap_table"
)

// Action type constants — formation-specific
const (
	ActionFileFormation              = "file_state_filing"
	ActionGenerateOperatingAgreement = "generate_operating_agreement"
	ActionPrepareEIN                 = "prepare_ein_application"
	ActionGenerateContractorAgreement = "generate_contractor_agreement"
)

// FormationAction describes a single formation setup task with its routing metadata.
type FormationAction struct {
	ActionType       string
	Label            string
	AgentID          string
	ApprovalRequired bool // true = always needs human approval regardless of trust
	Priority         int
}

// FormationActionsForEntityType returns the ordered task list for a given entity type and jurisdiction.
func FormationActionsForEntityType(entityType, jurisdiction string) []FormationAction {
	var actions []FormationAction

	// Normalize inputs
	et := strings.ToLower(entityType)
	jur := strings.ToUpper(jurisdiction)

	// State filing — always requires approval (real filing action)
	switch {
	case et == "llc" && jur == "WY":
		actions = append(actions, FormationAction{
			ActionType: ActionFileFormation, Label: "Wyoming LLC Formation (Articles of Organization)",
			AgentID: "formation", ApprovalRequired: true, Priority: 1,
		})
		actions = append(actions, FormationAction{
			ActionType: ActionGenerateOperatingAgreement, Label: "Single-Member Operating Agreement",
			AgentID: "legal", ApprovalRequired: false, Priority: 2,
		})
	case et == "llc" && jur == "DE":
		actions = append(actions, FormationAction{
			ActionType: ActionFileFormation, Label: "Delaware LLC Formation (Certificate of Formation)",
			AgentID: "formation", ApprovalRequired: true, Priority: 1,
		})
		actions = append(actions, FormationAction{
			ActionType: ActionGenerateOperatingAgreement, Label: "Operating Agreement",
			AgentID: "legal", ApprovalRequired: false, Priority: 2,
		})
	default: // C-Corp
		actions = append(actions, FormationAction{
			ActionType: ActionFileFormation, Label: "Delaware C-Corp Formation (Certificate of Incorporation)",
			AgentID: "formation", ApprovalRequired: true, Priority: 1,
		})
		actions = append(actions, FormationAction{
			ActionType: ActionGenerateOperatingAgreement, Label: "Corporate Bylaws",
			AgentID: "legal", ApprovalRequired: false, Priority: 2,
		})
	}

	// Common tasks for all entity types
	actions = append(actions,
		FormationAction{
			ActionType: ActionPrepareEIN, Label: "EIN Application Prep",
			AgentID: "formation", ApprovalRequired: true, Priority: 3,
		},
		FormationAction{
			ActionType: ActionGenerateContractorAgreement, Label: "Contractor Agreement Template (w/ IP assignment + NDA)",
			AgentID: "legal", ApprovalRequired: false, Priority: 4,
		},
		FormationAction{
			ActionType: ActionInitCapTable, Label: "Cap Table Initialization",
			AgentID: "legal", ApprovalRequired: false, Priority: 5,
		},
		FormationAction{
			ActionType: ActionInitCompliance, Label: "Compliance Calendar Setup",
			AgentID: "compliance", ApprovalRequired: false, Priority: 6,
		},
	)

	return actions
}

// AgentAction status constants
const (
	ActionStatusPendingApproval = "pending_approval"
	ActionStatusApproved        = "approved"
	ActionStatusExecuting       = "executing"
	ActionStatusCompleted       = "completed"
	ActionStatusFailed          = "failed"
	ActionStatusRejected        = "rejected"
)

// ProvisioningPlan status constants
const (
	PlanStatusPending    = "pending"
	PlanStatusInProgress = "in_progress"
	PlanStatusCompleted  = "completed"
	PlanStatusPartial    = "partial"
	PlanStatusFailed     = "failed"
)

// DefaultFeatures returns the default feature set for an entity type.
func DefaultFeatures(entityType string) []string {
	base := []string{
		FeatureWallet,
		FeatureBankAccount,
		FeatureVirtualCard,
		FeatureOnchainSignature,
		FeatureComplianceMonitoring,
	}
	if entityType == "C-Corp" {
		base = append(base, FeatureCapTable)
	}
	return base
}

// FeatureToAction maps a feature type to the agent action that provisions it.
func FeatureToAction(featureType string) (agentID, actionType string) {
	switch featureType {
	case FeatureWallet:
		return "cfo", ActionCreateWallet
	case FeatureBankAccount:
		return "cfo", ActionProvisionBankAccount
	case FeatureVirtualCard:
		return "cfo", ActionProvisionCard
	case FeatureOnchainSignature:
		return "legal", ActionSetupOnchainSignature
	case FeatureComplianceMonitoring:
		return "compliance", ActionInitCompliance
	case FeatureCapTable:
		return "legal", ActionInitCapTable
	default:
		return "", ""
	}
}

package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ReimbursementStatus represents the status of a reimbursement request.
type ReimbursementStatus string

const (
	ReimbursementStatusPending  ReimbursementStatus = "PENDING"
	ReimbursementStatusApproved ReimbursementStatus = "APPROVED"
	ReimbursementStatusRejected ReimbursementStatus = "REJECTED"
	ReimbursementStatusPaid     ReimbursementStatus = "PAID"
)

// ReimbursementCategory represents the category of expense.
type ReimbursementCategory string

const (
	ReimbursementCategoryTravel         ReimbursementCategory = "TRAVEL"
	ReimbursementCategoryMeals          ReimbursementCategory = "MEALS"
	ReimbursementCategoryAccommodation  ReimbursementCategory = "ACCOMMODATION"
	ReimbursementCategoryOfficeSupplies ReimbursementCategory = "OFFICE_SUPPLIES"
	ReimbursementCategoryEquipment      ReimbursementCategory = "EQUIPMENT"
	ReimbursementCategoryClient         ReimbursementCategory = "CLIENT"
	ReimbursementCategoryOther          ReimbursementCategory = "OTHER"
)

// Reimbursement represents an expense reimbursement request.
type Reimbursement struct {
	ID         uint   `gorm:"primaryKey" json:"id"`
	ExternalID string `gorm:"uniqueIndex;not null" json:"externalId"`

	// Company relationship
	CompanyID uint     `gorm:"not null;index:idx_reimbursements_company" json:"companyId"`
	Company   *Company `gorm:"foreignKey:CompanyID;constraint:OnDelete:CASCADE" json:"company,omitempty"`

	// Employee who submitted the reimbursement
	EmployeeID uint  `gorm:"not null;index:idx_reimbursements_employee" json:"employeeId"`
	Employee   *User `gorm:"foreignKey:EmployeeID;constraint:OnDelete:CASCADE" json:"employee,omitempty"`

	// Financial details
	Amount      float64               `gorm:"not null" json:"amount"`
	Currency    string                `gorm:"not null;default:'USD'" json:"currency"`
	Category    ReimbursementCategory `gorm:"not null;type:varchar(50)" json:"category"`
	Description string                `gorm:"not null;type:text" json:"description"`

	// Receipt attachment
	ReceiptFileKey *string `json:"receiptFileKey,omitempty"`
	ReceiptFileURL *string `gorm:"-" json:"receiptFileUrl,omitempty"` // Computed field, not stored

	// Status and workflow
	Status ReimbursementStatus `gorm:"not null;default:'PENDING';type:varchar(50);index:idx_reimbursements_status" json:"status"`

	// Approval/Rejection tracking
	ApprovedBy   *uint  `gorm:"index" json:"approvedBy,omitempty"`
	ApprovedByUser *User `gorm:"foreignKey:ApprovedBy;constraint:OnDelete:SET NULL" json:"approvedByUser,omitempty"`
	ApprovedAt   *time.Time `json:"approvedAt,omitempty"`

	RejectedBy   *uint  `gorm:"index" json:"rejectedBy,omitempty"`
	RejectedByUser *User `gorm:"foreignKey:RejectedBy;constraint:OnDelete:SET NULL" json:"rejectedByUser,omitempty"`
	RejectedAt   *time.Time `json:"rejectedAt,omitempty"`

	PaidAt *time.Time `json:"paidAt,omitempty"`

	// Notes for approval/rejection
	ApprovalNotes  string `gorm:"type:text" json:"approvalNotes,omitempty"`
	RejectionNotes string `gorm:"type:text" json:"rejectionNotes,omitempty"`

	// Additional metadata
	ExpenseDate time.Time `gorm:"not null" json:"expenseDate"` // Date when expense occurred
	Metadata    JSONB     `gorm:"type:jsonb" json:"metadata,omitempty"`

	// Timestamps
	SubmittedAt time.Time `gorm:"not null" json:"submittedAt"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// TableName specifies the table name for Reimbursement model.
func (Reimbursement) TableName() string {
	return "reimbursements"
}

// BeforeCreate hook to generate external ID if not set.
func (r *Reimbursement) BeforeCreate(tx *gorm.DB) error {
	if r.ExternalID == "" {
		r.ExternalID = uuid.New().String()
	}
	if r.SubmittedAt.IsZero() {
		r.SubmittedAt = time.Now()
	}
	if r.ExpenseDate.IsZero() {
		r.ExpenseDate = time.Now()
	}
	return nil
}

// IsPending checks if the reimbursement is pending approval.
func (r *Reimbursement) IsPending() bool {
	return r.Status == ReimbursementStatusPending
}

// IsApproved checks if the reimbursement is approved.
func (r *Reimbursement) IsApproved() bool {
	return r.Status == ReimbursementStatusApproved
}

// IsRejected checks if the reimbursement is rejected.
func (r *Reimbursement) IsRejected() bool {
	return r.Status == ReimbursementStatusRejected
}

// IsPaid checks if the reimbursement has been paid.
func (r *Reimbursement) IsPaid() bool {
	return r.Status == ReimbursementStatusPaid
}

// CanBeApproved checks if the reimbursement can be approved.
func (r *Reimbursement) CanBeApproved() bool {
	return r.Status == ReimbursementStatusPending
}

// CanBeRejected checks if the reimbursement can be rejected.
func (r *Reimbursement) CanBeRejected() bool {
	return r.Status == ReimbursementStatusPending
}

// CanBePaid checks if the reimbursement can be marked as paid.
func (r *Reimbursement) CanBePaid() bool {
	return r.Status == ReimbursementStatusApproved
}

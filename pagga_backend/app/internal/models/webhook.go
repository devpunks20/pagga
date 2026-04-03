package models

import (
	"database/sql/driver"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// RawJSON is a raw JSON byte slice that implements GORM's Value/Scan for JSONB columns.
type RawJSON json.RawMessage

func (r RawJSON) Value() (driver.Value, error) {
	if len(r) == 0 {
		return nil, nil
	}
	return []byte(r), nil
}

func (r *RawJSON) Scan(src interface{}) error {
	if src == nil {
		*r = RawJSON("null")
		return nil
	}
	switch v := src.(type) {
	case []byte:
		*r = RawJSON(v)
	case string:
		*r = RawJSON(v)
	}
	return nil
}

func (r RawJSON) MarshalJSON() ([]byte, error) {
	if len(r) == 0 {
		return []byte("null"), nil
	}
	return []byte(r), nil
}

func (r *RawJSON) UnmarshalJSON(data []byte) error {
	*r = RawJSON(data)
	return nil
}

// WebhookEndpoint stores a registered webhook URL for an external agent.
// When events matching the subscribed types occur, Pagga POSTs to this URL.
type WebhookEndpoint struct {
	ID        string    `gorm:"type:uuid;primaryKey" json:"id"`
	APIKeyID  string    `gorm:"type:uuid;not null;index" json:"api_key_id"` // FK → api_keys(id)
	URL       string    `gorm:"type:varchar(512);not null" json:"url"`
	Secret    string    `gorm:"type:varchar(128);not null" json:"-"` // HMAC signing secret, never returned
	Events    RawJSON   `gorm:"type:jsonb;default:'[]'" json:"events"` // ["message.received", "session.created", "settlement.confirmed"]
	Active    bool      `gorm:"default:true" json:"active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (w *WebhookEndpoint) BeforeCreate(tx *gorm.DB) error {
	if w.ID == "" {
		w.ID = uuid.New().String()
	}
	return nil
}

// WebhookDelivery tracks each attempt to deliver a webhook event.
type WebhookDelivery struct {
	ID                string     `gorm:"type:uuid;primaryKey" json:"id"`
	WebhookEndpointID string     `gorm:"type:uuid;not null;index" json:"webhook_endpoint_id"`
	EventType         string     `gorm:"type:varchar(50);not null" json:"event_type"`
	Payload           RawJSON    `gorm:"type:jsonb;not null" json:"payload"`
	Status            string     `gorm:"type:varchar(20);default:'pending'" json:"status"` // pending, delivered, failed
	HTTPStatusCode    *int       `json:"http_status_code,omitempty"`
	AttemptCount      int        `gorm:"default:0" json:"attempt_count"`
	NextRetryAt       *time.Time `json:"next_retry_at,omitempty"`
	CreatedAt         time.Time  `json:"created_at"`
	DeliveredAt       *time.Time `json:"delivered_at,omitempty"`
}

func (d *WebhookDelivery) BeforeCreate(tx *gorm.DB) error {
	if d.ID == "" {
		d.ID = uuid.New().String()
	}
	return nil
}

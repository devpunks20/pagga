package services

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// WebhookService handles webhook registration and event delivery.
type WebhookService struct {
	db     *gorm.DB
	log    *logging.Logger
	client *http.Client
}

// NewWebhookService creates a new webhook service.
func NewWebhookService(db *gorm.DB, log *logging.Logger) *WebhookService {
	return &WebhookService{
		db:  db,
		log: log,
		client: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

// RegisterWebhook creates a new webhook endpoint for an API key.
func (s *WebhookService) RegisterWebhook(apiKeyID, url string, events []string) (*models.WebhookEndpoint, error) {
	// Generate signing secret
	secretBytes := make([]byte, 32)
	if _, err := rand.Read(secretBytes); err != nil {
		return nil, fmt.Errorf("failed to generate webhook secret: %w", err)
	}
	secret := "whsec_" + hex.EncodeToString(secretBytes)

	eventsJSON, _ := json.Marshal(events)

	endpoint := &models.WebhookEndpoint{
		APIKeyID: apiKeyID,
		URL:      url,
		Secret:   secret,
		Events:   models.RawJSON(eventsJSON),
		Active:   true,
	}

	if err := s.db.Create(endpoint).Error; err != nil {
		return nil, fmt.Errorf("failed to create webhook endpoint: %w", err)
	}

	s.log.Infof("Webhook registered: %s → %s (events: %v)", endpoint.ID, url, events)

	// Return with secret visible (only on creation)
	return endpoint, nil
}

// GetWebhookSecret returns the secret for display only during registration.
func (s *WebhookService) GetWebhookSecret(endpointID string) string {
	var secret string
	s.db.Model(&models.WebhookEndpoint{}).Where("id = ?", endpointID).Pluck("secret", &secret)
	return secret
}

// ListWebhooks returns all active webhooks for an API key.
func (s *WebhookService) ListWebhooks(apiKeyID string) ([]models.WebhookEndpoint, error) {
	var endpoints []models.WebhookEndpoint
	if err := s.db.Where("api_key_id = ? AND active = true", apiKeyID).
		Order("created_at DESC").Find(&endpoints).Error; err != nil {
		return nil, fmt.Errorf("failed to list webhooks: %w", err)
	}
	return endpoints, nil
}

// DeleteWebhook deactivates a webhook endpoint.
func (s *WebhookService) DeleteWebhook(endpointID, apiKeyID string) error {
	result := s.db.Model(&models.WebhookEndpoint{}).
		Where("id = ? AND api_key_id = ? AND active = true", endpointID, apiKeyID).
		Update("active", false)
	if result.RowsAffected == 0 {
		return fmt.Errorf("webhook not found or already inactive")
	}
	return nil
}

// GetDeliveries returns recent deliveries for a webhook endpoint.
func (s *WebhookService) GetDeliveries(endpointID, apiKeyID string) ([]models.WebhookDelivery, error) {
	// Verify ownership
	var count int64
	s.db.Model(&models.WebhookEndpoint{}).Where("id = ? AND api_key_id = ?", endpointID, apiKeyID).Count(&count)
	if count == 0 {
		return nil, fmt.Errorf("webhook not found")
	}

	var deliveries []models.WebhookDelivery
	if err := s.db.Where("webhook_endpoint_id = ?", endpointID).
		Order("created_at DESC").Limit(50).Find(&deliveries).Error; err != nil {
		return nil, fmt.Errorf("failed to get deliveries: %w", err)
	}
	return deliveries, nil
}

// DeliverEvent finds all matching webhooks for an API key and dispatches events async.
func (s *WebhookService) DeliverEvent(apiKeyID, eventType string, payload map[string]interface{}) {
	var endpoints []models.WebhookEndpoint
	if err := s.db.Where("api_key_id = ? AND active = true", apiKeyID).Find(&endpoints).Error; err != nil {
		s.log.Errorf("Failed to find webhooks for API key %s: %v", apiKeyID[:8], err)
		return
	}

	payloadJSON, _ := json.Marshal(payload)

	for _, ep := range endpoints {
		// Check if this endpoint subscribes to this event type
		if !s.endpointSubscribesToEvent(ep, eventType) {
			continue
		}

		delivery := &models.WebhookDelivery{
			WebhookEndpointID: ep.ID,
			EventType:         eventType,
			Payload:           models.RawJSON(payloadJSON),
			Status:            "pending",
			AttemptCount:      0,
		}
		s.db.Create(delivery)

		go s.processDelivery(delivery, &ep)
	}
}

// endpointSubscribesToEvent checks if a webhook endpoint is subscribed to an event type.
func (s *WebhookService) endpointSubscribesToEvent(ep models.WebhookEndpoint, eventType string) bool {
	var events []string
	if err := json.Unmarshal([]byte(ep.Events), &events); err != nil {
		return false
	}
	for _, e := range events {
		if e == eventType || e == "*" {
			return true
		}
	}
	return false
}

// processDelivery attempts to deliver a webhook event via HTTP POST.
func (s *WebhookService) processDelivery(delivery *models.WebhookDelivery, ep *models.WebhookEndpoint) {
	body, _ := json.Marshal(map[string]interface{}{
		"event":       delivery.EventType,
		"delivery_id": delivery.ID,
		"timestamp":   time.Now().UTC().Format(time.RFC3339),
		"data":        json.RawMessage([]byte(delivery.Payload)),
	})

	// Sign the payload
	mac := hmac.New(sha256.New, []byte(ep.Secret))
	mac.Write(body)
	signature := "sha256=" + hex.EncodeToString(mac.Sum(nil))

	req, err := http.NewRequest("POST", ep.URL, bytes.NewReader(body))
	if err != nil {
		s.markDeliveryFailed(delivery, 0)
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Pagga-Signature", signature)
	req.Header.Set("X-Pagga-Event", delivery.EventType)
	req.Header.Set("X-Pagga-Delivery-ID", delivery.ID)
	req.Header.Set("User-Agent", "Pagga-Webhook/1.0")

	resp, err := s.client.Do(req)
	if err != nil {
		s.markDeliveryFailed(delivery, 0)
		s.log.Warnf("Webhook delivery failed: %s → %s: %v", delivery.ID, ep.URL, err)
		return
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, resp.Body)

	statusCode := resp.StatusCode
	delivery.HTTPStatusCode = &statusCode

	if statusCode >= 200 && statusCode < 300 {
		now := time.Now()
		s.db.Model(delivery).Updates(map[string]interface{}{
			"status":           "delivered",
			"http_status_code": statusCode,
			"attempt_count":    gorm.Expr("attempt_count + 1"),
			"delivered_at":     now,
		})
		s.log.Infof("Webhook delivered: %s → %s (HTTP %d)", delivery.EventType, ep.URL, statusCode)
	} else {
		s.markDeliveryFailed(delivery, statusCode)
		s.log.Warnf("Webhook delivery failed: %s → %s (HTTP %d)", delivery.EventType, ep.URL, statusCode)
	}
}

// markDeliveryFailed increments attempt count and schedules retry with exponential backoff.
func (s *WebhookService) markDeliveryFailed(delivery *models.WebhookDelivery, statusCode int) {
	attempt := delivery.AttemptCount + 1
	updates := map[string]interface{}{
		"attempt_count":    attempt,
		"http_status_code": statusCode,
	}

	if attempt >= 3 {
		updates["status"] = "failed"
	} else {
		// Exponential backoff: 30s, 2min, 10min
		backoffs := []time.Duration{30 * time.Second, 2 * time.Minute, 10 * time.Minute}
		nextRetry := time.Now().Add(backoffs[attempt-1])
		updates["next_retry_at"] = nextRetry
		updates["status"] = "pending"
	}

	s.db.Model(delivery).Updates(updates)
}

// StartRetryWorker runs a background goroutine that retries failed deliveries.
func (s *WebhookService) StartRetryWorker() {
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			s.retryPendingDeliveries()
		}
	}()
	s.log.Infof("Webhook retry worker started (30s interval)")
}

// retryPendingDeliveries finds deliveries due for retry and processes them.
func (s *WebhookService) retryPendingDeliveries() {
	var deliveries []models.WebhookDelivery
	s.db.Where("status = 'pending' AND attempt_count > 0 AND next_retry_at <= ?", time.Now()).
		Limit(50).
		Find(&deliveries)

	for i := range deliveries {
		var ep models.WebhookEndpoint
		if err := s.db.Where("id = ? AND active = true", deliveries[i].WebhookEndpointID).First(&ep).Error; err != nil {
			s.db.Model(&deliveries[i]).Update("status", "failed")
			continue
		}
		go s.processDelivery(&deliveries[i], &ep)
	}
}

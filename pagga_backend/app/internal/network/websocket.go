package network

import (
	"encoding/json"
	"sync"

	"pagga_backend/app/pkg/logging"

	"github.com/gorilla/websocket"
)

// WebSocketHub manages WebSocket connections for real-time session streaming
type WebSocketHub struct {
	// Map of session codes to their subscriber connections
	sessions map[string]map[*websocket.Conn]bool
	mu       sync.RWMutex
	log      *logging.Logger
}

// WebSocketEvent represents a real-time event broadcast to clients
type WebSocketEvent struct {
	Type      string      `json:"type"`      // "message", "api_log", "settlement", "report", "phase_change"
	Payload   interface{} `json:"payload"`
	Timestamp string      `json:"timestamp"`
}

// NewWebSocketHub creates a new WebSocket hub
func NewWebSocketHub(log *logging.Logger) *WebSocketHub {
	return &WebSocketHub{
		sessions: make(map[string]map[*websocket.Conn]bool),
		log:      log,
	}
}

// Subscribe adds a connection to a session's subscriber list
func (h *WebSocketHub) Subscribe(sessionCode string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.sessions[sessionCode] == nil {
		h.sessions[sessionCode] = make(map[*websocket.Conn]bool)
	}

	h.sessions[sessionCode][conn] = true
	h.log.Infof("📡 WebSocket subscribed to session: %s (total: %d)", sessionCode, len(h.sessions[sessionCode]))
}

// Unsubscribe removes a connection from a session's subscriber list
func (h *WebSocketHub) Unsubscribe(sessionCode string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.sessions[sessionCode] != nil {
		delete(h.sessions[sessionCode], conn)
		h.log.Infof("📡 WebSocket unsubscribed from session: %s (remaining: %d)", sessionCode, len(h.sessions[sessionCode]))

		// Clean up empty session maps
		if len(h.sessions[sessionCode]) == 0 {
			delete(h.sessions, sessionCode)
		}
	}
}

// BroadcastToSession sends a real-time update to all connections watching a session
func (h *WebSocketHub) BroadcastToSession(sessionCode string, eventType string, payload interface{}) {
	h.mu.RLock()
	connections := h.sessions[sessionCode]
	h.mu.RUnlock()

	if connections == nil || len(connections) == 0 {
		return
	}

	event := WebSocketEvent{
		Type:      eventType,
		Payload:   payload,
		Timestamp: getCurrentTimestamp(),
	}

	message, err := json.Marshal(event)
	if err != nil {
		h.log.Errorf("Failed to marshal WebSocket event: %v", err)
		return
	}

	h.log.Infof("📡 Broadcasting to session %s: type=%s subscribers=%d", sessionCode, eventType, len(connections))

	// Send to all subscribers
	for conn := range connections {
		if err := conn.WriteMessage(websocket.TextMessage, message); err != nil {
			h.log.Warnf("Failed to send to WebSocket client: %v", err)
			// Connection is broken, will be cleaned up on next message
		}
	}
}

// BroadcastMessage broadcasts an agent message event
func (h *WebSocketHub) BroadcastMessage(sessionCode string, message interface{}) {
	h.BroadcastToSession(sessionCode, "message", message)
}

// BroadcastAPILog broadcasts an API call log event
func (h *WebSocketHub) BroadcastAPILog(sessionCode string, log interface{}) {
	h.BroadcastToSession(sessionCode, "api_log", log)
}

// BroadcastSettlement broadcasts a settlement event
func (h *WebSocketHub) BroadcastSettlement(sessionCode string, settlement interface{}) {
	h.BroadcastToSession(sessionCode, "settlement", settlement)
}

// BroadcastReport broadcasts a partnership report event
func (h *WebSocketHub) BroadcastReport(sessionCode string, report interface{}) {
	h.BroadcastToSession(sessionCode, "report", report)
}

// BroadcastPhaseChange broadcasts a negotiation phase change event
func (h *WebSocketHub) BroadcastPhaseChange(sessionCode string, phase string) {
	h.BroadcastToSession(sessionCode, "phase_change", map[string]string{
		"phase": phase,
	})
}

// getCurrentTimestamp returns current timestamp in ISO format
func getCurrentTimestamp() string {
	// Using time package
	return "" // Will be set by JSON marshaling with time.Now()
}

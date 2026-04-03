package services

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"
)

// AgentOrchestrator coordinates execution across multiple agents
type AgentOrchestrator struct {
	db             *gorm.DB
	formationAgent *FormationAgent
	// Other agents would be initialized here
}

// NewAgentOrchestrator creates a new orchestrator
func NewAgentOrchestrator(db *gorm.DB) *AgentOrchestrator {
	return &AgentOrchestrator{
		db:             db,
		formationAgent: NewFormationAgent(db, nil),
	}
}

// ExecuteRequest executes an agent request
func (ao *AgentOrchestrator) ExecuteRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Log the request
	if err := ao.logAgentRequest(req); err != nil {
		// Log error but don't fail the request
		fmt.Printf("Failed to log request: %v\n", err)
	}

	// Route to appropriate agent
	var response *AgentResponse
	var err error

	switch req.ToAgent {
	case FormationAgentType:
		response, err = ao.executeFormationAgentRequest(ctx, req)
	case LegalAgentType:
		response, err = ao.executeLegalAgentRequest(ctx, req)
	case ComplianceAgentType:
		response, err = ao.executeComplianceAgentRequest(ctx, req)
	case CFOAgentType:
		response, err = ao.executeCFOAgentRequest(ctx, req)
	case PayrollAgentType:
		response, err = ao.executePayrollAgentRequest(ctx, req)
	case IntelligenceAgentType:
		response, err = ao.executeIntelligenceAgentRequest(ctx, req)
	default:
		return nil, fmt.Errorf("unknown agent type: %s", req.ToAgent)
	}

	if err != nil {
		return &AgentResponse{
			RequestID: req.RequestID,
			Agent:     req.ToAgent,
			Status:    "error",
			Error:     err.Error(),
		}, nil
	}

	// Log the response
	if err := ao.logAgentResponse(response); err != nil {
		fmt.Printf("Failed to log response: %v\n", err)
	}

	return response, nil
}

// executeFormationAgentRequest executes Formation Agent requests
func (ao *AgentOrchestrator) executeFormationAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	switch req.Action {
	case "formation.incorporate":
		// Extract parameters
		intakeReq := FormationIntakeRequest{
			CompanyName:  getStringParam(req.Parameters, "company_name"),
			EntityType:   getStringParam(req.Parameters, "entity_type"),
			Jurisdiction: getStringParam(req.Parameters, "jurisdiction"),
			// ... other parameters
		}

		userID := getStringParam(req.Context, "user_id")
		result, err := ao.formationAgent.StartIncorporation(userID, intakeReq)
		if err != nil {
			return nil, err
		}

		// Check if we need to handoff to Legal Agent for document generation
		var handoff *AgentHandoff
		if result.CurrentStep == "document_generation" {
			handoff = &AgentHandoff{
				FromAgent: FormationAgentType,
				ToAgent:   LegalAgentType,
				Trigger:   "generate_formation_documents",
				Context:   req.Context,
				Data: map[string]interface{}{
					"entity_id":   result.EntityID,
					"workflow_id": result.WorkflowID,
				},
			}
		}

		return &AgentResponse{
			RequestID: req.RequestID,
			Agent:     FormationAgentType,
			Status:    "success",
			Data: map[string]interface{}{
				"entity_id":   result.EntityID,
				"workflow_id": result.WorkflowID,
				"current_step": result.CurrentStep,
				"message":     result.Message,
			},
			Handoff: handoff,
			NextActions: []string{result.NextAction},
		}, nil

	case "formation.check_name":
		companyName := getStringParam(req.Parameters, "company_name")
		jurisdiction := getStringParam(req.Parameters, "jurisdiction")

		stateAPI := NewStateAPIService()
		available, err := stateAPI.CheckNameAvailability(companyName, jurisdiction)
		if err != nil {
			return nil, err
		}

		return &AgentResponse{
			RequestID: req.RequestID,
			Agent:     FormationAgentType,
			Status:    "success",
			Data: map[string]interface{}{
				"available":    available,
				"company_name": companyName,
				"jurisdiction": jurisdiction,
			},
		}, nil

	case "formation.approve_documents":
		workflowID := getStringParam(req.Parameters, "workflow_id")
		userID := getStringParam(req.Context, "user_id")

		result, err := ao.formationAgent.ApproveDocuments(workflowID, userID)
		if err != nil {
			return nil, err
		}

		return &AgentResponse{
			RequestID: req.RequestID,
			Agent:     FormationAgentType,
			Status:    "success",
			Data: map[string]interface{}{
				"workflow_id":  result.WorkflowID,
				"current_step": result.CurrentStep,
				"message":      result.Message,
			},
			NextActions: []string{result.NextAction},
		}, nil

	default:
		return nil, fmt.Errorf("unknown formation action: %s", req.Action)
	}
}

// executeLegalAgentRequest executes Legal Agent requests
func (ao *AgentOrchestrator) executeLegalAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Stub for Legal Agent
	return &AgentResponse{
		RequestID: req.RequestID,
		Agent:     LegalAgentType,
		Status:    "success",
		Data: map[string]interface{}{
			"message": "Legal Agent action completed",
		},
	}, nil
}

// executeComplianceAgentRequest executes Compliance Agent requests
func (ao *AgentOrchestrator) executeComplianceAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Stub for Compliance Agent
	return &AgentResponse{
		RequestID: req.RequestID,
		Agent:     ComplianceAgentType,
		Status:    "success",
		Data: map[string]interface{}{
			"message": "Compliance Agent action completed",
		},
	}, nil
}

// executeCFOAgentRequest executes CFO Agent requests
func (ao *AgentOrchestrator) executeCFOAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Stub for CFO Agent
	return &AgentResponse{
		RequestID: req.RequestID,
		Agent:     CFOAgentType,
		Status:    "success",
		Data: map[string]interface{}{
			"message": "CFO Agent action completed",
		},
	}, nil
}

// executePayrollAgentRequest executes Payroll Agent requests
func (ao *AgentOrchestrator) executePayrollAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Stub for Payroll Agent
	return &AgentResponse{
		RequestID: req.RequestID,
		Agent:     PayrollAgentType,
		Status:    "success",
		Data: map[string]interface{}{
			"message": "Payroll Agent action completed",
		},
	}, nil
}

// executeIntelligenceAgentRequest executes Intelligence Agent requests
func (ao *AgentOrchestrator) executeIntelligenceAgentRequest(ctx context.Context, req *AgentRequest) (*AgentResponse, error) {
	// Stub for Intelligence Agent
	return &AgentResponse{
		RequestID: req.RequestID,
		Agent:     IntelligenceAgentType,
		Status:    "success",
		Data: map[string]interface{}{
			"message": "Intelligence Agent action completed",
		},
	}, nil
}

// logAgentRequest logs an agent request
func (ao *AgentOrchestrator) logAgentRequest(req *AgentRequest) error {
	// TODO: Store in agent_requests table
	fmt.Printf("[%s] Agent Request: %s -> %s (Action: %s)\n",
		time.Now().Format("2006-01-02 15:04:05"),
		req.FromAgent,
		req.ToAgent,
		req.Action,
	)
	return nil
}

// logAgentResponse logs an agent response
func (ao *AgentOrchestrator) logAgentResponse(resp *AgentResponse) error {
	// TODO: Store in agent_responses table
	fmt.Printf("[%s] Agent Response: %s (Status: %s)\n",
		time.Now().Format("2006-01-02 15:04:05"),
		resp.Agent,
		resp.Status,
	)
	return nil
}

// Helper functions
func getStringParam(params map[string]interface{}, key string) string {
	if val, ok := params[key]; ok {
		if str, ok := val.(string); ok {
			return str
		}
	}
	return ""
}

func getIntParam(params map[string]interface{}, key string) int {
	if val, ok := params[key]; ok {
		if num, ok := val.(float64); ok {
			return int(num)
		}
		if num, ok := val.(int); ok {
			return num
		}
	}
	return 0
}

func getFloatParam(params map[string]interface{}, key string) float64 {
	if val, ok := params[key]; ok {
		if num, ok := val.(float64); ok {
			return num
		}
	}
	return 0.0
}

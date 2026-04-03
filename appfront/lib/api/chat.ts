/**
 * Chat API Service
 * Handles Claude-powered chat interactions for contract generation
 */

import { apiClient } from './client';
import type {
  ChatMessage,
  ChatContext,
  SendMessageRequest,
  ChatResponse,
  GenerateQuestionsRequest,
} from '@/types/api';
import type { AgentRuntimeContext } from '@/lib/agentConfigs';

/**
 * Chat Service
 */
export class ChatService {
  /**
   * Send a message to Claude AI
   * @param message User message
   * @param conversationHistory Previous messages
   * @param context Optional context (company, contract type, etc.)
   * @returns Claude's response
   */
  async sendMessage(
    message: string,
    conversationHistory: ChatMessage[] = [],
    context?: ChatContext
  ): Promise<ChatResponse> {
    const request: SendMessageRequest = {
      message,
      conversationHistory,
      context,
    };

    return apiClient.post<ChatResponse>('/chat/message', request);
  }

  /**
   * Generate initial questions for a contract type
   * @param contractType Type of contract (e.g., "NDA", "Employment Agreement")
   * @returns Initial questions from Claude
   */
  async generateQuestions(contractType: string): Promise<ChatResponse> {
    const request: GenerateQuestionsRequest = {
      contractType,
    };

    return apiClient.post<ChatResponse>('/chat/questions', request);
  }

  /**
   * Start a new contract creation conversation
   * @param contractType Type of contract
   * @param companyId Optional company ID for context
   * @returns Initial message and conversation setup
   */
  async startContractConversation(
    contractType: string,
    companyId?: string
  ): Promise<{ initialMessage: ChatResponse; context: ChatContext }> {
    const context: ChatContext = {
      contractType,
      companyId,
    };

    const initialMessage = await this.generateQuestions(contractType);

    return {
      initialMessage,
      context,
    };
  }

  /**
   * Add a message to conversation history
   * @param history Current conversation history
   * @param role Message role ("user" or "assistant")
   * @param content Message content
   * @returns Updated conversation history
   */
  addToHistory(
    history: ChatMessage[],
    role: 'user' | 'assistant',
    content: string
  ): ChatMessage[] {
    return [
      ...history,
      {
        role,
        content,
        timestamp: new Date().toISOString(),
      },
    ];
  }

  /**
   * Clear conversation history
   * @returns Empty conversation history
   */
  clearHistory(): ChatMessage[] {
    return [];
  }

  /**
   * Get the last N messages from history
   * @param history Full conversation history
   * @param count Number of messages to retrieve
   * @returns Last N messages
   */
  getRecentHistory(history: ChatMessage[], count: number = 10): ChatMessage[] {
    return history.slice(-count);
  }

  /**
   * Check if conversation has collected enough info for contract generation
   * This is a client-side heuristic - the actual decision should be made by Claude
   * @param history Conversation history
   * @returns True if ready to generate contract
   */
  isReadyForGeneration(history: ChatMessage[]): boolean {
    // Simple heuristic: at least 3 exchanges (6 messages)
    // In production, Claude should explicitly indicate readiness
    return history.length >= 6;
  }

  /**
   * Extract contract parameters from conversation history
   * This would typically be done by Claude, but can be used as a fallback
   * @param history Conversation history
   * @returns Extracted parameters
   */
  extractParameters(history: ChatMessage[]): Record<string, any> {
    // This is a simplified example
    // In production, Claude would structure the data or you'd use NLP
    const parameters: Record<string, any> = {};

    // Extract party information, dates, terms, etc.
    // This would need more sophisticated parsing in production

    return parameters;
  }

  /**
   * Send a message to the agent runtime with rich context
   * @param message User message
   * @param options Optional context, system prompt, and company ID
   * @returns Agent response
   */
  async sendAgentMessage(
    message: string,
    options?: {
      companyId?: string;
      context?: AgentRuntimeContext;
    }
  ): Promise<{ response: string; message_id?: string }> {
    return apiClient.post<{ response: string; message_id?: string }>('/chat/agent/message', {
      message,
      company_id: options?.companyId,
      agent_type: options?.context?.agent_type,
      context: options?.context,
    }, { timeout: 120000 }); // 2 min — LLM agent calls (especially Opus) can take 60-90s
  }

  /**
   * Send a message to the agent runtime with SSE streaming.
   * Returns an AbortController for cancellation.
   */
  async sendAgentMessageStream(
    message: string,
    options?: {
      companyId?: string;
      context?: AgentRuntimeContext;
      conversationHistory?: Array<{ role: string; content: string }>;
    },
    callbacks?: {
      onStatus?: (statusType: string, message: string, agent?: string) => void;
      onDelta?: (text: string) => void;
      onDone?: (messageId: string, agentsUsed: string[], tokensUsed: number) => void;
      onError?: (error: string) => void;
    }
  ): Promise<AbortController> {
    const abortController = new AbortController();
    const token = apiClient.getAccessToken();

    const doStream = async () => {
      try {
        const response = await fetch('/api/chat/agent/message/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            message,
            company_id: options?.companyId,
            agent_type: options?.context?.agent_type,
            context: options?.context,
            conversation_history: options?.conversationHistory,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: 'Stream connection failed' }));
          callbacks?.onError?.(err.error || 'Stream connection failed');
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          callbacks?.onError?.('No response body');
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE events from buffer
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // Keep incomplete line in buffer

          let currentEventType = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) {
              currentEventType = line.slice(7).trim();
            } else if (line.startsWith('data: ')) {
              const data = line.slice(6);
              try {
                const evt = JSON.parse(data);
                switch (currentEventType || evt.type) {
                  case 'status':
                    callbacks?.onStatus?.(evt.status_type || '', evt.message || '', evt.agent);
                    break;
                  case 'delta':
                    callbacks?.onDelta?.(evt.text || '');
                    break;
                  case 'done':
                    callbacks?.onDone?.(
                      evt.message_id || '',
                      evt.agents_used || [],
                      evt.tokens_used || 0
                    );
                    break;
                  case 'error':
                    callbacks?.onError?.(evt.error || 'Unknown error');
                    break;
                }
              } catch {
                // Skip malformed JSON
              }
              currentEventType = '';
            }
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          callbacks?.onError?.(err.message || 'Stream failed');
        }
      }
    };

    // Fire and forget — caller can abort via the returned controller
    doStream();
    return abortController;
  }

  /**
   * Submit feedback on an agent message
   * @param messageId The chat message ID
   * @param rating 'positive' or 'negative'
   * @param correction Optional correction text for negative feedback
   */
  async submitFeedback(
    messageId: string,
    rating: 'positive' | 'negative',
    correction?: string
  ): Promise<{ status: string }> {
    return apiClient.post<{ status: string }>('/chat/agent/feedback', {
      message_id: messageId,
      rating,
      correction,
    });
  }

  /**
   * Get per-agent feedback statistics
   */
  async getFeedbackStats(): Promise<{
    agents: Array<{
      agent_id: string;
      positive_count: number;
      negative_count: number;
      trust_level: number;
    }>;
  }> {
    return apiClient.get<any>('/chat/agent/feedback/stats');
  }

  /**
   * Get agent chat history
   * @param companyId Optional company ID to filter by
   * @param limit Maximum number of messages to retrieve
   * @returns Chat history
   */
  async getAgentChatHistory(
    companyId?: string,
    limit: number = 50
  ): Promise<{
    messages: Array<{
      id: string;
      role: 'user' | 'assistant' | 'system';
      content: string;
      created_at: string;
    }>;
    total: number;
  }> {
    return apiClient.get<any>('/chat/agent/history', {
      company_id: companyId,
      limit,
    });
  }

  /**
   * Send a message directly to a specific agent, bypassing the hub.
   * Used for direct agent access by power users or department directors.
   * @param agentId Target agent ID (cfo, legal, compliance, etc.)
   * @param message User message
   * @param options Optional context and company ID
   * @returns Agent response with metadata
   */
  async sendDirectAgentMessage(
    agentId: string,
    message: string,
    options?: {
      companyId?: string;
      context?: AgentRuntimeContext;
    }
  ): Promise<{
    response: string;
    agent_id: string;
    status: string;
    tools_used: string[];
    tokens_used: number;
    duration_ms: number;
  }> {
    return apiClient.post<any>(`/agent-runtime/agents/${agentId}/message`, {
      message,
      company_id: options?.companyId,
      context: options?.context,
    }, { timeout: 120000 });
  }

  /**
   * List all available runtime agents with their capabilities.
   * @returns List of agents
   */
  async listRuntimeAgents(): Promise<{
    agents: Array<{
      id: string;
      name: string;
      model: string;
      capabilities: string[];
      tool_count: number;
      max_tokens: number;
    }>;
    total: number;
  }> {
    return apiClient.get<any>('/agent-runtime/agents');
  }

  /**
   * Get detailed info about a specific runtime agent.
   * @param agentId Agent ID
   * @returns Agent details
   */
  async getRuntimeAgent(agentId: string): Promise<{
    id: string;
    name: string;
    model: string;
    tools: Array<{ name: string; description: string }>;
    max_tokens: number;
  }> {
    return apiClient.get<any>(`/agent-runtime/agents/${agentId}`);
  }

  /**
   * Get agent audit log
   * @param companyId Optional company ID to filter by
   * @param limit Maximum number of entries to retrieve
   * @returns Audit log entries
   */
  async getAgentAuditLog(
    companyId?: string,
    limit: number = 100
  ): Promise<{
    entries: Array<{
      id: string;
      agent_id: string;
      tool_name: string;
      approved: boolean;
      approval_reason?: string;
      created_at: string;
    }>;
    total: number;
  }> {
    return apiClient.get<any>('/chat/agent/audit', {
      company_id: companyId,
      limit,
    });
  }
}

// Export singleton instance
export const chatService = new ChatService();
export default chatService;

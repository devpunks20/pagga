'use client';

import { useState, useCallback } from 'react';
import type { ChatMessage } from '@/components/chat/ChatWidget';

export interface UseChatOptions {
  apiEndpoint?: string;
  systemPrompt?: string;
}

export function useChat(options: UseChatOptions = {}) {
  const {
    apiEndpoint = '/api/chat',
    systemPrompt = `You are a helpful legal assistant for Pagga, a platform that helps with company incorporation and legal document creation.

Your capabilities:
- Help users incorporate companies (C-Corp, LLC in Delaware, Wyoming, etc.)
- Create legal contracts (NDAs, employment agreements, advisor agreements, etc.)
- Answer legal and compliance questions
- Generate legal documents

When gathering information for incorporation or contracts:
1. Ask clarifying questions if information is missing
2. Be conversational and friendly
3. When you have enough info, offer to create the document/contract
4. Provide clear next steps

Important: You cannot provide legal advice. Always recommend users consult with a licensed attorney for specific legal matters.`,
  } = options;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = useCallback(
    async (content: string): Promise<ChatMessage> => {
      setIsLoading(true);

      try {
        // Build conversation history for context
        const conversationHistory = messages.map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

        // Call our API endpoint
        const response = await fetch(apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: content,
            history: conversationHistory,
            systemPrompt,
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`);
        }

        const data = await response.json();

        const assistantMessage: ChatMessage = {
          id: Date.now().toString(),
          role: 'assistant',
          content: data.message,
          timestamp: new Date(),
          actions: data.actions, // Actions the assistant suggests (e.g., "Create Contract")
        };

        setMessages((prev) => [...prev, assistantMessage]);
        return assistantMessage;
      } catch (error) {
        console.error('Chat error:', error);
        const errorMessage: ChatMessage = {
          id: Date.now().toString(),
          role: 'system',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMessage]);
        return errorMessage;
      } finally {
        setIsLoading(false);
      }
    },
    [messages, apiEndpoint, systemPrompt]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    clearMessages,
    addMessage,
  };
}

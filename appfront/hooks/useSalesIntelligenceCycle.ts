/**
 * Sales Intelligence Cycle Hook
 *
 * Monitors bi-weekly cycles and triggers questionnaires automatically.
 * Stores data in localStorage and syncs with backend.
 */

import { useEffect, useState, useCallback } from 'react';
import {
  SalesIntelligenceCycle,
  getCurrentCycleNumber,
  shouldTriggerCycle,
  createSalesIntelligenceCycle,
  STORAGE_KEYS,
  HumanQuestionResponse,
  AgentQuestionResponse,
} from '@/lib/salesIntelligence';

interface UseSalesIntelligenceCycleOptions {
  userId: string;
  enabledAgents?: Array<'cfo' | 'legal' | 'compliance' | 'payroll' | 'analytics'>;
  autoTrigger?: boolean; // Auto-trigger questionnaires on new cycle
}

interface UseSalesIntelligenceCycleReturn {
  currentCycle: SalesIntelligenceCycle | null;
  hasPendingQuestionnaire: boolean;
  isNewCycleAvailable: boolean;
  startNewCycle: () => void;
  submitHumanResponses: (responses: HumanQuestionResponse[]) => void;
  submitAgentResponses: (
    agentType: string,
    responses: AgentQuestionResponse[]
  ) => void;
  dismissCycle: () => void;
}

/**
 * Hook to manage Sales Intelligence cycles
 */
export function useSalesIntelligenceCycle({
  userId,
  enabledAgents = ['cfo'],
  autoTrigger = false,
}: UseSalesIntelligenceCycleOptions): UseSalesIntelligenceCycleReturn {
  const [currentCycle, setCurrentCycle] = useState<SalesIntelligenceCycle | null>(null);
  const [hasPendingQuestionnaire, setHasPendingQuestionnaire] = useState(false);
  const [isNewCycleAvailable, setIsNewCycleAvailable] = useState(false);

  /**
   * Load current cycle from localStorage
   */
  const loadCurrentCycle = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_CYCLE);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Reconstruct dates
        parsed.startDate = new Date(parsed.startDate);
        parsed.endDate = new Date(parsed.endDate);
        parsed.agentQuestionnaires = parsed.agentQuestionnaires.map((aq: any) => ({
          ...aq,
          createdAt: new Date(aq.createdAt),
          completedAt: aq.completedAt ? new Date(aq.completedAt) : undefined,
        }));
        parsed.humanQuestionnaires = parsed.humanQuestionnaires.map((hq: any) => ({
          ...hq,
          createdAt: new Date(hq.createdAt),
          completedAt: hq.completedAt ? new Date(hq.completedAt) : undefined,
        }));
        setCurrentCycle(parsed);

        // Check if there's a pending human questionnaire
        const humanQ = parsed.humanQuestionnaires.find(
          (q: any) => q.userId === userId && !q.completedAt
        );
        setHasPendingQuestionnaire(!!humanQ);
      }
    } catch (error) {
      console.error('Failed to load current cycle:', error);
    }
  }, [userId]);

  /**
   * Check if a new cycle should be triggered
   */
  const checkForNewCycle = useCallback(() => {
    const lastCycleStr = localStorage.getItem(STORAGE_KEYS.LAST_CYCLE_TRIGGER);
    const lastCycleNumber = lastCycleStr ? parseInt(lastCycleStr, 10) : 0;

    if (shouldTriggerCycle(lastCycleNumber)) {
      setIsNewCycleAvailable(true);

      if (autoTrigger && !currentCycle) {
        startNewCycle();
      }
    }
  }, [autoTrigger, currentCycle]);

  /**
   * Start a new cycle
   */
  const startNewCycle = useCallback(() => {
    const newCycle = createSalesIntelligenceCycle(userId, enabledAgents);
    setCurrentCycle(newCycle);
    setHasPendingQuestionnaire(true);
    setIsNewCycleAvailable(false);

    // Save to localStorage
    localStorage.setItem(STORAGE_KEYS.CURRENT_CYCLE, JSON.stringify(newCycle));
    localStorage.setItem(
      STORAGE_KEYS.LAST_CYCLE_TRIGGER,
      getCurrentCycleNumber().toString()
    );
  }, [userId, enabledAgents]);

  /**
   * Submit human questionnaire responses
   */
  const submitHumanResponses = useCallback(
    (responses: HumanQuestionResponse[]) => {
      if (!currentCycle) return;

      const updatedCycle = { ...currentCycle };
      const humanQ = updatedCycle.humanQuestionnaires.find((q) => q.userId === userId);

      if (humanQ) {
        humanQ.responses = responses;
        humanQ.completedAt = new Date();
      }

      // Check if all questionnaires are completed
      const allCompleted =
        updatedCycle.humanQuestionnaires.every((q) => q.completedAt) &&
        updatedCycle.agentQuestionnaires.every((q) => q.completedAt);

      if (allCompleted) {
        updatedCycle.status = 'completed';
      } else {
        updatedCycle.status = 'in_progress';
      }

      setCurrentCycle(updatedCycle);
      setHasPendingQuestionnaire(false);
      localStorage.setItem(STORAGE_KEYS.CURRENT_CYCLE, JSON.stringify(updatedCycle));

      // TODO: Sync with backend
      console.log('Human questionnaire submitted:', { responses, cycle: updatedCycle });
    },
    [currentCycle, userId]
  );

  /**
   * Submit agent questionnaire responses (called by agents)
   */
  const submitAgentResponses = useCallback(
    (agentType: string, responses: AgentQuestionResponse[]) => {
      if (!currentCycle) return;

      const updatedCycle = { ...currentCycle };
      const agentQ = updatedCycle.agentQuestionnaires.find((q) => q.agentType === agentType);

      if (agentQ) {
        agentQ.responses = responses;
        agentQ.completedAt = new Date();
      }

      // Check if all questionnaires are completed
      const allCompleted =
        updatedCycle.humanQuestionnaires.every((q) => q.completedAt) &&
        updatedCycle.agentQuestionnaires.every((q) => q.completedAt);

      if (allCompleted) {
        updatedCycle.status = 'completed';
      }

      setCurrentCycle(updatedCycle);
      localStorage.setItem(STORAGE_KEYS.CURRENT_CYCLE, JSON.stringify(updatedCycle));

      // TODO: Sync with backend
      console.log('Agent questionnaire submitted:', { agentType, responses, cycle: updatedCycle });
    },
    [currentCycle]
  );

  /**
   * Dismiss the current cycle without completing
   */
  const dismissCycle = useCallback(() => {
    setHasPendingQuestionnaire(false);
    // Keep the cycle in storage but mark as dismissed
  }, []);

  /**
   * Initialize on mount
   */
  useEffect(() => {
    loadCurrentCycle();
    checkForNewCycle();

    // Check for new cycles every hour
    const interval = setInterval(checkForNewCycle, 1000 * 60 * 60);

    return () => clearInterval(interval);
  }, [loadCurrentCycle, checkForNewCycle]);

  return {
    currentCycle,
    hasPendingQuestionnaire,
    isNewCycleAvailable,
    startNewCycle,
    submitHumanResponses,
    submitAgentResponses,
    dismissCycle,
  };
}

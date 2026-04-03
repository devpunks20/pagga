'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  HumanQuestionnaire as HumanQuestionnaireType,
  HumanQuestion,
  HumanQuestionResponse,
  validateHumanQuestionnaire,
  getCycleDates,
} from '@/lib/salesIntelligence';
import { CheckCircle2, Circle, TrendingUp } from 'lucide-react';

interface HumanQuestionnaireProps {
  questionnaire: HumanQuestionnaireType;
  onSubmit: (responses: HumanQuestionResponse[]) => void;
  onCancel?: () => void;
}

/**
 * Human Growth Questionnaire Component
 * Bi-weekly questionnaire for founders/operators to track growth goals
 */
export function HumanQuestionnaire({
  questionnaire,
  onSubmit,
  onCancel,
}: HumanQuestionnaireProps) {
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const currentQuestion = questionnaire.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questionnaire.questions.length - 1;
  const { startDate, endDate } = getCycleDates(questionnaire.cycle);

  const handleAnswer = (questionId: string, answer: any) => {
    setResponses((prev) => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < questionnaire.questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handleSubmit = () => {
    const formattedResponses: HumanQuestionResponse[] = questionnaire.questions
      .filter((q) => responses[q.id] !== undefined)
      .map((q) => ({
        questionId: q.id,
        answer: responses[q.id],
        notes: notes[q.id],
      }));

    onSubmit(formattedResponses);
  };

  const isAnswered = (questionId: string) => {
    return responses[questionId] !== undefined && responses[questionId] !== '';
  };

  const canProceed = () => {
    if (currentQuestion.required) {
      return isAnswered(currentQuestion.id);
    }
    return true;
  };

  const canSubmit = () => {
    const tempQuestionnaire = {
      ...questionnaire,
      responses: questionnaire.questions
        .filter((q) => responses[q.id] !== undefined)
        .map((q) => ({
          questionId: q.id,
          answer: responses[q.id],
        })),
    };
    return validateHumanQuestionnaire(tempQuestionnaire);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <GlassCard className="p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-purple-500 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Growth Questionnaire</h2>
              <p className="text-sm text-gray-400">
                Cycle #{questionnaire.cycle} • {startDate.toLocaleDateString()} -{' '}
                {endDate.toLocaleDateString()}
              </p>
            </div>
          </div>
          <p className="text-gray-300">
            Help Pagga AI optimize your growth strategy by answering these bi-weekly questions.
            Your responses train the agents to better support your goals.
          </p>
        </div>

        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">
              Question {currentQuestionIndex + 1} of {questionnaire.questions.length}
            </span>
            <span className="text-sm text-gray-400">
              {Math.round(((currentQuestionIndex + 1) / questionnaire.questions.length) * 100)}%
              complete
            </span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-purple-600 to-purple-500 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${((currentQuestionIndex + 1) / questionnaire.questions.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Question */}
        <div className="mb-8">
          <div className="flex items-start gap-3 mb-6">
            <div className="mt-1">
              {isAnswered(currentQuestion.id) ? (
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              ) : (
                <Circle className="w-6 h-6 text-gray-500" />
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-semibold text-white mb-2">
                {currentQuestion.question}
                {currentQuestion.required && <span className="text-red-500 ml-1">*</span>}
              </h3>
              <span className="inline-block px-3 py-1 bg-purple-500/20 text-purple-300 text-xs rounded-full">
                {currentQuestion.category}
              </span>
            </div>
          </div>

          {/* Answer Input */}
          <div className="space-y-4">
            {renderInput(currentQuestion, responses[currentQuestion.id], (value) =>
              handleAnswer(currentQuestion.id, value)
            )}

            {/* Optional Notes */}
            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Additional notes (optional)
              </label>
              <Input
                value={notes[currentQuestion.id] || ''}
                onChange={(e) =>
                  setNotes((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                }
                placeholder="Add any context or details..."
                className="bg-[#14152E] border-white/10"
              />
            </div>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between pt-6 border-t border-white/10">
          <div className="flex gap-2">
            {currentQuestionIndex > 0 && (
              <Button variant="outline" onClick={handleBack}>
                Back
              </Button>
            )}
            {onCancel && (
              <Button variant="ghost" onClick={onCancel}>
                Save for Later
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            {!isLastQuestion ? (
              <Button
                onClick={handleNext}
                disabled={currentQuestion.required && !canProceed()}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Next
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit()}
                className="bg-green-600 hover:bg-green-700"
              >
                Submit Questionnaire
              </Button>
            )}
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="mt-6 pt-6 border-t border-white/10">
          <p className="text-xs text-gray-500 mb-3">Jump to question:</p>
          <div className="flex flex-wrap gap-2">
            {questionnaire.questions.map((q, index) => (
              <button
                key={q.id}
                onClick={() => setCurrentQuestionIndex(index)}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  index === currentQuestionIndex
                    ? 'bg-purple-600 text-white'
                    : isAnswered(q.id)
                    ? 'bg-green-600/20 text-green-400 border border-green-500/30'
                    : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

// ============================================================================
// INPUT RENDERERS
// ============================================================================

function renderInput(
  question: HumanQuestion,
  value: any,
  onChange: (value: any) => void
): React.ReactElement {
  switch (question.inputType) {
    case 'text':
      return (
        <Input
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your answer..."
          className="bg-[#14152E] border-white/10 text-white"
        />
      );

    case 'number':
      return (
        <Input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(Number(e.target.value))}
          placeholder="Enter a number..."
          className="bg-[#14152E] border-white/10 text-white"
        />
      );

    case 'select':
      return (
        <div className="space-y-2">
          {question.options?.map((option) => (
            <button
              key={option}
              onClick={() => onChange(option)}
              className={`w-full p-4 rounded-lg border-2 text-left transition-all ${
                value === option
                  ? 'border-purple-500 bg-purple-500/10'
                  : 'border-white/10 bg-[#14152E] hover:border-purple-500/50'
              }`}
            >
              <span className="text-white font-medium">{option}</span>
            </button>
          ))}
        </div>
      );

    case 'multiselect':
      return (
        <div className="space-y-2">
          {question.options?.map((option) => {
            const selected = Array.isArray(value) && value.includes(option);
            return (
              <button
                key={option}
                onClick={() => {
                  const current = Array.isArray(value) ? value : [];
                  const updated = selected
                    ? current.filter((v) => v !== option)
                    : [...current, option];
                  onChange(updated);
                }}
                className={`w-full p-4 rounded-lg border-2 text-left transition-all flex items-center gap-3 ${
                  selected
                    ? 'border-purple-500 bg-purple-500/10'
                    : 'border-white/10 bg-[#14152E] hover:border-purple-500/50'
                }`}
              >
                {selected ? (
                  <CheckCircle2 className="w-5 h-5 text-purple-500" />
                ) : (
                  <Circle className="w-5 h-5 text-gray-500" />
                )}
                <span className="text-white font-medium">{option}</span>
              </button>
            );
          })}
        </div>
      );

    default:
      return <div className="text-gray-400">Unsupported input type</div>;
  }
}

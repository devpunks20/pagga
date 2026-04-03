'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { HumanQuestionnaire, QuestionnaireBanner } from '@/components/intelligence';
import { createHumanQuestionnaire, HumanQuestionResponse } from '@/lib/salesIntelligence';
import { ArrowLeft, CheckCircle2, TrendingUp } from 'lucide-react';
import { useRouter } from 'next/navigation';

/**
 * Sales Intelligence Demo & Testing Page
 *
 * Demonstrates the bi-weekly growth questionnaire flow.
 * Access at: /dashboard/intelligence-demo
 */
export default function IntelligenceDemoPage() {
  const router = useRouter();
  const [showBanner, setShowBanner] = useState(true);
  const [showQuestionnaire, setShowQuestionnaire] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [responses, setResponses] = useState<HumanQuestionResponse[] | null>(null);

  // Create a sample questionnaire
  const questionnaire = createHumanQuestionnaire('demo-user-123');

  const handleStart = () => {
    setShowBanner(false);
    setShowQuestionnaire(true);
  };

  const handleSubmit = (submittedResponses: HumanQuestionResponse[]) => {
    console.log('Questionnaire submitted:', submittedResponses);
    setResponses(submittedResponses);
    setShowQuestionnaire(false);
    setCompleted(true);
  };

  const handleReset = () => {
    setShowBanner(true);
    setShowQuestionnaire(false);
    setCompleted(false);
    setResponses(null);
  };

  return (
    <div className="min-h-screen bg-[#0A0B1A] text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-[#0A0B1A]/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => router.back()}
              className="hover:bg-white/5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <div>
              <h1 className="text-xl font-semibold">Sales Intelligence Demo</h1>
              <p className="text-sm text-gray-400">
                Test the bi-weekly growth questionnaire flow
              </p>
            </div>
          </div>
          {completed && (
            <Button onClick={handleReset} className="bg-purple-600 hover:bg-purple-700">
              Reset Demo
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {!showQuestionnaire && !completed && (
          <div className="space-y-6">
            {/* Info Section */}
            <GlassCard className="p-8">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-purple-500 flex items-center justify-center flex-shrink-0">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold mb-2">Sales Intelligence Cycle</h2>
                  <p className="text-gray-400 mb-6">
                    Every two weeks, Pagga AI prompts you with a growth questionnaire to optimize your
                    business strategy. Your responses train the agents to better support your goals.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                      <div className="text-2xl font-bold text-purple-400 mb-1">8</div>
                      <div className="text-sm text-gray-400">Questions</div>
                    </div>
                    <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                      <div className="text-2xl font-bold text-purple-400 mb-1">~5 min</div>
                      <div className="text-sm text-gray-400">Completion Time</div>
                    </div>
                    <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                      <div className="text-2xl font-bold text-purple-400 mb-1">Bi-weekly</div>
                      <div className="text-sm text-gray-400">Frequency</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-semibold text-white">Question Categories:</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Growth goals and targets
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Sales and revenue metrics
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Fundraising status
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Product roadmap
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Hiring plans
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                        Current blockers
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>

            {/* Banner Demo */}
            {showBanner && (
              <QuestionnaireBanner
                onStart={handleStart}
                onDismiss={() => setShowBanner(false)}
              />
            )}

            {/* Features */}
            {!showBanner && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <GlassCard className="p-6">
                  <h4 className="font-semibold mb-2">📊 Progress Tracking</h4>
                  <p className="text-sm text-gray-400">
                    Visual progress bar and question navigation to track completion status.
                  </p>
                </GlassCard>
                <GlassCard className="p-6">
                  <h4 className="font-semibold mb-2">✅ Smart Validation</h4>
                  <p className="text-sm text-gray-400">
                    Required questions are validated before proceeding to ensure quality responses.
                  </p>
                </GlassCard>
                <GlassCard className="p-6">
                  <h4 className="font-semibold mb-2">💾 Auto-Save</h4>
                  <p className="text-sm text-gray-400">
                    Responses are saved to localStorage so you can resume anytime.
                  </p>
                </GlassCard>
              </div>
            )}

            {/* CTA */}
            {!showBanner && (
              <div className="text-center py-8">
                <Button
                  onClick={handleStart}
                  size="lg"
                  className="bg-purple-600 hover:bg-purple-700 text-lg px-8 py-6"
                >
                  Start Demo Questionnaire
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Questionnaire */}
        {showQuestionnaire && (
          <HumanQuestionnaire
            questionnaire={questionnaire}
            onSubmit={handleSubmit}
            onCancel={() => setShowQuestionnaire(false)}
          />
        )}

        {/* Completion Screen */}
        {completed && responses && (
          <div className="max-w-3xl mx-auto">
            <GlassCard className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-green-600/20 border-2 border-green-500 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              </div>

              <h2 className="text-2xl font-bold mb-3">Questionnaire Completed! 🎉</h2>
              <p className="text-gray-400 mb-8">
                Your responses have been submitted. Pagga AI agents will use this information to
                optimize their recommendations and better support your growth goals.
              </p>

              {/* Response Summary */}
              <div className="text-left mb-8">
                <h3 className="font-semibold mb-4 text-center">Your Responses:</h3>
                <div className="space-y-3 bg-[#14152E] rounded-lg p-6 border border-white/10">
                  {responses.map((response, index) => {
                    const question = questionnaire.questions.find(q => q.id === response.questionId);
                    return (
                      <div key={response.questionId} className="pb-3 border-b border-white/10 last:border-0 last:pb-0">
                        <div className="text-sm text-gray-400 mb-1">
                          Q{index + 1}: {question?.question}
                        </div>
                        <div className="text-white font-medium">
                          {Array.isArray(response.answer)
                            ? response.answer.join(', ')
                            : response.answer.toString()}
                        </div>
                        {response.notes && (
                          <div className="text-sm text-gray-500 mt-1 italic">
                            Note: {response.notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Next Steps */}
              <div className="bg-purple-600/10 border border-purple-500/30 rounded-lg p-6 mb-6">
                <h4 className="font-semibold text-purple-300 mb-2">What happens next?</h4>
                <ul className="text-sm text-gray-300 space-y-2">
                  <li>✓ Your responses are analyzed by Pagga AI agents</li>
                  <li>✓ Agents update their recommendations based on your goals</li>
                  <li>✓ You'll receive the next questionnaire in 2 weeks</li>
                  <li>✓ Track your progress in the Intelligence Dashboard</li>
                </ul>
              </div>

              <div className="flex gap-3 justify-center">
                <Button onClick={handleReset} className="bg-purple-600 hover:bg-purple-700">
                  Try Again
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/dashboard')}
                >
                  Back to Dashboard
                </Button>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
}

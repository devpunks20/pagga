'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { X, TrendingUp, Calendar } from 'lucide-react';
import { getCycleDates, getCurrentCycleNumber } from '@/lib/salesIntelligence';

interface QuestionnaireBannerProps {
  onStart: () => void;
  onDismiss: () => void;
}

/**
 * Banner notification for pending Sales Intelligence questionnaires
 */
export function QuestionnaireBanner({ onStart, onDismiss }: QuestionnaireBannerProps) {
  const [isVisible, setIsVisible] = useState(true);
  const cycleNumber = getCurrentCycleNumber();
  const { startDate, endDate } = getCycleDates(cycleNumber);

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss();
  };

  if (!isVisible) return null;

  return (
    <div className="mb-6 bg-gradient-to-r from-purple-600 to-purple-500 rounded-lg p-6 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }} />
      </div>

      {/* Content */}
      <div className="relative z-10 flex items-start gap-4">
        <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
          <TrendingUp className="w-6 h-6 text-white" />
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-xl font-bold text-white">
              📊 Growth Questionnaire Available
            </h3>
            <span className="px-2 py-1 bg-white/20 text-white text-xs rounded-full font-medium">
              Cycle #{cycleNumber}
            </span>
          </div>

          <p className="text-white/90 mb-4">
            Help your AI agents optimize your growth strategy. Complete this bi-weekly questionnaire
            to train them on your latest goals and blockers. Takes ~5 minutes.
          </p>

          <div className="flex items-center gap-6 mb-4">
            <div className="flex items-center gap-2 text-white/80 text-sm">
              <Calendar className="w-4 h-4" />
              <span>
                {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} -{' '}
                {endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
            <div className="text-white/80 text-sm">
              • 8 questions
            </div>
            <div className="text-white/80 text-sm">
              • ~5 min
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={onStart}
              className="bg-white text-purple-600 hover:bg-gray-100 font-semibold"
            >
              Start Questionnaire →
            </Button>
            <Button
              onClick={handleDismiss}
              variant="ghost"
              className="text-white hover:bg-white/10"
            >
              Remind me later
            </Button>
          </div>
        </div>

        <button
          onClick={handleDismiss}
          className="text-white/60 hover:text-white transition-colors flex-shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

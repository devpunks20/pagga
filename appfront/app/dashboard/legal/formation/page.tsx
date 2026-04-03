'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import IncorporationWizard from '@/components/formation/IncorporationWizard';

function FormationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Map URL params to wizard values
  // type=llc → 'LLC', type=c-corp → 'C-Corp'
  const typeParam = searchParams.get('type') ?? '';
  const stateParam = (searchParams.get('state') ?? 'DE').toUpperCase();

  const entityTypeMap: Record<string, string> = {
    llc: 'LLC',
    'c-corp': 'C-Corp',
    corp: 'C-Corp',
    LLC: 'LLC',
    'C-Corp': 'C-Corp',
  };
  const initialEntityType = entityTypeMap[typeParam] ?? typeParam;

  const validStates = ['DE', 'WY', 'CA', 'NY', 'TX', 'FL', 'NV'];
  const initialJurisdiction = validStates.includes(stateParam) ? stateParam : 'DE';

  const entityLabel =
    initialEntityType === 'LLC'
      ? `${stateParam === 'WY' ? 'Wyoming' : 'Delaware'} LLC`
      : 'Delaware C-Corp';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()} className="shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">
            Form a {initialEntityType ? entityLabel : 'New Entity'}
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">
            AI-guided incorporation — filed in 24–72 hours
          </p>
        </div>
      </div>

      {/* Wizard */}
      <IncorporationWizard
        initialEntityType={initialEntityType}
        initialJurisdiction={initialJurisdiction}
      />
    </div>
  );
}

export default function FormationPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full" />
      </div>
    }>
      <FormationContent />
    </Suspense>
  );
}

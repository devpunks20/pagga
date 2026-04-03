interface StepProgressProps {
  currentStep: 1 | 2 | 3;
}

export default function StepProgress({ currentStep }: StepProgressProps) {
  const steps = [
    { number: 1, label: 'Company Details' },
    { number: 2, label: 'Founders & Officers' },
    { number: 3, label: 'Review & Sign' },
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <div key={step.number} className="flex items-center flex-1">
            {/* Step Circle */}
            <div className="flex flex-col items-center">
              <div
                className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-semibold transition-all ${
                  step.number < currentStep
                    ? 'bg-[#2DDAB1] border-[#2DDAB1] text-[#0B1426]'
                    : step.number === currentStep
                    ? 'border-[#2DDAB1] text-[#2DDAB1] animate-pulse'
                    : 'border-[#374151] text-[#64748B]'
                }`}
              >
                {step.number < currentStep ? (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  step.number
                )}
              </div>
              <span
                className={`mt-2 text-sm font-medium ${
                  step.number <= currentStep ? 'text-[#F1F5F9]' : 'text-[#64748B]'
                }`}
              >
                {step.label}
              </span>
            </div>

            {/* Connector Line */}
            {index < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-4 transition-all ${
                  step.number < currentStep ? 'bg-[#2DDAB1]' : 'bg-[#374151]'
                }`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Check,
  Clock,
  AlertCircle,
  Loader2,
  FileText,
  Send,
  CheckCircle2,
  Building,
  ChevronRight,
} from 'lucide-react';

interface WorkflowStep {
  id: number;
  step_name: string;
  step_order: number;
  status: string;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
  requires_approval: boolean;
}

interface WorkflowProgress {
  workflow_id: string;
  workflow_type: string;
  status: string;
  current_step: string;
  total_steps: number;
  completed_steps: number;
  percent_complete: number;
  started_at: string;
  completed_at?: string;
  steps: WorkflowStep[];
}

const STEP_DISPLAY_NAMES: Record<string, string> = {
  intake: 'Information Intake',
  name_check: 'Name Availability Check',
  document_generation: 'Document Generation',
  review: 'Document Review',
  filing: 'State Filing Submission',
  ein_application: 'EIN Application',
  post_formation_setup: 'Post-Formation Setup',
};

const STEP_DESCRIPTIONS: Record<string, string> = {
  intake: 'Validating your company information',
  name_check: 'Checking name availability with the state',
  document_generation: 'Generating your formation documents',
  review: 'Awaiting your approval of documents',
  filing: 'Submitting filing to state (3-5 business days)',
  ein_application: 'Applying for EIN with IRS (4-7 business days)',
  post_formation_setup: 'Finalizing your entity records',
};

export default function WorkflowStatus({ workflowId }: { workflowId: string }) {
  const [progress, setProgress] = useState<WorkflowProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    loadProgress();
    // Poll every 5 seconds for updates
    const interval = setInterval(loadProgress, 5000);
    return () => clearInterval(interval);
  }, [workflowId]);

  const loadProgress = async () => {
    try {
      const res = await fetch(`/api/formation/workflow/${workflowId}/progress`);
      if (res.ok) {
        const data = await res.json();
        setProgress(data);
      }
    } catch (error) {
      console.error('Failed to load progress:', error);
    } finally {
      setLoading(false);
    }
  };

  const approveDocuments = async () => {
    setApproving(true);
    try {
      const res = await fetch(`/api/formation/workflow/${workflowId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (res.ok) {
        await loadProgress();
      } else {
        alert('Failed to approve documents');
      }
    } catch (error) {
      console.error('Failed to approve:', error);
      alert('Failed to approve documents');
    } finally {
      setApproving(false);
    }
  };

  const getStepIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <Check className="w-5 h-5 text-white" />;
      case 'in_progress':
        return <Loader2 className="w-5 h-5 text-white animate-spin" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-white" />;
      case 'pending':
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStepColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500';
      case 'in_progress':
        return 'bg-blue-500';
      case 'failed':
        return 'bg-red-500';
      case 'pending':
      default:
        return 'bg-gray-300 dark:bg-gray-700';
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      in_progress: 'default',
      completed: 'success',
      failed: 'destructive',
    };

    return (
      <Badge variant={variants[status] || 'secondary'}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
      </div>
    );
  }

  if (!progress) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <p className="text-gray-500">Workflow not found</p>
        </CardContent>
      </Card>
    );
  }

  const currentStepData = progress.steps.find((s) => s.step_name === progress.current_step);
  const requiresApproval = currentStepData?.requires_approval && currentStepData.status === 'in_progress';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building className="w-6 h-6" />
                Company Incorporation
              </CardTitle>
              <CardDescription className="mt-2">
                {progress.workflow_type.replace('_', ' ').toUpperCase()}
              </CardDescription>
            </div>
            {getStatusBadge(progress.status)}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Overall Progress</span>
                <span className="font-semibold">{progress.percent_complete}%</span>
              </div>
              <Progress value={progress.percent_complete} className="h-3" />
              <p className="text-sm text-gray-500 mt-2">
                {progress.completed_steps} of {progress.total_steps} steps completed
              </p>
            </div>

            {progress.status === 'completed' && (
              <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                  <span className="font-semibold text-green-700 dark:text-green-400">
                    Incorporation Complete!
                  </span>
                </div>
                <p className="text-sm text-green-600 dark:text-green-500 mt-2">
                  Your company is now officially registered. Welcome to the entrepreneurial journey!
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Steps */}
      <Card>
        <CardHeader>
          <CardTitle>Incorporation Steps</CardTitle>
          <CardDescription>Track your progress through the incorporation process</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {progress.steps
              .sort((a, b) => a.step_order - b.step_order)
              .map((step, index) => (
                <div key={step.id} className="relative">
                  {/* Connector Line */}
                  {index < progress.steps.length - 1 && (
                    <div className="absolute left-5 top-12 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-700" />
                  )}

                  <div className="flex items-start gap-4">
                    {/* Icon */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${getStepColor(step.status)}`}>
                      {getStepIcon(step.status)}
                    </div>

                    {/* Content */}
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">{STEP_DISPLAY_NAMES[step.step_name] || step.step_name}</h3>
                        {getStatusBadge(step.status)}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {STEP_DESCRIPTIONS[step.step_name] || ''}
                      </p>

                      {/* Timestamps */}
                      {step.started_at && (
                        <p className="text-xs text-gray-500 mt-2">
                          Started: {new Date(step.started_at).toLocaleString()}
                        </p>
                      )}
                      {step.completed_at && (
                        <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                          Completed: {new Date(step.completed_at).toLocaleString()}
                        </p>
                      )}

                      {/* Error Message */}
                      {step.error_message && (
                        <div className="mt-3 bg-red-50 dark:bg-red-950/20 p-3 rounded-lg">
                          <p className="text-sm text-red-600 dark:text-red-400">{step.error_message}</p>
                        </div>
                      )}

                      {/* Approval Required */}
                      {step.requires_approval && step.status === 'in_progress' && (
                        <div className="mt-4 bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-semibold flex items-center gap-2">
                                <FileText className="w-4 h-4" />
                                Approval Required
                              </h4>
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Please review and approve the generated documents to proceed.
                              </p>
                            </div>
                            <Button
                              onClick={approveDocuments}
                              disabled={approving}
                              size="sm"
                            >
                              {approving ? (
                                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                              ) : (
                                <Send className="w-4 h-4 mr-2" />
                              )}
                              Approve
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </CardContent>
      </Card>

      {/* Next Steps */}
      {progress.status === 'in_progress' && (
        <Card>
          <CardHeader>
            <CardTitle>What Happens Next?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {progress.current_step === 'filing' && (
                <p className="text-sm">
                  Your filing has been submitted to the state. You'll receive a confirmation email once it's approved (typically 3-5 business days).
                </p>
              )}
              {progress.current_step === 'ein_application' && (
                <p className="text-sm">
                  We've submitted your EIN application to the IRS. You'll receive your EIN via email within 4-7 business days.
                </p>
              )}
              {requiresApproval && (
                <div className="flex items-start gap-2 bg-yellow-50 dark:bg-yellow-950/20 p-4 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-yellow-700 dark:text-yellow-400">Action Required</p>
                    <p className="text-sm text-yellow-600 dark:text-yellow-500 mt-1">
                      Please review and approve the documents above to continue.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

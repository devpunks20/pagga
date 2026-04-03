import WorkflowStatus from '@/components/formation/WorkflowStatus';

export default async function WorkflowStatusPage({ params }: { params: Promise<{ workflowId: string }> }) {
  const { workflowId } = await params;
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-950 py-12">
      <WorkflowStatus workflowId={workflowId} />
    </div>
  );
}

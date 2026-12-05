import { EmptyState, PageHeader } from "@/components/sarafi";

export function AdminPlaceholderPage({
  code,
  title,
}: {
  code: string;
  title: string;
}) {
  return (
    <div className="space-y-4">
      <PageHeader title={`${code} · ${title}`} />
      <EmptyState
        title={`Screen ${code} will be built in the next phase`}
        description={`${title} (${code}) is scheduled for the next HQ phase.`}
      />
    </div>
  );
}

import { Layers } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/sarafi";

export interface BranchPlaceholderProps {
  code: string;
  title: string;
  description: string;
}

export function BranchPlaceholder({
  code,
  title,
  description,
}: BranchPlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={`${code} — ${title}`} description={description} />
      <EmptyState
        icon={Layers}
        title={`Screen ${code} will be built in the next phase`}
        description="This route and navigation item are wired into BranchLayout. Operational forms, tables, and mock workflows will be added next."
      />
    </div>
  );
}

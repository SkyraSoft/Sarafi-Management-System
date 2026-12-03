import type { TimelineEvent } from "@/components/sarafi";

export const MOCK_SAMPLE_TIMELINE: TimelineEvent[] = [
  {
    id: "ev-1",
    timestamp: "2026-12-03 09:15",
    actor: "Teller (UAE)",
    title: "Transaction created",
    detail: "Customer presented Emirates ID and deposited 45,000.00 AED.",
    status: "Completed",
  },
  {
    id: "ev-2",
    timestamp: "2026-12-03 09:18",
    actor: "Branch Manager",
    title: "Manager PIN verified",
    detail: "Verified high-value cash intake threshold.",
    status: "Active",
  },
  {
    id: "ev-3",
    timestamp: "2026-12-03 09:20",
    actor: "System",
    title: "Receipt printed",
    detail: "Customer Copy & Office Copy generated.",
  },
];

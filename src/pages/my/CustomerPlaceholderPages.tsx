import { EmptyState, PageHeader } from "@/components/sarafi";

export function CustomerTrackingPlaceholderPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="CP-03 · Live Transfer & Commitment Tracker"
        description="Track active Hawala transfers and Future Commitments."
      />
      <EmptyState
        title="Coming in Phase 7b"
        description="CP-03 Live Transfer & Commitment Tracker will be implemented in Phase 7b."
      />
    </div>
  );
}

export function CustomerBeneficiariesPlaceholderPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="CP-04 · Saved Beneficiaries"
        description="Pre-register and manage saved payout recipients."
      />
      <EmptyState
        title="Coming in Phase 7b"
        description="CP-04 Saved Beneficiaries will be implemented in Phase 7b."
      />
    </div>
  );
}

export function CustomerProfilePlaceholderPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="CP-05 · Profile & KYC Vault"
        description="Verified identity documents, security settings, and active sessions."
      />
      <EmptyState
        title="Coming in Phase 7b"
        description="CP-05 Profile & KYC Vault will be implemented in Phase 7b."
      />
    </div>
  );
}

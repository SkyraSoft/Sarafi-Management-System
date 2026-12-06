// Verifies tracked phase deliverables and verify-all coverage against PHASE-LEDGER.md.
import fs from "node:fs";
import { execSync } from "node:child_process";

const tracked = new Set(execSync("git ls-files", { encoding: "utf8" }).split(/\r?\n/).filter(Boolean));
const commits = execSync("git log --reverse --format=%h%x09%s", { encoding: "utf8" }).split(/\r?\n/).filter(Boolean).map(l => {
  const [hash, ...rest] = l.split("\t");
  return { hash, msg: rest.join("\t") };
});

const phases = [
  { phase: "1", match: /^Phase 1:/, files: ["src/config/brand.tsx", "src/config/currencies.ts", "src/config/branches.ts", "src/lib/money.ts", "src/components/sarafi/PrintSheet.tsx", "src/layouts/BranchLayout.tsx", "src/pages/dev/DesignSystem.tsx"] },
  { phase: "1b", match: /^Phase 1b:/, files: ["src/pages/branch/DashboardPage.tsx", "src/pages/branch/CustomersPage.tsx", "src/pages/branch/LedgersPage.tsx", "src/pages/branch/TransfersPage.tsx", "src/pages/branch/VaultPage.tsx", "src/pages/branch/ClosingPage.tsx", "src/pages/branch/ExpensesPage.tsx", "src/pages/branch/FaxesPage.tsx", "src/pages/branch/RatesPage.tsx", "src/pages/branch/ReportsPage.tsx", "scripts/verify.mjs"] },
  { phase: "2a", match: /^Phase 2a:/, files: ["src/mock/branch-dashboard.ts", "src/mock/activity-feed.ts"] },
  { phase: "2b", match: /^Phase 2b:/, files: ["src/mock/customers.ts", "src/stores/customersStore.ts", "src/components/sarafi/AddCustomerModal.tsx", "src/stores/roleStore.ts", "scripts/verify-interactions.mjs"] },
  { phase: "3a", match: /^Phase 3a:/, files: ["src/stores/ledgerStore.ts", "src/mock/ledgers.ts", "src/mock/rates.ts", "src/components/sarafi/CounterModals.tsx", "scripts/verify-phase3a.mjs"] },
  { phase: "3b", match: /^Phase 3b:/, files: ["src/mock/loans.ts", "src/stores/loansStore.ts", "src/pages/branch/LoansModals.tsx", "src/pages/branch/ActiveLoansSection.tsx", "scripts/verify-phase3b.mjs"] },
  { phase: "4a", match: /^Phase 4a:/, files: ["src/mock/hawalas.ts", "src/stores/hawalaStore.ts", "src/stores/wireStore.ts", "src/components/sarafi/HawalaWizardModal.tsx", "src/pages/branch/TransfersModals.tsx", "scripts/verify-phase4a.mjs"] },
  { phase: "4b", match: /^Phase 4b:/, files: ["src/mock/wires.ts", "src/mock/recalls.ts", "src/mock/commitments.ts", "src/stores/recallStore.ts", "src/stores/commitmentsStore.ts", "src/pages/branch/TransfersPhase4bModals.tsx", "src/pages/branch/TransfersPhase4bTabs.tsx", "scripts/verify-phase4b.mjs"] },
  { phase: "5a", match: /^Phase 5a:/, files: ["src/stores/cashStore.ts", "src/pages/branch/VaultModals.tsx", "scripts/verify-phase5a.mjs"] },
  { phase: "5b", match: /^Phase 5b:/, files: ["src/stores/businessDayStore.ts", "src/mock/business-days.ts", "src/config/denominations.ts", "src/pages/branch/ClosingPackDialog.tsx", "scripts/verify-phase5b.mjs"] },
  { phase: "6a", match: /^Phase 6a:/, files: ["src/mock/expenses.ts", "src/stores/expensesStore.ts", "src/mock/faxes.ts", "src/stores/faxesStore.ts", "src/components/sarafi/RecordExpenseModal.tsx", "scripts/verify-phase6a.mjs"] },
  { phase: "6b", match: /^Phase 6b:/, files: ["src/stores/ratesStore.ts", "src/pages/dev/DemoGuide.tsx", "README.md", "scripts/verify-phase6b.mjs"] },
  { phase: "7a", match: /^Phase 7a:/, files: ["src/mock/credentials.ts", "src/stores/customerAuthStore.ts", "src/stores/mailboxStore.ts", "src/stores/customerNotificationsStore.ts", "src/stores/flagsStore.ts", "src/layouts/CustomerLayout.tsx", "src/pages/my/AuthPages.tsx", "src/pages/my/CustomerDashboardPage.tsx", "src/pages/my/CustomerStatementsPage.tsx", "src/pages/dev/MailboxPage.tsx", "scripts/verify-phase7a.mjs"] },
  { phase: "7b", match: /^Phase 7b:/, files: ["src/pages/my/CustomerTrackingPage.tsx", "src/pages/my/CustomerBeneficiariesPage.tsx", "src/pages/my/CustomerProfilePage.tsx", "scripts/verify-phase7b.mjs"] },
  { phase: "8a", match: /^Phase 8a:/, files: ["src/layouts/AdminLayout.tsx", "src/config/hqNavigation.ts", "src/stores/hqRoleStore.ts", "src/stores/hqApprovalsStore.ts", "src/components/sarafi/PortalSwitcher.tsx", "src/mock/hq-finance.ts", "src/pages/admin/AdminDashboardPage.tsx", "src/pages/admin/AdminCustomersPage.tsx", "src/pages/admin/AdminCustomerDetailPage.tsx", "scripts/verify-phase8a.mjs"] },
  { phase: "8b", match: /^Phase 8b:/, files: ["src/pages/admin/AdminLedgersPage.tsx", "src/pages/admin/AdminPeerTransferPage.tsx", "src/pages/admin/AdminStatementsPage.tsx", "src/pages/admin/AdminTransfersPage.tsx", "src/pages/admin/AdminTransfersQueuePage.tsx", "scripts/verify-phase8b.mjs"] },
  { phase: "8c", match: /^Phase 8c:/, files: ["src/pages/admin/AdminVaultsPage.tsx", "src/pages/admin/AdminInventoryPage.tsx", "src/pages/admin/AdminExpensesPage.tsx", "src/pages/admin/AdminPartnersPage.tsx", "src/stores/hqFinanceStore.ts", "src/mock/hq-treasury.ts", "scripts/verify-phase8c.mjs"] },
  { phase: "8d", match: /^Phase 8d:/, files: ["src/pages/admin/AdminRatesPage.tsx", "src/pages/admin/AdminGlPage.tsx", "src/pages/admin/AdminReportsPage.tsx", "src/pages/admin/AdminSettingsPage.tsx", "src/stores/journalStore.ts", "src/stores/securityLogStore.ts", "src/pages/dev/StaffSetPinPage.tsx", "scripts/verify-all.mjs", "scripts/verify-phase8d.mjs"] },
  { phase: "9a", match: /^Phase 9a:/, files: ["scripts/verify-phase9a.mjs"] },
  { phase: "9b", match: /^Phase 9b:/, files: ["CONFORMANCE-BRANCH.md", "scripts/verify-conformance-branch.mjs"] },
  { phase: "9c", match: /^Phase 9c:/, files: ["CONFORMANCE-CUSTOMER-HQ.md", "scripts/verify-conformance-customer-hq.mjs"] },
  { phase: "9d", match: /^Phase 9d:/, files: ["src/pages/dev/LandingPage.tsx", "scripts/verify-a11y.mjs", "scripts/verify-phase9d.mjs", "CLIENT-DEMO.md", "public/.htaccess", "public/_redirects"] },
];

let md = "# Phase Ledger & Deliverable Audit\n\n## Completed Steps\n- Step 1: Repository Integrity (DONE)\n- Step 2: Phase Ledger (DONE)\n\n## Phase Deliverables\n\n| Phase | Commit | Message | Deliverables Checked | Status |\n| --- | --- | --- | --- | --- |\n";
let anyMissing = false;

for (const p of phases) {
  const c = commits.find(x => p.match.test(x.msg));
  const missing = [];
  for (const f of p.files) {
    const exists = fs.existsSync(f);
    const isTracked = tracked.has(f);
    const nonEmpty = exists && fs.statSync(f).size > 0;
    if (!exists || !isTracked || !nonEmpty) {
      missing.push(`${f} (exists=${exists}, tracked=${isTracked}, nonEmpty=${nonEmpty})`);
      anyMissing = true;
    }
  }
  const status = missing.length === 0 ? `PASS (${p.files.length}/${p.files.length})` : `MISSING: ${missing.join("; ")}`;
  md += `| ${p.phase} | \`${c ? c.hash : "MISSING"}\` | ${c ? c.msg : "MISSING"} | ${p.files.length} files | ${status} |\n`;
}

const verifyAllSrc = fs.readFileSync("scripts/verify-all.mjs", "utf8");
const allScripts = fs.readdirSync("scripts").filter(f => /^verify-.*\.mjs$/.test(f) && f !== "verify-all.mjs").sort();
const missingFromRunner = allScripts.filter(s => !verifyAllSrc.includes(s));

md += `\n## Verify Runner Coverage\n- Total \`scripts/verify-*.mjs\` suites (excluding \`verify-all.mjs\`): **${allScripts.length}**\n- Missing from \`scripts/verify-all.mjs\`: **${missingFromRunner.length === 0 ? "None" : missingFromRunner.join(", ")}**\n`;

fs.writeFileSync("PHASE-LEDGER.md", md);
console.log("anyMissing:", anyMissing, "allScripts:", allScripts.length, "missingFromRunner:", missingFromRunner);


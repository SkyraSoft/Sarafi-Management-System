import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, PlayCircle } from "lucide-react";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/sarafi";

interface DemoFlow {
  id: string;
  number: number;
  title: string;
  startUrl: string;
  steps: string[];
}

const DEMO_FLOWS: DemoFlow[] = [
  {
    id: "flow-1",
    number: 1,
    title: "Day-Start Opening",
    startUrl: "/branch/dashboard?daystart=pending",
    steps: [
      "Open /branch/dashboard?daystart=pending to see the 'Day-Start Opening Sign-Off pending' banner.",
      "Click 'Complete Day-Start Opening' to open BR-06 S1 (Morning Day-Start Opening Confirmation).",
      "Click 'Verify All (AED)', then switch to the PKR and SAR tabs and click 'Verify All (PKR)' and 'Verify All (SAR)'.",
      "Click 'Complete Day-Start Opening (Manager PIN)', enter Manager PIN (1234), and click 'Authorize' — the business day status becomes Open.",
    ],
  },
  {
    id: "flow-2",
    number: 2,
    title: "Create a Customer & See Pending Activation",
    startUrl: "/branch/customers",
    steps: [
      "Open 'Quick Action' in the top header and click 'Add New Customer' (requires Branch Manager role).",
      "Fill in Full Name, Email, Contact Number, WhatsApp Number, Identity Document Type, Identity Document Number, and click 'Create Customer'.",
      "Enter Manager PIN (1234) and click 'Authorize'.",
      "On /branch/customers, confirm the newly created customer row shows status 'Pending Activation'.",
    ],
  },
  {
    id: "flow-3",
    number: 3,
    title: "Cash Deposit then Customer Statement",
    startUrl: "/branch/ledgers",
    steps: [
      "On /branch/ledgers (or via 'Quick Action' -> 'New Cash Deposit / 3rd-Party Deposit'), click 'Cash Deposit'.",
      "Select a customer, currency (e.g. AED), enter amount (e.g. 1500), and click 'Review & Confirm'.",
      "Enter Staff PIN (1234) and click 'Authorize' — the new transaction appears at the top of the register.",
      "Switch to the 'Katha Statement & Print' tab (or click 'View Statement') to inspect and optionally print the customer's statement.",
    ],
  },
  {
    id: "flow-4",
    number: 4,
    title: "Cross-Currency Withdrawal with Guardrail Override",
    startUrl: "/branch/ledgers",
    steps: [
      "Click 'Cash Withdrawal' on /branch/ledgers (or via Quick Action -> 'New Cash Withdrawal').",
      "Select a customer with an AED pocket, choose a different Payout Currency (e.g. PKR), and enter an amount.",
      "Change the Spot Rate outside the ±1.5% guardrail (e.g. 72.00 instead of 77.00) so the 'Outside ±1.5% guardrail — Manager PIN override required' warning appears.",
      "Enter an override reason, click 'Proceed to PIN', enter Manager PIN (1234), and click 'Authorize'.",
    ],
  },
  {
    id: "flow-5",
    number: 5,
    title: "Hawala UAE to Pakistan with Payout at Receiving Branch",
    startUrl: "/branch/transfers?branch=UAE&dev=1",
    steps: [
      "On /branch/transfers?branch=UAE&dev=1, click 'New Hawala Transfer' (or Quick Action -> 'New Hawala Transfer').",
      "Complete Step 1 (Sender & Receiving Branch = Pakistan), Step 2 (Beneficiary & Payout Currency = PKR), and Step 3 (Review & Staff PIN 1234) to create the hawala.",
      "Note the generated Hawala Ref, then use the ?dev=1 Branch Switcher in the header to switch to 'Pakistan'.",
      "In the Payout Queue ('Ready Now'), locate the inbound hawala, click 'Pay Out Cash', enter the 6-digit Pickup Code + Staff PIN (1234), and confirm payout.",
    ],
  },
  {
    id: "flow-6",
    number: 6,
    title: "Loan Create, Cross-Currency Repayment & Extension Request",
    startUrl: "/branch/ledgers?tab=loans",
    steps: [
      "On /branch/ledgers?tab=loans ('Active Loans & Dues'), click '+ New Loan Receivable', select customer, currency (e.g. AED), principal, due date, and authorize with Manager PIN (1234).",
      "On the loan row, click 'Record Repayment', switch Repayment Currency to PKR, verify the live FX conversion, and authorize with Staff PIN (1234).",
      "Click 'Extend Due Date' on the loan row, choose a new due date and reason, and authorize with Manager PIN (1234) — status updates to 'Extension Pending HQ'.",
    ],
  },
  {
    id: "flow-7",
    number: 7,
    title: "Wire Dispatch, Bounce & Refund",
    startUrl: "/branch/transfers?branch=Pakistan&tab=wires",
    steps: [
      "On /branch/transfers?branch=Pakistan&tab=wires ('Manual Bank Wire Queue'), click 'Dispatch Wire' on a 'Pending Wire Dispatch' row.",
      "Select a local bank account, enter a Manual Bank Ref and Bank Fee, and authorize with Manager PIN (1234) — status becomes 'Dispatched'.",
      "On a Dispatched wire row, click 'Mark Bounced', enter a bounce reason, and authorize with Manager PIN (1234) — status becomes 'Returned by Bank — Action Required'.",
      "Click 'Refund to Customer' on the bounced wire, enter reason + Manager PIN (1234), and confirm status becomes 'Refunded to Customer'.",
    ],
  },
  {
    id: "flow-8",
    number: 8,
    title: "Evening Count with Faraq & A4 Closing Pack",
    startUrl: "/branch/closing",
    steps: [
      "On /branch/closing, ensure the business day is Open (open it in Section 1 if needed).",
      "In Section 2 (Evening Count & Daily Closing), enter physical denomination/total counts for a drawer that differ from the expected balance so a Faraq variance appears.",
      "Enter a Faraq note, click 'Submit Daily Closing', and authorize with Manager PIN (1234).",
      "In the mandatory A4 Daily Closing Pack dialog (ORIGINAL watermark, no Skip button), click 'Print ORIGINAL' to complete the closing.",
    ],
  },
  {
    id: "flow-9",
    number: 9,
    title: "Customer Activates MySarafi & Tracks a Hawala",
    startUrl: "/branch/dashboard",
    steps: [
      "In the Branch Portal, open 'Quick Action' -> 'Add New Customer', fill in details, click 'Create Customer', and authorize with Manager PIN (1234).",
      "Open /dev/mailbox, find the 'Account Activation' email for the new customer, and click 'Activate MySarafi Account' to open /my/activate?token=....",
      "Enter an 8+ character password, click 'Activate & Sign In', and confirm /my/dashboard shows three zero-balance pockets.",
      "Back in the Branch Portal, deposit funds for the customer and create a Katha-funded Hawala; then open /my/tracking (CP-03) as the customer and search the Hawala ref to view live progress.",
    ],
  },
  {
    id: "flow-10",
    number: 10,
    title: "Flow 10 — HQ Approves Loan Extension & Major Expense",
    startUrl: "/admin/customers/C-UAE-101",
    steps: [
      "Open HQ-03 (/admin/customers/C-UAE-101) and grant a Loan Due-Date Extension with HQ PIN 1234 while preserving OriginalDueDate.",
      "Open HQ-11 (/admin/expenses) and approve a Pending HQ approval major expense with HQ PIN 1234.",
      "Switch to Branch Portal (BR-07 / BR-02) and MySarafi (CP-02) to verify the approved expense, deducted cash, and extended loan due date appear live.",
    ],
  },
  {
    id: "flow-11",
    number: 11,
    title: "Flow 11 — HQ Edits Indicative Rate & Branch Conversion Uses It",
    startUrl: "/admin/rates",
    steps: [
      "Open HQ-13 (/admin/rates) and update AED->PKR indicative rate with HQ PIN 1234.",
      "Switch to Branch Portal BR-09 (/branch/rates) to confirm the updated reference rate and guardrail range appear immediately.",
      "Open BR-03 Deposit Conversion modal for AED->PKR and confirm the new rate range and deviation/override audit entry on HQ-13.",
    ],
  },
  {
    id: "flow-12",
    number: 12,
    title: "Flow 12 — HQ Lock Day & Rollover After Branch Closing",
    startUrl: "/admin/vaults",
    steps: [
      "Open BR-06 (/branch/closing) and submit a Daily Closing (or inspect a Closed — awaiting HQ review day).",
      "Switch to HQ-09 (/admin/vaults) -> Daily Closing & Faraq tab, classify any Pending HQ Investigation Faraq with HQ PIN 1234, and click Lock Day & Rollover.",
      "Return to BR-06 (/branch/closing) and verify the locked day and unblocked next Day-Start opening.",
    ],
  },
];

export function DemoGuidePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — Client Demo Scripted Walkthroughs (Mock PIN: 1234)
      </div>

      <header className="no-print border-b border-border bg-card px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-8 w-8 text-primary" />
          <div>
            <p className="text-sm font-semibold">{BRAND_CONFIG.productName}</p>
            <p className="text-xs text-muted-foreground">
              Client Demo Guide — 12 Scripted End-to-End Flows
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/dev/design-system">
              <ArrowLeft className="h-4 w-4" />
              Design System
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <Link to="/branch/dashboard?dev=1">
              <PlayCircle className="h-4 w-4" />
              Open Branch Portal (?dev=1)
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpen className="h-4 w-4 text-primary" />
          <span>
            Use PIN <code className="font-mono font-semibold text-foreground">1234</code> for all Staff / Manager / HQ PIN prompts.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DEMO_FLOWS.map((flow) => (
            <SectionCard
              key={flow.id}
              title={`Flow ${flow.number}: ${flow.title}`}
              actions={
                <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                  <Link to={flow.startUrl}>Launch</Link>
                </Button>
              }
            >
              <ol className="list-decimal pl-5 space-y-1.5 text-xs text-foreground">
                {flow.steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </SectionCard>
          ))}
        </div>
      </main>
    </div>
  );
}

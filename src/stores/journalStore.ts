import Decimal from "decimal.js";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import type { LedgerTransaction } from "@/mock/ledgers";

export interface JournalLine {
  account: string;
  debit: string;
  credit: string;
  currency: CurrencyCode;
}

export interface GeneralJournalEntry {
  entryId: string;
  date: string;
  branch: BranchId;
  sourceRef: string;
  sourceTxnId: string;
  eventType: string;
  reversesEntryId?: string;
  lines: JournalLine[];
  balanced: boolean;
}

/**
 * Minimal neutral Chart of Accounts mapping for live store events:
 * - Cash Deposit / 3rd-Party Cash Deposit: Dr Operational Cash/Bank | Cr Customer Katha Liability
 * - Cash Withdrawal: Dr Customer Katha Liability | Cr Operational Cash/Bank
 * - Katha-to-Katha Transfer: Dr Customer Katha Liability (Sender) | Cr Customer Katha Liability (Receiver)
 * - Hawala Cash Funding: Dr Operational Cash/Bank | Cr Hawala Clearing Liability
 * - Hawala Payout / Hawala Cash Refund: Dr Hawala Clearing Liability | Cr Operational Cash/Bank
 * - Loan Disbursement: Dr Loans Receivable | Cr Operational Cash/Bank
 * - Loan Repayment: Dr Operational Cash/Bank | Cr Loans Receivable
 * - Branch Expense / Bank Fee: Dr Operating Expense / Bank Charges | Cr Operational Cash/Bank
 * - Reversal (local, HQ contra, loan repayment reversal): negated lines of original journal entry
 *
 * Unmapped events (not auto-posted): FX Conversion, Walk-In Swap, Quota Draw, FutureCommitment.
 */
export const UNMAPPED_JOURNAL_EVENTS = [
  "FX Conversion",
  "Walk-In Swap",
  "Quota Draw",
  "FutureCommitment",
] as const;

export function deriveGeneralJournalFromLedgers(
  transactionsByBranch: Record<BranchId, LedgerTransaction[]>,
): GeneralJournalEntry[] {
  const entries: GeneralJournalEntry[] = [];
  const entryByTxnRef = new Map<string, GeneralJournalEntry>();
  let seq = 1001;

  // Process oldest-first so original entries exist before their reversals
  const allTxns: LedgerTransaction[] = [];
  for (const branch of ["UAE", "Pakistan", "KSA"] as const) {
    for (const t of transactionsByBranch[branch] ?? []) {
      allTxns.push(t);
    }
  }
  allTxns.sort((a, b) => a.createdAtMs - b.createdAtMs);

  for (const t of allTxns) {
    const ccy = t.primaryAmount.currency;
    const amt = new Decimal(t.primaryAmount.amount).abs().toFixed(2);
    if (new Decimal(amt).lte(0)) continue;

    const typeStr = t.type as string;

    if (typeStr === "Reversal") {
      const targetRef = t.contraOfRef;
      const origEntry = targetRef ? entryByTxnRef.get(targetRef) : undefined;
      if (origEntry) {
        const revLines: JournalLine[] = origEntry.lines.map((l) => ({
          account: l.account,
          debit: l.credit,
          credit: l.debit,
          currency: l.currency,
        }));
        const debitSum = revLines.reduce((a, l) => a.add(l.debit), new Decimal(0));
        const creditSum = revLines.reduce((a, l) => a.add(l.credit), new Decimal(0));
        const revEntry: GeneralJournalEntry = {
          entryId: `GJ-${seq++}`,
          date: t.createdAtLabel,
          branch: t.branch,
          sourceRef: t.ref,
          sourceTxnId: t.id,
          eventType: `Reversal of ${origEntry.sourceRef}`,
          reversesEntryId: origEntry.entryId,
          lines: revLines,
          balanced: debitSum.equals(creditSum),
        };
        entries.push(revEntry);
        entryByTxnRef.set(t.ref, revEntry);
      }
      continue;
    }

    let lines: JournalLine[] | null = null;
    if (typeStr === "Cash Deposit" || typeStr === "3rd-Party Cash Deposit") {
      lines = [
        { account: "Operational Cash / Bank", debit: amt, credit: "0.00", currency: ccy },
        { account: "Customer Katha Liability", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Cash Withdrawal") {
      lines = [
        { account: "Customer Katha Liability", debit: amt, credit: "0.00", currency: ccy },
        { account: "Operational Cash / Bank", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Katha-to-Katha Transfer") {
      lines = [
        {
          account: `Customer Katha Liability (${t.customerName ?? "Sender"})`,
          debit: amt,
          credit: "0.00",
          currency: ccy,
        },
        {
          account: `Customer Katha Liability (${t.receiverCustomerName ?? "Receiver"})`,
          debit: "0.00",
          credit: amt,
          currency: ccy,
        },
      ];
    } else if (typeStr === "Hawala Cash Funding") {
      lines = [
        { account: "Operational Cash / Bank", debit: amt, credit: "0.00", currency: ccy },
        { account: "Hawala Clearing Liability", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Hawala Payout" || typeStr === "Hawala Cash Refund") {
      lines = [
        { account: "Hawala Clearing Liability", debit: amt, credit: "0.00", currency: ccy },
        { account: "Operational Cash / Bank", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Loan Disbursement") {
      lines = [
        { account: "Loans Receivable", debit: amt, credit: "0.00", currency: ccy },
        { account: "Operational Cash / Bank", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Loan Repayment") {
      lines = [
        { account: "Operational Cash / Bank", debit: amt, credit: "0.00", currency: ccy },
        { account: "Loans Receivable", debit: "0.00", credit: amt, currency: ccy },
      ];
    } else if (typeStr === "Branch Expense" || typeStr === "Bank Fee") {
      lines = [
        {
          account:
            typeStr === "Bank Fee"
              ? "Bank & Transaction Charges"
              : "Branch Operating Expense",
          debit: amt,
          credit: "0.00",
          currency: ccy,
        },
        { account: "Operational Cash / Bank", debit: "0.00", credit: amt, currency: ccy },
      ];
    }

    if (!lines) continue;

    const debitSum = lines.reduce((a, l) => a.add(l.debit), new Decimal(0));
    const creditSum = lines.reduce((a, l) => a.add(l.credit), new Decimal(0));

    const entry: GeneralJournalEntry = {
      entryId: `GJ-${seq++}`,
      date: t.createdAtLabel,
      branch: t.branch,
      sourceRef: t.ref,
      sourceTxnId: t.id,
      eventType: t.type,
      lines,
      balanced: debitSum.equals(creditSum),
    };
    entries.push(entry);
    entryByTxnRef.set(t.ref, entry);
  }

  return entries.reverse();
}

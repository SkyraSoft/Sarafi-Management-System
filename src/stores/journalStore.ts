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
  lines: JournalLine[];
  balanced: boolean;
}

/**
 * Minimal neutral Chart of Accounts mapping for live store events:
 * - Cash Deposit / 3rd-Party Cash Deposit: Dr Operational Cash/Bank | Cr Customer Katha Liability
 * - Cash Withdrawal: Dr Customer Katha Liability | Cr Operational Cash/Bank
 * - Hawala Payout / Cash Pickup / IBAN Wire: Dr Hawala Clearing Liability | Cr Operational Cash/Bank
 * - Loan Disbursement: Dr Loans Receivable | Cr Operational Cash/Bank
 * - Loan Repayment: Dr Operational Cash/Bank | Cr Loans Receivable
 * - Branch Expense / Bank Fee: Dr Operating Expense / Bank Charges | Cr Operational Cash/Bank
 */
export function deriveGeneralJournalFromLedgers(
  transactionsByBranch: Record<BranchId, LedgerTransaction[]>,
): GeneralJournalEntry[] {
  const entries: GeneralJournalEntry[] = [];
  let seq = 1001;

  for (const branch of ["UAE", "Pakistan", "KSA"] as const) {
    const txns = transactionsByBranch[branch] ?? [];
    for (const t of txns) {
      const ccy = t.primaryAmount.currency;
      const amt = new Decimal(t.primaryAmount.amount).abs().toFixed(2);
      if (new Decimal(amt).lte(0)) continue;

      const typeStr = t.type as string;
      let lines: JournalLine[] | null = null;
      if (
        typeStr === "Cash Deposit" ||
        typeStr === "3rd-Party Cash Deposit"
      ) {
        lines = [
          { account: "Operational Cash / Bank", debit: amt, credit: "0.00", currency: ccy },
          { account: "Customer Katha Liability", debit: "0.00", credit: amt, currency: ccy },
        ];
      } else if (typeStr === "Cash Withdrawal") {
        lines = [
          { account: "Customer Katha Liability", debit: amt, credit: "0.00", currency: ccy },
          { account: "Operational Cash / Bank", debit: "0.00", credit: amt, currency: ccy },
        ];
      } else if (
        typeStr === "Hawala Payout" ||
        typeStr === "Hawala Cash Funding"
      ) {
        lines =
          typeStr === "Hawala Cash Funding"
            ? [
                { account: "Operational Cash / Bank", debit: amt, credit: "0.00", currency: ccy },
                { account: "Hawala Clearing Liability", debit: "0.00", credit: amt, currency: ccy },
              ]
            : [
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
            account: typeStr === "Bank Fee" ? "Bank & Transaction Charges" : "Branch Operating Expense",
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

      entries.push({
        entryId: `GJ-${seq++}`,
        date: t.createdAtLabel,
        branch: t.branch,
        sourceRef: t.ref,
        sourceTxnId: t.id,
        eventType: t.type,
        lines,
        balanced: debitSum.equals(creditSum),
      });
    }
  }

  return entries;
}

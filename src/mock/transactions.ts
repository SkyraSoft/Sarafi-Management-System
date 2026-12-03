import type { StatusPreset } from "@/components/sarafi";
import type { CurrencyCode } from "@/config/currencies";

export interface MockSampleTransaction {
  id: string;
  customer: string;
  type: string;
  currency: CurrencyCode;
  amount: string;
  status: StatusPreset;
}

export const MOCK_SAMPLE_TRANSACTIONS: MockSampleTransaction[] = [
  {
    id: "TX-9001",
    customer: "Al-Mansoor Trading LLC",
    type: "Cash Deposit",
    currency: "AED",
    amount: "45000.00",
    status: "Completed",
  },
  {
    id: "TX-9002",
    customer: "Tariq Mahmood",
    type: "Hawala Transfer",
    currency: "PKR",
    amount: "1250000.00",
    status: "Ready Now",
  },
  {
    id: "TX-9003",
    customer: "Riyadh Horizon Est.",
    type: "Currency Swap",
    currency: "SAR",
    amount: "18500.50",
    status: "Pending",
  },
  {
    id: "TX-9004",
    customer: "Bilal Ahmed",
    type: "Loan Repayment",
    currency: "AED",
    amount: "3200.00",
    status: "Overdue",
  },
  {
    id: "TX-9005",
    customer: "Sanaullah Khan",
    type: "Cash Withdrawal",
    currency: "PKR",
    amount: "400000.00",
    status: "Cancelled",
  },
];

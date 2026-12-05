export interface HqNavItem {
  code: string;
  label: string;
  to: string;
  built: boolean;
}

export const HQ_NAV_ITEMS: HqNavItem[] = [
  { code: "HQ-01", label: "Executive Dashboard", to: "/admin/dashboard", built: true },
  { code: "HQ-02", label: "Global Customer Directory", to: "/admin/customers", built: true },
  { code: "HQ-03", label: "Customer Profile & Quotas", to: "/admin/customers/C-UAE-101", built: true },
  { code: "HQ-04", label: "Master Transaction Register", to: "/admin/ledgers", built: false },
  { code: "HQ-05", label: "Katha-to-Katha Peer Desk", to: "/admin/ledgers/peer-transfer", built: false },
  { code: "HQ-06", label: "Customer Katha Statements", to: "/admin/ledgers/statements", built: false },
  { code: "HQ-07", label: "Hawala Instruction Register", to: "/admin/transfers", built: false },
  { code: "HQ-08", label: "Payout Queue, Commitments & Recalls", to: "/admin/transfers/queue", built: false },
  { code: "HQ-09", label: "Cash, Vaults, Banks & Settlements", to: "/admin/vaults", built: false },
  { code: "HQ-10", label: "Treasury, Inventory (WAC) & Exposure", to: "/admin/inventory", built: false },
  { code: "HQ-11", label: "Business Expenses & Bank Charges", to: "/admin/expenses", built: false },
  { code: "HQ-12", label: "Partner Offices & Faxes", to: "/admin/partners", built: false },
  { code: "HQ-13", label: "Exchange Rates & Guardrails", to: "/admin/rates", built: false },
  { code: "HQ-14", label: "Central General Accounting (GL)", to: "/admin/gl", built: false },
  { code: "HQ-15", label: "Financial Reports & Business P&L", to: "/admin/reports", built: false },
  { code: "HQ-16", label: "System Administration", to: "/admin/system", built: false },
];

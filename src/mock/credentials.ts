import { BRANCH_IDS } from "@/config/branches";
import { INITIAL_CUSTOMERS_BY_BRANCH } from "./customers";

/**
 * Illustrative seeded password for all Active (and Frozen/Defaulted) customers
 * in the MySarafi prototype. Never used in production.
 */
export const DEMO_CUSTOMER_PASSWORD = "Password123!";

export function buildInitialCredentials(): Record<string, string> {
  const creds: Record<string, string> = {};
  for (const branchId of BRANCH_IDS) {
    for (const c of INITIAL_CUSTOMERS_BY_BRANCH[branchId]) {
      if (!c.statuses.includes("Pending Activation")) {
        creds[c.email.toLowerCase()] = DEMO_CUSTOMER_PASSWORD;
      }
    }
  }
  return creds;
}

export interface SeededActivationToken {
  token: string;
  customerId: string;
  email: string;
  fullName: string;
  used: boolean;
}

export function buildInitialActivationTokens(): SeededActivationToken[] {
  const out: SeededActivationToken[] = [];
  for (const branchId of BRANCH_IDS) {
    for (const c of INITIAL_CUSTOMERS_BY_BRANCH[branchId]) {
      if (c.statuses.includes("Pending Activation")) {
        out.push({
          token: `act-seed-${c.id.toLowerCase()}`,
          customerId: c.id,
          email: c.email.toLowerCase(),
          fullName: c.fullName,
          used: false,
        });
      }
    }
  }
  return out;
}

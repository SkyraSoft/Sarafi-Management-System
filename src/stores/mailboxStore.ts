import { create } from "zustand";
import { BRAND_CONFIG } from "@/config/brand";
import { buildInitialActivationTokens } from "@/mock/credentials";

export type MailboxEmailType =
  | "Account Activation"
  | "Password Reset"
  | "Transaction notification"
  | "Loan notice"
  | "Commitment update"
  | "Security"
  | "Staff Invite"
  | "Staff PIN Reset";

export interface MailboxEmail {
  id: string;
  type: MailboxEmailType;
  to: string;
  subject: string;
  body: string;
  timeLabel: string;
  actionLink?: string;
  actionLabel?: string;
}

function nowTimeLabel(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function buildSeededMailbox(): MailboxEmail[] {
  return buildInitialActivationTokens().map((t, idx) => ({
    id: `mail-seed-${idx + 1}`,
    type: "Account Activation",
    to: t.email,
    subject: `Activate your ${BRAND_CONFIG.businessName} account (${BRAND_CONFIG.productName})`,
    body: `Hello ${t.fullName}, click the single-use activation link to set your ${BRAND_CONFIG.businessName} password.`,
    timeLabel: "Seeded",
    actionLink: `/my/activate?token=${t.token}`,
    actionLabel: "Activate Account",
  }));
}

interface MailboxState {
  emails: MailboxEmail[];
  enqueueEmail: (input: Omit<MailboxEmail, "id" | "timeLabel">) => MailboxEmail;
}

export const useMailboxStore = create<MailboxState>((set, get) => ({
  emails: buildSeededMailbox(),

  enqueueEmail: (input) => {
    const email: MailboxEmail = {
      ...input,
      id: `mail-${Date.now()}-${get().emails.length + 1}`,
      timeLabel: nowTimeLabel(),
    };
    set((state) => ({ emails: [email, ...state.emails] }));
    return email;
  },
}));

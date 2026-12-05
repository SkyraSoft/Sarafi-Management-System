import { create } from "zustand";
import { BRANCH_IDS } from "@/config/branches";
import type { MockCustomer } from "@/mock/customers";
import {
  buildInitialActivationTokens,
  buildInitialCredentials,
} from "@/mock/credentials";
import { useCustomersStore } from "./customersStore";
import { useMailboxStore } from "./mailboxStore";

export interface ActivationTokenRecord {
  token: string;
  customerId: string;
  email: string;
  used: boolean;
  invalidated?: boolean;
}

export interface ResetTokenRecord {
  token: string;
  email: string;
  used: boolean;
}

export function findCustomerGloballyByEmail(email: string): MockCustomer | null {
  const target = email.trim().toLowerCase();
  if (!target) return null;
  const byBranch = useCustomersStore.getState().customersByBranch;
  for (const branchId of BRANCH_IDS) {
    const found = byBranch[branchId].find(
      (c) => c.email.toLowerCase() === target,
    );
    if (found) return found;
  }
  return null;
}

export function findCustomerGloballyById(
  customerId: string | null,
): MockCustomer | null {
  if (!customerId) return null;
  const byBranch = useCustomersStore.getState().customersByBranch;
  for (const branchId of BRANCH_IDS) {
    const found = byBranch[branchId].find((c) => c.id === customerId);
    if (found) return found;
  }
  return null;
}

interface CustomerAuthState {
  credentialsByEmail: Record<string, string>;
  activationTokens: Record<string, ActivationTokenRecord>;
  resetTokens: Record<string, ResetTokenRecord>;
  currentCustomerId: string | null;
  lastActivityAt: number;
  sessionExpiredMessage: string | null;

  login: (
    email: string,
    password: string,
  ) =>
    | { ok: true; customer: MockCustomer }
    | { ok: false; error: string };
  logout: (expiredReason?: string) => void;
  touchActivity: () => void;
  clearSessionExpiredMessage: () => void;

  issueActivationToken: (
    customerId: string,
    email: string,
    fullName: string,
  ) => string;
  getActivationTokenStatus: (
    token: string,
  ) => "valid" | "used" | "invalid";
  activateWithToken: (
    token: string,
    password: string,
  ) =>
    | { ok: true; customer: MockCustomer }
    | { ok: false; error: string };

  requestPasswordReset: (email: string) => void;
  getResetTokenStatus: (token: string) => "valid" | "used" | "invalid";
  resetPasswordWithToken: (
    token: string,
    newPassword: string,
  ) => { ok: true } | { ok: false; error: string };
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => { ok: true } | { ok: false; error: string };
  logoutAllDevices: () => void;
}

function buildSeededTokenMap(): Record<string, ActivationTokenRecord> {
  const map: Record<string, ActivationTokenRecord> = {};
  for (const t of buildInitialActivationTokens()) {
    map[t.token] = {
      token: t.token,
      customerId: t.customerId,
      email: t.email,
      used: false,
    };
  }
  return map;
}

export const useCustomerAuthStore = create<CustomerAuthState>((set, get) => ({
  credentialsByEmail: buildInitialCredentials(),
  activationTokens: buildSeededTokenMap(),
  resetTokens: {},
  currentCustomerId: null,
  lastActivityAt: Date.now(),
  sessionExpiredMessage: null,

  login: (email, password) => {
    const customer = findCustomerGloballyByEmail(email);
    if (!customer) {
      return { ok: false, error: "Invalid email or password." };
    }
    if (customer.statuses.includes("Pending Activation")) {
      return {
        ok: false,
        error: "Activate your account using the link sent to your email",
      };
    }
    const stored = get().credentialsByEmail[customer.email.toLowerCase()];
    if (!stored || stored !== password) {
      return { ok: false, error: "Invalid email or password." };
    }
    set({
      currentCustomerId: customer.id,
      lastActivityAt: Date.now(),
      sessionExpiredMessage: null,
    });
    return { ok: true, customer };
  },

  logout: (expiredReason) =>
    set({
      currentCustomerId: null,
      sessionExpiredMessage: expiredReason ?? null,
    }),

  touchActivity: () => {
    if (get().currentCustomerId) {
      set({ lastActivityAt: Date.now() });
    }
  },

  clearSessionExpiredMessage: () => set({ sessionExpiredMessage: null }),

  issueActivationToken: (customerId, email, fullName) => {
    const emailLower = email.trim().toLowerCase();
    const token = `act-${customerId.toLowerCase()}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    set((state) => {
      const nextTokens: Record<string, ActivationTokenRecord> = {};
      for (const [k, v] of Object.entries(state.activationTokens)) {
        nextTokens[k] =
          v.customerId === customerId && !v.used
            ? { ...v, invalidated: true }
            : v;
      }
      nextTokens[token] = {
        token,
        customerId,
        email: emailLower,
        used: false,
      };
      return { activationTokens: nextTokens };
    });

    useMailboxStore.getState().enqueueEmail({
      type: "Account Activation",
      to: emailLower,
      subject: "Activate your MySarafi account",
      body: `Hello ${fullName}, click the single-use activation link to set your MySarafi password.`,
      actionLink: `/my/activate?token=${token}`,
      actionLabel: "Activate MySarafi Account",
    });

    return token;
  },

  getActivationTokenStatus: (token) => {
    const rec = get().activationTokens[token];
    if (!rec) return "invalid";
    if (rec.used) return "used";
    if (rec.invalidated) return "invalid";
    return "valid";
  },

  activateWithToken: (token, password) => {
    const rec = get().activationTokens[token];
    if (!rec) {
      return { ok: false, error: "Invalid activation link." };
    }
    if (rec.used) {
      return { ok: false, error: "This link has already been used" };
    }
    if (rec.invalidated) {
      return {
        ok: false,
        error:
          "This activation link was superseded by a newer link. Please use the latest email.",
      };
    }
    if (password.length < 8) {
      return {
        ok: false,
        error: "Password must be at least 8 characters.",
      };
    }

    useCustomersStore.getState().activateCustomer(rec.customerId);
    const customer = findCustomerGloballyById(rec.customerId);
    if (!customer) {
      return { ok: false, error: "Customer record not found." };
    }

    set((state) => ({
      credentialsByEmail: {
        ...state.credentialsByEmail,
        [rec.email]: password,
      },
      activationTokens: {
        ...state.activationTokens,
        [token]: { ...rec, used: true },
      },
      currentCustomerId: customer.id,
      lastActivityAt: Date.now(),
      sessionExpiredMessage: null,
    }));

    useMailboxStore.getState().enqueueEmail({
      type: "Security",
      to: rec.email,
      subject: "MySarafi account activated",
      body: `Your MySarafi self-service account (${customer.fullName}) is now Active.`,
    });

    return { ok: true, customer };
  },

  requestPasswordReset: (email) => {
    const customer = findCustomerGloballyByEmail(email);
    if (!customer || customer.statuses.includes("Pending Activation")) {
      return;
    }
    const emailLower = customer.email.toLowerCase();
    const token = `rst-${customer.id.toLowerCase()}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    set((state) => ({
      resetTokens: {
        ...state.resetTokens,
        [token]: { token, email: emailLower, used: false },
      },
    }));
    useMailboxStore.getState().enqueueEmail({
      type: "Password Reset",
      to: emailLower,
      subject: "Reset your MySarafi password",
      body: `Use this single-use link to set a new password for ${customer.fullName}.`,
      actionLink: `/my/reset?token=${token}`,
      actionLabel: "Reset Password",
    });
  },

  getResetTokenStatus: (token) => {
    const rec = get().resetTokens[token];
    if (!rec) return "invalid";
    if (rec.used) return "used";
    return "valid";
  },

  resetPasswordWithToken: (token, newPassword) => {
    const rec = get().resetTokens[token];
    if (!rec) {
      return { ok: false, error: "Invalid password reset link." };
    }
    if (rec.used) {
      return { ok: false, error: "This link has already been used" };
    }
    if (newPassword.length < 8) {
      return {
        ok: false,
        error: "Password must be at least 8 characters.",
      };
    }

    set((state) => ({
      credentialsByEmail: {
        ...state.credentialsByEmail,
        [rec.email]: newPassword,
      },
      resetTokens: {
        ...state.resetTokens,
        [token]: { ...rec, used: true },
      },
    }));

    useMailboxStore.getState().enqueueEmail({
      type: "Security",
      to: rec.email,
      subject: "Your MySarafi password was reset",
      body: "Your MySarafi password has been updated. If you did not request this change, contact your branch immediately.",
    });

    return { ok: true };
  },

  changePassword: (currentPassword, newPassword) => {
    const customer = findCustomerGloballyById(get().currentCustomerId);
    if (!customer) {
      return { ok: false, error: "You must be signed in." };
    }
    const emailLower = customer.email.toLowerCase();
    const stored = get().credentialsByEmail[emailLower];
    if (!stored || stored !== currentPassword) {
      return { ok: false, error: "Current password is incorrect." };
    }
    if (newPassword.length < 8) {
      return {
        ok: false,
        error: "New password must be at least 8 characters.",
      };
    }
    set((state) => ({
      credentialsByEmail: {
        ...state.credentialsByEmail,
        [emailLower]: newPassword,
      },
    }));
    useMailboxStore.getState().enqueueEmail({
      type: "Security",
      to: emailLower,
      subject: "MySarafi password changed",
      body: "Your MySarafi password was changed from your Profile settings.",
    });
    return { ok: true };
  },

  logoutAllDevices: () => {
    const customer = findCustomerGloballyById(get().currentCustomerId);
    if (customer) {
      useMailboxStore.getState().enqueueEmail({
        type: "Security",
        to: customer.email.toLowerCase(),
        subject: "Signed out of all devices",
        body: "All active MySarafi sessions were terminated.",
      });
    }
    set({
      currentCustomerId: null,
      sessionExpiredMessage: "All sessions were signed out.",
    });
  },
}));

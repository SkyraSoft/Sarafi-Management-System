import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { useMailboxStore } from "./mailboxStore";

export type SecurityEventType =
  | "Login"
  | "Failed PIN"
  | "Password Reset"
  | "Activation Email"
  | "Freeze / Unfreeze"
  | "HQ Approval"
  | "Staff Invite"
  | "Staff PIN Set";

export interface SecurityLogEntry {
  id: string;
  timestamp: string;
  eventType: SecurityEventType;
  actor: string;
  branchOrScope: string;
  detail: string;
}

export interface StaffMemberRecord {
  id: string;
  name: string;
  branch: BranchId;
  role: "Branch Manager" | "Counter Teller" | "HQ Finance";
  email: string;
  pinLockState: "Locked until attributed employee enters PIN" | "Active";
  customPin?: string;
  inviteSentAt?: string;
}

export interface Day1OpeningBalanceRow {
  branch: BranchId;
  currency: CurrencyCode;
  location: string;
  amount: string;
}

interface SecurityLogState {
  events: SecurityLogEntry[];
  staffMembers: StaffMemberRecord[];
  day1SetupCompleted: boolean;
  day1CompletedBy?: string;
  day1CompletedAt?: string;
  day1Balances: Day1OpeningBalanceRow[];

  recordEvent: (input: Omit<SecurityLogEntry, "id" | "timestamp">) => void;
  sendStaffInvite: (staffId: string, actor: string) => void;
  setStaffPin: (staffId: string, pin: string) => { ok: boolean; error?: string };
  requestStaffPinReset: (email: string) => { ok: boolean; error?: string };
  completeDay1Setup: (rows: Day1OpeningBalanceRow[], actor: string) => void;
}

function tsNow(): string {
  return new Date().toISOString().slice(0, 16).replace("T", " ");
}

export const useSecurityLogStore = create<SecurityLogState>((set, get) => ({
  events: [
    {
      id: "sec-1",
      timestamp: "2026-12-04 08:15",
      eventType: "Login",
      actor: "Main Admin (HQ)",
      branchOrScope: "HQ",
      detail: "HQ session initialized.",
    },
    {
      id: "sec-2",
      timestamp: "2026-12-04 09:05",
      eventType: "Activation Email",
      actor: "Branch Manager (UAE)",
      branchOrScope: "UAE",
      detail: "Sent MySarafi activation email to newly registered customer.",
    },
  ],
  staffMembers: [
    {
      id: "stf-uae-1",
      name: "Tariq Al-Mansoor",
      branch: "UAE",
      role: "Branch Manager",
      email: "tariq.mgr@sarafi-example.invalid",
      pinLockState: "Active",
    },
    {
      id: "stf-uae-2",
      name: "Nadia Qureshi",
      branch: "UAE",
      role: "Counter Teller",
      email: "nadia.teller@sarafi-example.invalid",
      pinLockState: "Locked until attributed employee enters PIN",
    },
    {
      id: "stf-pak-1",
      name: "Hamza Siddiqui",
      branch: "Pakistan",
      role: "Branch Manager",
      email: "hamza.mgr@sarafi-example.invalid",
      pinLockState: "Active",
    },
    {
      id: "stf-ksa-1",
      name: "Faisal Al-Harbi",
      branch: "KSA",
      role: "Branch Manager",
      email: "faisal.mgr@sarafi-example.invalid",
      pinLockState: "Locked until attributed employee enters PIN",
    },
  ],
  day1SetupCompleted: false,
  day1Balances: [
    { branch: "UAE", currency: "AED", location: "Main Safe / Vault", amount: "450000.00" },
    { branch: "Pakistan", currency: "PKR", location: "Main Safe / Vault", amount: "12000000.00" },
    { branch: "KSA", currency: "SAR", location: "Main Safe / Vault", amount: "320000.00" },
  ],

  recordEvent: (input) =>
    set((state) => ({
      events: [
        {
          ...input,
          id: `sec-${Date.now()}-${state.events.length}`,
          timestamp: tsNow(),
        },
        ...state.events,
      ],
    })),

  sendStaffInvite: (staffId, actor) => {
    const member = get().staffMembers.find((s) => s.id === staffId);
    if (!member) return;
    const ts = tsNow();
    set((state) => ({
      staffMembers: state.staffMembers.map((s) =>
        s.id === staffId ? { ...s, inviteSentAt: ts } : s,
      ),
    }));
    useMailboxStore.getState().enqueueEmail({
      type: "Staff Invite",
      to: member.email,
      subject: `Set your private Sarafi Staff PIN (${member.branch})`,
      body: `Hello ${member.name}, click the link below to set your private 4-6 digit Staff PIN.`,
      actionLink: `/staff/set-pin?staff=${member.id}`,
      actionLabel: "Set Private PIN",
    });
    get().recordEvent({
      eventType: "Staff Invite",
      actor,
      branchOrScope: member.branch,
      detail: `Sent PIN invite to ${member.name} (${member.email}).`,
    });
  },

  setStaffPin: (staffId, pin) => {
    if (!/^\d{4,6}$/.test(pin)) {
      return { ok: false, error: "PIN must be 4 to 6 numeric digits." };
    }
    const member = get().staffMembers.find((s) => s.id === staffId);
    if (!member) return { ok: false, error: "Staff record not found." };
    set((state) => ({
      staffMembers: state.staffMembers.map((s) =>
        s.id === staffId
          ? { ...s, customPin: pin, pinLockState: "Active" }
          : s,
      ),
    }));
    get().recordEvent({
      eventType: "Staff PIN Set",
      actor: member.name,
      branchOrScope: member.branch,
      detail: `${member.name} set private 4-6 digit PIN and unlocked profile.`,
    });
    return { ok: true };
  },

  requestStaffPinReset: (email) => {
    const member = get().staffMembers.find(
      (s) => s.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!member) {
      return { ok: false, error: "No staff record found for that email." };
    }
    useMailboxStore.getState().enqueueEmail({
      type: "Staff PIN Reset",
      to: member.email,
      subject: "Reset your Sarafi Staff PIN",
      body: `Hello ${member.name}, use the link below to reset your private 4-6 digit Staff PIN.`,
      actionLink: `/staff/set-pin?staff=${member.id}`,
      actionLabel: "Reset Staff PIN",
    });
    get().recordEvent({
      eventType: "Password Reset",
      actor: member.name,
      branchOrScope: member.branch,
      detail: `Queued staff PIN reset email for ${member.email}.`,
    });
    return { ok: true };
  },

  completeDay1Setup: (rows, actor) => {
    set({
      day1SetupCompleted: true,
      day1CompletedBy: actor,
      day1CompletedAt: tsNow(),
      day1Balances: rows,
    });
    get().recordEvent({
      eventType: "HQ Approval",
      actor,
      branchOrScope: "HQ",
      detail: `Day-1 Opening Setup confirmed and locked (${rows.length} locations).`,
    });
  },
}));

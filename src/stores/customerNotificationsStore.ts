import { create } from "zustand";
import { findCustomerGloballyById } from "./customerAuthStore";
import { useMailboxStore, type MailboxEmailType } from "./mailboxStore";

export interface CustomerNotification {
  id: string;
  customerId: string;
  title: string;
  detail: string;
  recordId: string;
  timeLabel: string;
  unread: boolean;
}

export interface NotifyCustomerEventInput {
  customerId?: string;
  mailboxType: MailboxEmailType;
  title: string;
  detail: string;
  recordId: string;
}

function nowStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface CustomerNotificationsState {
  notificationsByCustomer: Record<string, CustomerNotification[]>;
  notifyCustomerEvent: (input: NotifyCustomerEventInput) => void;
  markRead: (customerId: string, notificationId: string) => void;
  markAllRead: (customerId: string) => void;
}

export const useCustomerNotificationsStore = create<CustomerNotificationsState>(
  (set, get) => ({
    notificationsByCustomer: {
      "C-UAE-101": [
        {
          id: "cn-seed-1",
          customerId: "C-UAE-101",
          title: "Loan Due Today: LN-REC-4201",
          detail: "Remaining principal AED 600.00 is due today (no late fees).",
          recordId: "LN-REC-4201",
          timeLabel: "Today 09:00",
          unread: true,
        },
        {
          id: "cn-seed-2",
          customerId: "C-UAE-101",
          title: "Hawala Ready for Pickup: HWL-201",
          detail: "Remittance to Usman Tariq (PKR 770,000.00) is Ready Now.",
          recordId: "HWL-201",
          timeLabel: "Yesterday",
          unread: true,
        },
      ],
    },

    notifyCustomerEvent: (input) => {
      if (!input.customerId) return;
      const customer = findCustomerGloballyById(input.customerId);
      if (!customer) return;

      // 1. Always queue an email entry in the dev mailbox (even if Pending Activation)
      useMailboxStore.getState().enqueueEmail({
        type: input.mailboxType,
        to: customer.email,
        subject: input.title,
        body: `${input.detail} (Ref: ${input.recordId})`,
      });

      // 2. In-app notification visible only after activation
      if (customer.statuses.includes("Pending Activation")) {
        return;
      }

      const item: CustomerNotification = {
        id: `cn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        customerId: customer.id,
        title: input.title,
        detail: input.detail,
        recordId: input.recordId,
        timeLabel: nowStamp(),
        unread: true,
      };
      const existing = get().notificationsByCustomer[customer.id] ?? [];
      set((state) => ({
        notificationsByCustomer: {
          ...state.notificationsByCustomer,
          [customer.id]: [item, ...existing],
        },
      }));
    },

    markRead: (customerId, notificationId) =>
      set((state) => ({
        notificationsByCustomer: {
          ...state.notificationsByCustomer,
          [customerId]: (state.notificationsByCustomer[customerId] ?? []).map(
            (n) => (n.id === notificationId ? { ...n, unread: false } : n),
          ),
        },
      })),

    markAllRead: (customerId) =>
      set((state) => ({
        notificationsByCustomer: {
          ...state.notificationsByCustomer,
          [customerId]: (state.notificationsByCustomer[customerId] ?? []).map(
            (n) => ({ ...n, unread: false }),
          ),
        },
      })),
  }),
);

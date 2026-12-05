import { create } from "zustand";

export type CounterModalType =
  | "deposit"
  | "withdrawal"
  | "swap"
  | "k2k"
  | "hawala"
  | "expense"
  | null;

interface ModalState {
  activeCounterModal: CounterModalType;
  openCounterModal: (modal: Exclude<CounterModalType, null>) => void;
  closeCounterModal: () => void;
}

export const useModalStore = create<ModalState>((set) => ({
  activeCounterModal: null,
  openCounterModal: (activeCounterModal) => set({ activeCounterModal }),
  closeCounterModal: () => set({ activeCounterModal: null }),
}));

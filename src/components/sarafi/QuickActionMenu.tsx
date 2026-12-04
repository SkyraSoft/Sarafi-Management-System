import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Plus,
  Receipt,
  Repeat,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useModalStore, type CounterModalType } from "@/stores/modalStore";
import { useRoleStore } from "@/stores/roleStore";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const COUNTER_QUICK_ACTIONS: Array<{
  label: string;
  modal: Exclude<CounterModalType, null>;
  icon: typeof ArrowDownToLine;
}> = [
  {
    label: "New Cash Deposit / 3rd-Party Deposit",
    modal: "deposit",
    icon: ArrowDownToLine,
  },
  { label: "New Cash Withdrawal", modal: "withdrawal", icon: ArrowUpFromLine },
  { label: "New Hawala Transfer", modal: "hawala", icon: ArrowLeftRight },
  { label: "Instant Walk-In Counter Swap", modal: "swap", icon: Repeat },
  { label: "Katha-to-Katha Peer Transfer", modal: "k2k", icon: Users },
];

const PLACEHOLDER_QUICK_ACTIONS = [
  { label: "Record Branch Expense / Bank Fee", icon: Receipt },
] as const;

export function QuickActionMenu() {
  const role = useRoleStore((s) => s.role);
  const setAddCustomerModalOpen = useRoleStore(
    (s) => s.setAddCustomerModalOpen,
  );
  const openCounterModal = useModalStore((s) => s.openCounterModal);

  const handleAddCustomer = () => {
    if (role !== "Branch Manager") {
      toast.error("Customer accounts are created by the Branch Manager");
      return;
    }
    setAddCustomerModalOpen(true);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="gap-1.5 font-medium">
          <Plus className="h-4 w-4" />
          Quick Action
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
          Branch Quick Actions
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2.5 cursor-pointer"
          onSelect={handleAddCustomer}
        >
          <UserPlus className="h-4 w-4 text-muted-foreground" />
          <span>Add New Customer</span>
        </DropdownMenuItem>
        {COUNTER_QUICK_ACTIONS.map(({ label, modal, icon: Icon }) => (
          <DropdownMenuItem
            key={label}
            className="gap-2.5 cursor-pointer"
            onSelect={() => openCounterModal(modal)}
          >
            <Icon className="h-4 w-4 text-muted-foreground" />
            <span>{label}</span>
          </DropdownMenuItem>
        ))}
        {PLACEHOLDER_QUICK_ACTIONS.map(({ label, icon: Icon }) => (
          <DropdownMenuItem
            key={label}
            className="gap-2.5 cursor-pointer"
            onSelect={() =>
              toast.info("Coming in the next phase", {
                description: label,
              })
            }
          >
            <Icon className="h-4 w-4 text-muted-foreground" />
            <span>{label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

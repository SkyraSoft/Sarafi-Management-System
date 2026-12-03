import { Plus, UserPlus, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Repeat, Users, Receipt } from "lucide-react";
import { toast } from "sonner";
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

const OTHER_QUICK_ACTIONS = [
  { label: "New Cash Deposit / 3rd-Party Deposit", icon: ArrowDownToLine },
  { label: "New Cash Withdrawal", icon: ArrowUpFromLine },
  { label: "New Hawala Transfer", icon: ArrowLeftRight },
  { label: "Instant Walk-In Counter Swap", icon: Repeat },
  { label: "Katha-to-Katha Peer Transfer", icon: Users },
  { label: "Record Branch Expense / Bank Fee", icon: Receipt },
] as const;

export function QuickActionMenu() {
  const role = useRoleStore((s) => s.role);
  const setAddCustomerModalOpen = useRoleStore(
    (s) => s.setAddCustomerModalOpen,
  );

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
        {OTHER_QUICK_ACTIONS.map(({ label, icon: Icon }) => (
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

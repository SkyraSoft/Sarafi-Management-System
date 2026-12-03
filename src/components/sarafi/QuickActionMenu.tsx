import { Plus, UserPlus, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Repeat, Users, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const QUICK_ACTIONS = [
  { label: "Add New Customer", icon: UserPlus },
  { label: "New Cash Deposit / 3rd-Party Deposit", icon: ArrowDownToLine },
  { label: "New Cash Withdrawal", icon: ArrowUpFromLine },
  { label: "New Hawala Transfer", icon: ArrowLeftRight },
  { label: "Instant Walk-In Counter Swap", icon: Repeat },
  { label: "Katha-to-Katha Peer Transfer", icon: Users },
  { label: "Record Branch Expense / Bank Fee", icon: Receipt },
] as const;

export function QuickActionMenu() {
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
        {QUICK_ACTIONS.map(({ label, icon: Icon }) => (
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

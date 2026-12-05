import { ArrowLeftRight } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function PortalSwitcher() {
  const navigate = useNavigate();
  const location = useLocation();

  const currentPortal = location.pathname.startsWith("/admin")
    ? "HQ"
    : location.pathname.startsWith("/my")
      ? "Customer"
      : "Branch";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          aria-label="Prototype switch portal"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="hidden sm:inline">Portal:</span>
          <span className="font-medium">{currentPortal}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Prototype: switch portal
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/branch/dashboard")}>
          Branch Portal (/branch)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/admin/dashboard")}>
          Main HQ Portal (/admin)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/my/login")}>
          Customer Portal (/my)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

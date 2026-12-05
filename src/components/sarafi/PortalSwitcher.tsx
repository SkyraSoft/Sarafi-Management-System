import { useState } from "react";
import { ArrowLeftRight, RotateCcw } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/components/sarafi/ConfirmDialog";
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
  const location = useLocation();
  const navigate = useNavigate();
  const [resetOpen, setResetOpen] = useState(false);

  const currentPortal = location.pathname.startsWith("/admin")
    ? "HQ"
    : location.pathname.startsWith("/my")
      ? "MySarafi"
      : "Branch";

  const portalHomePath = location.pathname.startsWith("/admin")
    ? "admin/dashboard"
    : location.pathname.startsWith("/my")
      ? "my/dashboard"
      : "branch/dashboard";

  const handleResetDemo = () => {
    const base = import.meta.env.BASE_URL || "/";
    const normalizedBase = base.endsWith("/") ? base : `${base}/`;
    window.location.assign(`${normalizedBase}${portalHomePath}`);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            aria-label={`Prototype switch Portal: ${currentPortal}`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Portal:</span>
            <span className="font-medium">{currentPortal}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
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
          <DropdownMenuItem onSelect={() => navigate("/my/dashboard")}>
            Customer Portal (/my)
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => setResetOpen(true)}
            className="text-red-700 focus:text-red-700"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Reset demo data
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="This reloads the current portal home and resets all in-memory stores back to their initial seed state."
        confirmLabel="Reset Demo Data"
        onConfirm={handleResetDemo}
      />
    </>
  );
}

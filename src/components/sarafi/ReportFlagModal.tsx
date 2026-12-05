import { useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import type { BranchId } from "@/config/branches";
import { useFlagsStore } from "@/stores/flagsStore";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface ReportFlagModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  customerName: string;
  branchId: BranchId;
  recordRef: string;
}

export function ReportFlagModal({
  open,
  onOpenChange,
  customerId,
  customerName,
  branchId,
  recordRef,
}: ReportFlagModalProps) {
  const submitFlag = useFlagsStore((s) => s.submitFlag);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please describe the issue before submitting.");
      return;
    }
    submitFlag({
      customerId,
      customerName,
      branchId,
      recordRef,
      reason,
    });
    toast.success("Issue flagged for branch review", {
      description: `Alert sent for ${recordRef}. Balances remain unchanged pending review.`,
    });
    setReason("");
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setReason("");
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-amber-600" />
            Report / Flag Issue
          </DialogTitle>
          <DialogDescription>
            Flag reference <span className="font-mono font-semibold">{recordRef}</span>{" "}
            for branch manager review. This sends an alert without altering any
            account balance.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="flag-reason">Issue Description *</Label>
            <Textarea
              id="flag-reason"
              rows={3}
              placeholder="Describe what looks incorrect or unrecognized..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Submit Flag</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

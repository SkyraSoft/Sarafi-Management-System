import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSecurityLogStore } from "@/stores/securityLogStore";

export function StaffSetPinPage() {
  const [searchParams] = useSearchParams();
  const staffIdParam = searchParams.get("staff");
  const staffMembers = useSecurityLogStore((s) => s.staffMembers);
  const setStaffPin = useSecurityLogStore((s) => s.setStaffPin);
  const requestStaffPinReset = useSecurityLogStore(
    (s) => s.requestStaffPinReset,
  );

  const member =
    staffMembers.find((s) => s.id === staffIdParam) ?? staffMembers[0];

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [resetEmail, setResetEmail] = useState(member?.email ?? "");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{4,6}$/.test(pin)) {
      setError("PIN must be 4 to 6 numeric digits.");
      return;
    }
    if (pin !== confirmPin) {
      setError("PIN entries do not match.");
      return;
    }
    const res = setStaffPin(member.id, pin);
    if (!res.ok) {
      setError(res.error ?? "Unable to set PIN.");
      return;
    }
    setSaved(true);
    toast.success("Private Staff PIN saved");
  };

  const handleForgotPin = () => {
    const res = requestStaffPinReset(resetEmail);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to queue reset email");
      return;
    }
    toast.success("PIN reset email queued in Dev Mailbox");
  };

  return (
    <div
      className="min-h-screen bg-slate-50 flex items-center justify-center p-4"
      data-testid="staff-set-pin-page"
    >
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4 text-primary" />
            Set Private Staff PIN
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="rounded border border-border bg-muted/30 p-3">
            <p className="font-semibold">{member.name}</p>
            <p className="text-muted-foreground">
              {member.branch} · {member.role} · {member.email}
            </p>
          </div>

          {saved ? (
            <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 space-y-2">
              <p className="font-semibold">PIN Active</p>
              <p>Your private 4–6 digit PIN is now active.</p>
              <Link to="/admin/system" className="underline font-medium">
                Return to HQ-16 System Administration
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="staff-pin-input">New Private PIN (4–6 digits)</Label>
                <Input
                  id="staff-pin-input"
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="4-6 digits"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="staff-pin-confirm">Confirm PIN</Label>
                <Input
                  id="staff-pin-confirm"
                  type="password"
                  inputMode="numeric"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Re-enter PIN"
                />
              </div>
              {error ? (
                <p role="alert" className="text-red-700 font-medium">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="w-full">
                Save Private PIN
              </Button>
            </form>
          )}

          <div className="border-t pt-3 space-y-2">
            <p className="font-medium text-muted-foreground">
              Forgot Staff PIN?
            </p>
            <div className="flex gap-2">
              <Input
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Staff email"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleForgotPin}
              >
                Forgot PIN
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

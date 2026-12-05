import { useState, type FormEvent } from "react"
import { KeyRound, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useHqRoleStore } from "@/stores/hqRoleStore"
import { useSecurityLogStore } from "@/stores/securityLogStore"
import { StatusPill } from "./StatusPill"

export type PinVariant = "Staff PIN" | "Manager PIN" | "HQ PIN" | "HQ Finance PIN"

export interface PinPromptProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant: PinVariant
  title?: string
  reason: string
  onVerified: () => void
}

const PROTOTYPE_DEMO_PIN = "1234"
const MAX_ATTEMPTS = 3

export function PinPrompt({
  open,
  onOpenChange,
  variant,
  title,
  reason,
  onVerified,
}: PinPromptProps) {
  const [pinInput, setPinInput] = useState("")
  const [attempts, setAttempts] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPinInput("")
      setError(null)
      setAttempts(0)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{4,6}$/.test(pinInput)) {
      setError("Enter a 4 to 6 digit numeric PIN.")
      return
    }

    if (pinInput === PROTOTYPE_DEMO_PIN) {
      if (
        variant === "HQ Finance PIN" &&
        useHqRoleStore.getState().role !== "HQ Finance"
      ) {
        setPinInput("")
        setError(
          "HQ Finance role is required for HQ Finance PIN actions. Switch HQ role to HQ Finance in the header.",
        )
        return
      }
      setPinInput("")
      setError(null)
      setAttempts(0)
      onOpenChange(false)
      onVerified()
      return
    }

    const nextAttempts = attempts + 1
    useSecurityLogStore.getState().recordEvent({
      eventType: "Failed PIN",
      actor: variant,
      branchOrScope: "Portal",
      detail: `Failed ${variant} attempt #${nextAttempts} for: ${reason}`,
    })
    setAttempts(nextAttempts)
    setPinInput("")
    setError(
      nextAttempts >= MAX_ATTEMPTS
        ? `Invalid ${variant}. (${nextAttempts} failed attempts — prototype still accepts ${PROTOTYPE_DEMO_PIN})`
        : `Invalid ${variant}. Attempt ${nextAttempts} of ${MAX_ATTEMPTS}.`,
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4 text-teal-700" aria-hidden="true" />
                {title ?? `${variant} Authorization`}
              </DialogTitle>
              <StatusPill label={variant} variant="info" icon={ShieldCheck} />
            </div>
            <DialogDescription className="pt-1 text-xs text-slate-600">
              {reason}
            </DialogDescription>
          </DialogHeader>

          <div className="my-4 space-y-3">
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Prototype: PIN is <span className="font-semibold tabular-nums">1234</span>. PINs are
              never stored.
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sarafi-pin-input" className="text-xs font-medium text-slate-800">
                Enter {variant} (4–6 digits)
              </Label>
              <Input
                id="sarafi-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                className="font-mono tracking-widest tabular-nums"
              />
              {attempts > 0 ? (
                <p className="text-xs text-slate-500 tabular-nums">
                  Failed attempts: {attempts} / {MAX_ATTEMPTS}
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {error}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => handleClose(false)}>
              Cancel
            </Button>
            <Button type="submit">Authorize</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

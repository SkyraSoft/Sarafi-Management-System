import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface StepItem {
  id: string
  title: string
  description?: string
}

export interface StepperProps {
  steps: StepItem[]
  currentStep: number
  className?: string
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  return (
    <ol aria-label="Progress steps" className={cn("flex flex-col gap-3 sm:flex-row sm:items-center", className)}>
      {steps.map((step, index) => {
        const isCompleted = index < currentStep
        const isActive = index === currentStep

        return (
          <li
            key={step.id}
            aria-current={isActive ? "step" : undefined}
            className="flex flex-1 items-center gap-2.5"
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                isCompleted && "border-teal-700 bg-teal-700 text-white",
                isActive && "border-teal-700 bg-teal-50 text-teal-800",
                !isCompleted && !isActive && "border-slate-300 bg-white text-slate-500",
              )}
            >
              {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-xs font-semibold truncate",
                  isActive ? "text-teal-900" : isCompleted ? "text-slate-900" : "text-slate-500",
                )}
              >
                {step.title}
              </p>
              {step.description ? (
                <p className="text-[11px] text-slate-500 truncate">{step.description}</p>
              ) : null}
            </div>
            {index < steps.length - 1 ? (
              <div className="hidden h-px flex-1 bg-slate-200 sm:block" aria-hidden="true" />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

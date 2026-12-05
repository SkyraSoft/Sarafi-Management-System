import { useState } from "react"
import { Calendar as CalendarIcon } from "lucide-react"
import type { DateRange } from "react-day-picker"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatShortDate } from "@/lib/format"
import { cn } from "@/lib/utils"

export const TIMEFRAME_OPTIONS = [
  "All Records",
  "Today",
  "Yesterday",
  "This Week",
  "This Month",
  "This Quarter",
  "This Year",
  "Custom Date",
  "Custom Duration",
] as const

export type TimeframeOption = (typeof TIMEFRAME_OPTIONS)[number]

export interface TimeframeValue {
  preset: TimeframeOption
  customDate?: Date
  customRange?: DateRange
}

export interface TimeframeFilterProps {
  value: TimeframeValue
  onChange: (value: TimeframeValue) => void
  className?: string
}

export function TimeframeFilter({ value, onChange, className }: TimeframeFilterProps) {
  const [calendarOpen, setCalendarOpen] = useState(false)

  const handlePresetChange = (nextPreset: TimeframeOption) => {
    if (nextPreset === "Custom Date" || nextPreset === "Custom Duration") {
      onChange({ ...value, preset: nextPreset })
      setCalendarOpen(true)
      return
    }
    onChange({ preset: nextPreset })
  }

  const isCustom = value.preset === "Custom Date" || value.preset === "Custom Duration"

  const customLabel =
    value.preset === "Custom Date" && value.customDate
      ? formatShortDate(value.customDate)
      : value.preset === "Custom Duration" && value.customRange?.from
        ? value.customRange.to
          ? `${formatShortDate(value.customRange.from)} – ${formatShortDate(value.customRange.to)}`
          : formatShortDate(value.customRange.from)
        : "Pick date"

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <Select value={value.preset} onValueChange={(v) => handlePresetChange(v as TimeframeOption)}>
        <SelectTrigger
          className="h-8 w-[158px] bg-white text-xs"
          aria-label={`Timeframe: ${value.preset}`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TIMEFRAME_OPTIONS.map((option) => (
            <SelectItem key={option} value={option} className="text-xs">
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {isCustom ? (
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs">
              <CalendarIcon className="mr-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {customLabel}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            {value.preset === "Custom Date" ? (
              <Calendar
                mode="single"
                selected={value.customDate}
                onSelect={(date) => {
                  onChange({ ...value, customDate: date })
                  if (date) setCalendarOpen(false)
                }}
              />
            ) : (
              <Calendar
                mode="range"
                selected={value.customRange}
                onSelect={(range) => onChange({ ...value, customRange: range })}
                numberOfMonths={2}
              />
            )}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  )
}

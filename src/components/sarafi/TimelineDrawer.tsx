import { Clock, User } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StatusPill, type StatusPreset, type StatusVariant } from "./StatusPill";

export interface TimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  title: string;
  detail?: string;
  status?: StatusPreset;
  statusVariant?: StatusVariant;
}

export interface TimelineDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  events: TimelineEvent[];
}

export function TimelineDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  events,
}: TimelineDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b border-border">
          <SheetTitle>{title}</SheetTitle>
          {subtitle ? <SheetDescription>{subtitle}</SheetDescription> : null}
        </SheetHeader>
        <ScrollArea className="flex-1 px-6 py-5">
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No timeline events recorded.
            </p>
          ) : (
            <ol className="relative border-l border-border ml-2 space-y-6">
              {events.map((event) => (
                <li key={event.id} className="ml-5">
                  <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-background bg-primary" />
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground leading-snug">
                      {event.title}
                    </p>
                    {event.status ? (
                      <StatusPill
                        preset={event.status}
                        variant={event.statusVariant}
                      />
                    ) : null}
                  </div>
                  {event.detail ? (
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {event.detail}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {event.timestamp}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {event.actor}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

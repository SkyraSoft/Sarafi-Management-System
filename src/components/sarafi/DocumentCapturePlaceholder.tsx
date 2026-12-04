import { Camera, QrCode, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DocumentCapturePlaceholderProps {
  label?: string;
  hint?: string;
  className?: string;
  onCaptured?: (method: string) => void;
}

export function DocumentCapturePlaceholder({
  label = "ID / Document Capture",
  hint = "Prototype placeholder — no real camera, upload, or storage active.",
  className,
  onCaptured,
}: DocumentCapturePlaceholderProps) {
  const triggerMock = (method: string) => {
    onCaptured?.(method);
    toast.info(`Mock capture only — ${method}`, {
      description: "Document capture is simulated in this prototype.",
    });
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-dashed border-border bg-muted/30 p-4",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => triggerMock("Webcam")}
          >
            <Camera className="h-3.5 w-3.5" />
            Webcam
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => triggerMock("File Upload")}
          >
            <Upload className="h-3.5 w-3.5" />
            File Upload
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => triggerMock("Phone QR Link")}
          >
            <QrCode className="h-3.5 w-3.5" />
            Phone QR Link
          </Button>
        </div>
      </div>
    </div>
  );
}

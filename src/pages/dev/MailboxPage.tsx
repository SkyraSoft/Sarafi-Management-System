import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, Mail } from "lucide-react";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { useMailboxStore } from "@/stores/mailboxStore";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/sarafi";

export function MailboxPage() {
  const emails = useMailboxStore((s) => s.emails);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1 text-center text-xs font-medium text-amber-900">
        Prototype only — shows emails that would be sent
      </div>

      <header className="no-print border-b border-border bg-card px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-8 w-8 text-primary" />
          <div>
            <p className="text-sm font-semibold">{BRAND_CONFIG.productName}</p>
            <p className="text-xs text-muted-foreground">
              Dev Mailbox ({emails.length} queued emails, newest first)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/dev/design-system">
              <ArrowLeft className="h-4 w-4" />
              Design System
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/my/login">MySarafi Login</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6 space-y-3">
        {emails.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No queued emails yet.
          </div>
        ) : (
          emails.map((email) => (
            <div
              key={email.id}
              className="rounded-lg border border-border bg-card p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <StatusPill label={email.type} variant="info" />
                  <span className="text-xs font-mono text-muted-foreground">
                    To: {email.to}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {email.timeLabel}
                </span>
              </div>

              <p className="text-sm font-semibold text-foreground">
                {email.subject}
              </p>
              <p className="text-xs text-muted-foreground">{email.body}</p>

              {email.actionLink ? (
                <div className="pt-1">
                  <Button asChild size="sm" variant="outline" className="gap-1.5 h-7 text-xs">
                    <Link to={email.actionLink}>
                      <ExternalLink className="h-3 w-3" />
                      {email.actionLabel ?? email.actionLink}
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </main>
    </div>
  );
}

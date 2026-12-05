import { BookOpen, Building2, Mail, ShieldCheck, User } from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { DEMO_CUSTOMER_PASSWORD, buildInitialCredentials } from "@/mock/credentials";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function LandingPage() {
  const demoEmails = Object.keys(buildInitialCredentials()).slice(0, 2);

  return (
    <div
      className="min-h-screen bg-slate-50 text-foreground flex flex-col"
      data-testid="landing-page"
    >
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
        Prototype — mock data
      </div>

      <main className="flex-1 mx-auto max-w-5xl w-full px-6 py-10 space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-10 w-10 text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {BRAND_CONFIG.productName}
              </h1>
              <p className="text-sm text-muted-foreground">
                {BRAND_CONFIG.businessName} · Multi-Branch &amp; Customer Portal Prototype
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/dev/demo-guide">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Client Demo Guide
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/dev/mailbox">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Dev Mailbox
              </Link>
            </Button>
          </div>
        </header>

        <section
          aria-label="Portal Entry Cards"
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                Branch Portal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Shared operational portal for UAE, Pakistan, and KSA branches (`BR-01` to `BR-10`).
                </p>
                <div className="rounded border border-border bg-muted/30 p-2.5 space-y-1">
                  <p>
                    <strong>Roles:</strong> Branch Manager / Counter Teller (header switcher)
                  </p>
                  <p>
                    <strong>Staff / Manager PIN:</strong>{" "}
                    <Badge variant="secondary" className="font-mono">
                      1234
                    </Badge>
                  </p>
                </div>
              </div>
              <Button asChild className="w-full">
                <Link to="/branch/dashboard">Open Branch Portal</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-5 w-5 text-primary" aria-hidden="true" />
                MySarafi Customer Portal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Customer self-service balances, statements, live tracking, beneficiaries, and KYC vault (`CP-01` to `CP-05`).
                </p>
                <div className="rounded border border-border bg-muted/30 p-2.5 space-y-1">
                  <p>
                    <strong>Demo Accounts:</strong>
                  </p>
                  {demoEmails.map((em) => (
                    <p key={em} className="font-mono text-[11px] truncate">
                      {em}
                    </p>
                  ))}
                  <p>
                    <strong>Password:</strong>{" "}
                    <Badge variant="secondary" className="font-mono">
                      {DEMO_CUSTOMER_PASSWORD}
                    </Badge>
                  </p>
                </div>
              </div>
              <Button asChild className="w-full">
                <Link to="/my/login">Open Customer Portal</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                HQ Portal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Central approvals, treasury, general ledger, financial reports, and system administration (`HQ-01` to `HQ-16`).
                </p>
                <div className="rounded border border-border bg-muted/30 p-2.5 space-y-1">
                  <p>
                    <strong>Roles:</strong> Main Admin, HQ Backup Approver, HQ Finance
                  </p>
                  <p>
                    <strong>HQ PIN &amp; HQ Finance PIN:</strong>{" "}
                    <Badge variant="secondary" className="font-mono">
                      1234
                    </Badge>
                  </p>
                </div>
              </div>
              <Button asChild className="w-full">
                <Link to="/admin/dashboard">Open HQ Portal</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

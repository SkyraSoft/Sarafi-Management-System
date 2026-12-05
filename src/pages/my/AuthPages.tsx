import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, KeyRound, MailCheck } from "lucide-react";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { DEMO_CUSTOMER_PASSWORD } from "@/mock/credentials";
import { useCustomerAuthStore } from "@/stores/customerAuthStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <div className="no-print bg-amber-50 border-b border-amber-200 px-3 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — mock data, not for operational use
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9 text-primary shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {BRAND_CONFIG.productName}
              </p>
              <h1 className="text-lg font-semibold text-foreground">{title}</h1>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function CustomerLoginPage() {
  const navigate = useNavigate();
  const login = useCustomerAuthStore((s) => s.login);
  const sessionExpiredMessage = useCustomerAuthStore(
    (s) => s.sessionExpiredMessage,
  );
  const clearSessionExpiredMessage = useCustomerAuthStore(
    (s) => s.clearSessionExpiredMessage,
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearSessionExpiredMessage();
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    navigate("/my/dashboard", { replace: true });
  };

  return (
    <AuthShell
      title="MySarafi Sign In"
      subtitle="Access your Katha pockets, statements, transfers, and loans"
    >
      {sessionExpiredMessage ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{sessionExpiredMessage}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Registered Email</Label>
          <Input
            id="login-email"
            type="email"
            required
            placeholder="abdullah.mansoor@example.test"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        ) : null}

        <Button type="submit" className="w-full">
          Sign In
        </Button>
      </form>

      <div className="flex items-center justify-between text-xs pt-2 border-t border-border">
        <Link to="/my/forgot" className="text-primary hover:underline">
          Forgot password?
        </Link>
        <Link to="/dev/mailbox" className="text-muted-foreground hover:underline">
          Dev Mailbox
        </Link>
      </div>

      <div className="rounded-md bg-muted/40 p-2.5 text-[11px] text-muted-foreground space-y-0.5">
        <p className="font-medium text-foreground">Prototype Demo Account:</p>
        <p>
          Email: <code className="font-mono">abdullah.mansoor@example.test</code>
        </p>
        <p>
          Password: <code className="font-mono">{DEMO_CUSTOMER_PASSWORD}</code>
        </p>
      </div>
    </AuthShell>
  );
}

export function CustomerActivatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") ?? "";

  const getActivationTokenStatus = useCustomerAuthStore(
    (s) => s.getActivationTokenStatus,
  );
  const activateWithToken = useCustomerAuthStore((s) => s.activateWithToken);

  const tokenStatus = getActivationTokenStatus(token);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const res = activateWithToken(token, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    navigate("/my/dashboard", { replace: true });
  };

  return (
    <AuthShell
      title="Activate MySarafi Account"
      subtitle="Set a password (minimum 8 characters) to activate your portal access"
    >
      {tokenStatus === "used" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>This link has already been used</span>
          </div>
          <Button asChild className="w-full">
            <Link to="/my/login">Go to Sign In</Link>
          </Button>
        </div>
      ) : tokenStatus === "invalid" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
            <span>Invalid or superseded activation link. Contact your branch to resend.</span>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/my/login">Back to Sign In</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="act-password">New Password (min. 8 characters)</Label>
            <Input
              id="act-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="act-confirm">Confirm Password</Label>
            <Input
              id="act-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          ) : null}

          <Button type="submit" className="w-full gap-1.5">
            <KeyRound className="h-4 w-4" />
            Activate & Sign In
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function CustomerForgotPasswordPage() {
  const requestPasswordReset = useCustomerAuthStore(
    (s) => s.requestPasswordReset,
  );
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    requestPasswordReset(email);
    setSubmitted(true);
  };

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your registered email to receive a password reset link"
    >
      {submitted ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <MailCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
            <span>
              If an active account exists for that email address, a password
              reset link has been sent.
            </span>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/my/login">Back to Sign In</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">Registered Email</Label>
            <Input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full">
            Send Reset Link
          </Button>
          <div className="text-center text-xs">
            <Link to="/my/login" className="text-primary hover:underline">
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

export function CustomerResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const getResetTokenStatus = useCustomerAuthStore(
    (s) => s.getResetTokenStatus,
  );
  const resetPasswordWithToken = useCustomerAuthStore(
    (s) => s.resetPasswordWithToken,
  );

  const tokenStatus = getResetTokenStatus(token);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const res = resetPasswordWithToken(token, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    setDone(true);
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Choose a new password (minimum 8 characters)"
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
            <span>Your password has been updated. You can now sign in.</span>
          </div>
          <Button asChild className="w-full">
            <Link to="/my/login">Sign In</Link>
          </Button>
        </div>
      ) : tokenStatus !== "valid" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {tokenStatus === "used"
                ? "This link has already been used"
                : "Invalid password reset link."}
            </span>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/my/login">Back to Sign In</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rst-password">New Password (min. 8 characters)</Label>
            <Input
              id="rst-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rst-confirm">Confirm Password</Label>
            <Input
              id="rst-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          ) : null}
          <Button type="submit" className="w-full">
            Save New Password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

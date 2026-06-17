import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Mail, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import logoPinpost from "@/assets/logo-pinpost.png";

type LovableModule = typeof import("@/integrations/lovable/index");

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [signingIn, setSigningIn] = useState(false);
  const [lovableAuth, setLovableAuth] = useState<LovableModule["lovable"] | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Email auth state
  const [mode, setMode] = useState<"login" | "signup" | "confirm">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      navigate({ to: "/dashboard" });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let mounted = true;

    import("@/integrations/lovable/index")
      .then((module) => {
        if (!mounted) return;
        setLovableAuth(module.lovable);
        setAuthError(null);
      })
      .catch((error) => {
        console.error("Failed to load Google sign-in", error);
        if (!mounted) return;
        setAuthError("Google sign-in could not be loaded. Please refresh and try again.");
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleGoogleSignIn = async () => {
    if (!lovableAuth) return;

    setSigningIn(true);
    try {
      const { error } = await lovableAuth.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
        extraParams: {
          prompt: "select_account",
        },
      });
      if (error) {
        console.error("Sign in error:", error);
        setAuthError("Google sign-in did not start. Please try again.");
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setEmailLoading(true);
    setAuthError(null);

    try {
      const { supabase } = await import("@/integrations/supabase/client");

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) {
          setAuthError(error.message);
        } else if (data.session) {
          // Auto-confirm is ON — user is logged in immediately
          toast.success("Account created! Welcome aboard.");
        } else {
          // Auto-confirm is OFF — show confirmation pending state
          setMode("confirm");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          setAuthError(error.message);
        }
      }
    } catch (e) {
      console.error("Email auth error:", e);
      setAuthError("Something went wrong. Please try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleResend = async () => {
    setEmailLoading(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Confirmation email resent — check your inbox.");
      }
    } catch {
      toast.error("Could not resend. Please try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  if (mode === "confirm") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center gap-2 mb-8">
            <Link to="/"><img src={logoPinpost} alt="PinPost" className="h-10 w-auto" /></Link>
          </div>
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4 text-center">
            <div className="flex justify-center">
              <div className="rounded-full bg-primary/10 p-4">
                <MailCheck className="h-8 w-8 text-primary" />
              </div>
            </div>
            <div className="space-y-1">
              <h2 className="font-semibold text-base">Check your email</h2>
              <p className="text-sm text-muted-foreground">
                We sent a confirmation link to{" "}
                <span className="font-medium text-foreground">{email}</span>.
                Click it to activate your account.
              </p>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={handleResend}
              disabled={emailLoading}
            >
              {emailLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Resend confirmation email
            </Button>
            <button
              type="button"
              onClick={() => { setMode("login"); setAuthError(null); }}
              className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
            >
              Back to sign in
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-2 mb-8">
          <Link to="/"><img src={logoPinpost} alt="PinPost" className="h-10 w-auto" /></Link>
          <p className="text-sm text-muted-foreground text-center">
            Sign in to preview your posts across every platform
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <Button
            variant="outline"
            size="lg"
            className="w-full gap-3"
            onClick={handleGoogleSignIn}
            disabled={signingIn || !lovableAuth}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            {signingIn ? "Signing in…" : lovableAuth ? "Continue with Google" : "Loading…"}
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card px-2 text-muted-foreground">or</span>
            </div>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <Button type="submit" className="w-full gap-2" disabled={emailLoading}>
              {emailLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground">
            {mode === "login" ? (
              <>
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setAuthError(null); }}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => { setMode("login"); setAuthError(null); }}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>

          {authError && (
            <p className="text-sm text-destructive text-center">{authError}</p>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          By signing in, you agree to our terms of service and privacy policy.
        </p>
      </div>
    </div>
  );
}

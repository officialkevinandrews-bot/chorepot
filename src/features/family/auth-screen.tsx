import { useState, useEffect, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Sprout, ArrowLeft, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SUPPORT_EMAIL, isRunningInApk } from "./model";

// Capture URL hash at module load before Supabase's detectSessionInUrl clears it.
let capturedPageHash = typeof window !== "undefined" ? window.location.hash : "";

function consumeCapturedApkHash(): string {
  const value = capturedPageHash;
  capturedPageHash = "";
  return value;
}

export function AuthScreen({
  code,
  defaultSignup,
  apkOauth,
  apkOauthError,
}: {
  code?: string | undefined;
  defaultSignup?: boolean | undefined;
  apkOauth?: boolean | undefined;
  apkOauthError?: string | undefined;
}) {
  const [signup, setSignup] = useState(!!code || !!defaultSignup),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [forgot, setForgot] = useState(false),
    [inApk, setInApk] = useState(false),
    [completingApkLogin, setCompletingApkLogin] = useState(false),
    [apkAutoJumpWaitingTap, setApkAutoJumpWaitingTap] = useState(false),
    [apkReturnUrl, setApkReturnUrl] = useState(""),
    [initialHash] = useState(() =>
      typeof window !== "undefined" ? window.location.hash || capturedPageHash : "",
    );
  const navigate = useNavigate();

  useEffect(() => {
    setInApk(isRunningInApk());
  }, []);

  useEffect(() => {
    if (code || defaultSignup) setSignup(true);
  }, [code, defaultSignup]);

  useEffect(() => {
    if (apkOauthError) toast.error(apkOauthError);
  }, [apkOauthError]);

  // Inside Chrome Custom Tabs after Google/Lovable OAuth redirects back to /auth?apk_oauth=1,
  // hand the session tokens straight back to the Chorepot APK via chorepot://oauth-callback.
  useEffect(() => {
    if (!apkOauth || typeof window === "undefined") return;
    let cancelled = false;
    let redirected = false;
    let hintTimer: ReturnType<typeof setTimeout> | undefined;

    function jumpToApp(url: string) {
      if (cancelled || redirected) return;
      redirected = true;
      setApkReturnUrl(url);
      window.location.replace(url);
      hintTimer = setTimeout(() => {
        if (!cancelled && document.visibilityState === "visible") {
          setApkAutoJumpWaitingTap(true);
        }
      }, 900);
    }

    const hashStr = (window.location.hash || initialHash || capturedPageHash || "").replace(
      /^#/,
      "",
    );
    const hashParams = new URLSearchParams(hashStr);
    const searchParams = new URLSearchParams(window.location.search);
    const errDesc =
      hashParams.get("error_description") ??
      hashParams.get("error") ??
      searchParams.get("error_description") ??
      searchParams.get("error");
    if (errDesc) {
      jumpToApp(`chorepot://oauth-callback?error=${encodeURIComponent(errDesc)}`);
      return () => {
        cancelled = true;
        if (hintTimer) clearTimeout(hintTimer);
      };
    }

    const hashAccess = hashParams.get("access_token") ?? searchParams.get("access_token");
    const hashRefresh = hashParams.get("refresh_token") ?? searchParams.get("refresh_token");
    if (hashAccess && hashRefresh) {
      const p = new URLSearchParams({ access_token: hashAccess, refresh_token: hashRefresh });
      jumpToApp(`chorepot://oauth-callback#${p.toString()}`);
      return () => {
        cancelled = true;
        if (hintTimer) clearTimeout(hintTimer);
      };
    }

    void supabase.auth.getSession().then(({ data }) => {
      const s = data.session;
      if (s?.access_token && s?.refresh_token) {
        const p = new URLSearchParams({
          access_token: s.access_token,
          refresh_token: s.refresh_token,
        });
        jumpToApp(`chorepot://oauth-callback#${p.toString()}`);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (s?.access_token && s?.refresh_token) {
        const p = new URLSearchParams({
          access_token: s.access_token,
          refresh_token: s.refresh_token,
        });
        jumpToApp(`chorepot://oauth-callback#${p.toString()}`);
      }
    });

    return () => {
      cancelled = true;
      if (hintTimer) clearTimeout(hintTimer);
      sub.subscription.unsubscribe();
    };
  }, [apkOauth, initialHash]);

  // Inside the Chorepot APK WebView, accept OAuth tokens returned from chorepot://oauth-callback
  // via URL hash (both on fresh load and same-page hashchange navigation).
  useEffect(() => {
    if (apkOauth || typeof window === "undefined") return;
    let active = true;

    async function applyApkSessionFromHash(allowCapturedFallback: boolean) {
      const fallbackHash = allowCapturedFallback ? consumeCapturedApkHash() : "";
      const raw = (window.location.hash || fallbackHash || "").replace(/^#/, "");
      const params = new URLSearchParams(raw);
      const accessToken = params.get("apk_access_token");
      const refreshToken = params.get("apk_refresh_token");
      if (!accessToken || !refreshToken) {
        if (allowCapturedFallback && !apkOauthError) {
          const { data } = await supabase.auth.getUser();
          if (active && data.user) {
            void navigate({ to: "/dashboard", replace: true });
          }
        }
        return;
      }

      if (active) {
        setCompletingApkLogin(true);
        setBusy(true);
      }
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      try {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
        if (active) void navigate({ to: "/dashboard", replace: true });
      } catch (err) {
        if (active) {
          setCompletingApkLogin(false);
          toast.error(err instanceof Error ? err.message : "Could not complete sign-in");
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    void applyApkSessionFromHash(true);
    const onHash = () => void applyApkSessionFromHash(false);
    window.addEventListener("hashchange", onHash);
    return () => {
      active = false;
      window.removeEventListener("hashchange", onHash);
    };
  }, [apkOauth, apkOauthError, navigate]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")),
      password = String(f.get("password"));
    if (code) sessionStorage.setItem("family-invite", code);
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) throw error;
        setSent(true);
      } else if (signup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name: String(f.get("name")) },
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });
        if (error) throw error;
        if (data.session) void navigate({ to: "/dashboard", replace: true });
        else setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        void navigate({ to: "/dashboard", replace: true });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Please try again");
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google" | "lovable") {
    if (code) sessionStorage.setItem("family-invite", code);
    const redirectUri = isRunningInApk()
      ? `${window.location.origin}/auth?apk_oauth=1`
      : window.location.origin;
    const r = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: redirectUri,
    });
    if (r.error) toast.error(r.error.message);
    else if (!r.redirected) void navigate({ to: "/dashboard", replace: true });
  }
  if (apkOauth) {
    return (
      <main className="auth-page">
        <div className="brand">
          <span className="brand-mark">
            <Sprout />
          </span>
          chorepot<span className="brand-dot">.</span>
        </div>
        <div className="auth-layout">
          <div className="auth-art">
            <img src="/piggy-bank.webp" alt="A cheerful piggy bank and gold coins" />
            <h1>
              Little chores.
              <br />
              Big possibilities.
            </h1>
            <p>A little better, together.</p>
          </div>
          <section className="auth-form">
            <h2>{apkReturnUrl ? "Sign-in complete!" : "Finishing sign-in…"}</h2>
            <p>
              {apkReturnUrl
                ? apkAutoJumpWaitingTap
                  ? "Tap the button below to return straight to your Chorepot app."
                  : "Opening Chorepot now. Tap below if your phone doesn’t switch back automatically."
                : "Connecting your account safely back to the Chorepot app."}
            </p>
            {apkReturnUrl && (
              <Button asChild size="lg" className="mt-4 w-full">
                <a href={apkReturnUrl}>Open Chorepot app</a>
              </Button>
            )}
          </section>
        </div>
      </main>
    );
  }
  if (completingApkLogin) {
    return (
      <main className="auth-page">
        <div className="brand">
          <span className="brand-mark">
            <Sprout />
          </span>
          chorepot<span className="brand-dot">.</span>
        </div>
        <div className="auth-layout">
          <div className="auth-art">
            <img src="/piggy-bank.webp" alt="A cheerful piggy bank and gold coins" />
            <h1>
              Little chores.
              <br />
              Big possibilities.
            </h1>
            <p>A little better, together.</p>
          </div>
          <section className="auth-form">
            <h2>Signing you in…</h2>
            <p>Taking you straight to your family dashboard.</p>
          </section>
        </div>
      </main>
    );
  }
  return (
    <main className="auth-page">
      {inApk ? (
        <div className="brand">
          <span className="brand-mark">
            <Sprout />
          </span>
          chorepot<span className="brand-dot">.</span>
        </div>
      ) : (
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Sprout />
          </span>
          chorepot<span className="brand-dot">.</span>
        </Link>
      )}
      <div className="auth-layout">
        <div className="auth-art">
          <img src="/piggy-bank.webp" alt="A cheerful piggy bank and gold coins" />
          <h1>
            Little chores.
            <br />
            Big possibilities.
          </h1>
          <p>A little better, together.</p>
        </div>
        <section className="auth-form">
          {!inApk && (
            <Link className="back-link" to="/">
              <ArrowLeft size={16} />
              Back to home
            </Link>
          )}
          <h2>
            {sent
              ? "Check your inbox 💌"
              : forgot
                ? "A fresh start"
                : signup
                  ? "Your family starts here"
                  : "Welcome back 👋"}
          </h2>
          <p>
            {sent
              ? "Follow the link in your email to continue."
              : code
                ? "You’ve been invited! Your family is waiting."
                : signup
                  ? "Make room for little wins and big dreams."
                  : "Let’s see what your little team has been up to."}
          </p>
          {!sent && (
            <>
              <form onSubmit={submit}>
                {signup && !forgot && (
                  <label>
                    Your name
                    <Input name="name" autoComplete="name" required placeholder="e.g. Sarah" />
                  </label>
                )}
                <label>
                  Email address
                  <Input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                  />
                </label>
                {!forgot && (
                  <label>
                    Password
                    <Input
                      name="password"
                      type="password"
                      minLength={8}
                      autoComplete={signup ? "new-password" : "current-password"}
                      required
                      placeholder="At least 8 characters"
                    />
                  </label>
                )}
                <Button disabled={busy} className="w-full">
                  {forgot ? "Send reset email" : signup ? "Create my account" : "Sign in"} <Mail />
                </Button>
              </form>
              {!forgot && (
                <>
                  <div className="auth-divider">or join the team with</div>
                  <Button
                    className="google-button w-full"
                    variant="outline"
                    onClick={() => social("google")}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    Continue with Google
                  </Button>
                </>
              )}
              <div className="auth-switch">
                <Button
                  variant="link"
                  onClick={() => {
                    setSignup(!signup);
                    setForgot(false);
                  }}
                >
                  {signup ? "Already part of the team? Sign in" : "New here? Create your family"}
                </Button>
                {!signup && (
                  <Button variant="link" onClick={() => setForgot(!forgot)}>
                    {forgot ? "Back to sign in" : "Forgot password?"}
                  </Button>
                )}
              </div>
            </>
          )}
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Need help signing in or joining a family? Email{" "}
            <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[11px] text-muted-foreground">
            <Link to="/privacy" className="underline hover:text-primary">
              Privacy Policy
            </Link>
            <Link to="/terms" className="underline hover:text-primary">
              Terms of Service
            </Link>
            <Link to="/delete-account" className="underline hover:text-primary">
              Delete account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
export function ResetPassword() {
  const [done, setDone] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    const hashHintsRecovery =
      window.location.hash.includes("type=recovery") ||
      capturedPageHash.includes("type=recovery") ||
      window.location.search.includes("type=recovery") ||
      window.location.search.includes("code=");

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session && hashHintsRecovery)) {
        setAllowed(true);
      }
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session && (hashHintsRecovery || Boolean(data.session.user))) {
        setAllowed(true);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="reset-page">
      <section>
        <Sprout className="text-primary" />
        <h1>{done ? "Your password is updated" : "Set a new password"}</h1>
        {done ? (
          <Button asChild>
            <Link to="/dashboard">Back to your family</Link>
          </Button>
        ) : (
          <form
            className="dialog-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const f = new FormData(e.currentTarget);
                const { error } = await supabase.auth.updateUser({
                  password: String(f.get("password")),
                });
                if (error) toast.error(error.message);
                else setDone(true);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>
              {allowed
                ? "Choose a secure new password (at least 8 characters)."
                : "Open the recovery link in your email to continue."}
            </p>
            <Input
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder="New password (8+ characters)"
              required
              disabled={!allowed || busy}
            />
            <Button disabled={!allowed || busy}>
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}

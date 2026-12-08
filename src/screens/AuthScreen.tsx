import React, { useState } from "react";
import { ArrowRight, Loader2, Lock, Mail, Sparkles, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const AuthScreen: React.FC = () => {
  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    authError,
    clearAuthError,
    setDemoBypass,
  } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (next: "signin" | "signup") => {
    setMode(next);
    clearAuthError();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password, displayName);
      }
    } catch {
      // authError state is populated by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // authError state is populated by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-5 py-8">
      <main className="max-w-md w-full mx-auto space-y-6">
        <header className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] flex items-center justify-center">
            <Sparkles className="w-8 h-8" strokeWidth={2} />
          </div>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            MarketMate AI
          </h1>
          <p className="text-base text-light-on-surface-secondary">
            Smart Gemini marketing for your local shop. Sign in to save and personalize your workspace.
          </p>
        </header>

        <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 space-y-5">
          {/* Sign In / Create Account Switch */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-light-background border-2 border-light-outline">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`min-h-11 rounded-full font-semibold text-sm transition-colors cursor-pointer ${
                mode === "signin"
                  ? "bg-marigold text-on-marigold border border-light-outline"
                  : "text-light-on-surface-secondary"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`min-h-11 rounded-full font-semibold text-sm transition-colors cursor-pointer ${
                mode === "signup"
                  ? "bg-marigold text-on-marigold border border-light-outline"
                  : "text-light-on-surface-secondary"
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="bg-chilli-soft text-on-chilli-soft rounded-[18px] border-2 border-light-outline px-4 py-3 text-sm font-semibold"
            >
              {authError}
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="w-full min-h-12 px-5 rounded-full bg-peach text-on-peach border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <span>Continue with Google</span>
            )}
          </button>

          <div className="flex items-center gap-3 text-xs font-semibold text-light-on-surface-secondary uppercase tracking-wide">
            <span className="flex-1 h-px bg-light-outline-soft" />
            <span>or with email</span>
            <span className="flex-1 h-px bg-light-outline-soft" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-semibold mb-1.5"
                >
                  Your name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-light-on-surface-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Asha Rao"
                    className="w-full min-h-12 pl-10 pr-4 rounded-[14px] bg-light-background border-2 border-light-outline text-base"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-semibold mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-light-on-surface-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@shop.com"
                  className="w-full min-h-12 pl-10 pr-4 rounded-[14px] bg-light-background border-2 border-light-outline text-base"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-semibold mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-light-on-surface-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-12 pl-10 pr-4 rounded-[14px] bg-light-background border-2 border-light-outline text-base"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <span>{mode === "signin" ? "Sign In" : "Create Account"}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </section>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setDemoBypass(true)}
            className="text-sm font-semibold text-light-on-surface-secondary underline hover:text-light-on-background cursor-pointer"
          >
            Continue in demo preview without signing in
          </button>
        </div>
      </main>
    </div>
  );
};

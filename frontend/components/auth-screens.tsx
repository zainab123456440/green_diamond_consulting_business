"use client";

import type { SupabaseClient, Session } from "@supabase/supabase-js";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type AuthScreenProps = {
  client: SupabaseClient;
  mode: "sign-in" | "sign-up" | "forgot-password" | "reset-password";
  onSignInError: (message: string) => void;
  onSubmittingChange: (submitting: boolean) => void;
  submitting: boolean;
};

export function AuthScreen({
  client,
  mode,
  onSignInError,
  onSubmittingChange,
  submitting,
}: AuthScreenProps) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);

  useEffect(() => {
    if (mode !== "reset-password") return;

    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (active) setRecoveryReady(Boolean(data.session));
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session: Session | null) => {
      if (active && (event === "PASSWORD_RECOVERY" || Boolean(session))) {
        setRecoveryReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSuccess("");
    onSubmittingChange(true);
    const form = new FormData(event.currentTarget);

    try {
      if (mode === "sign-in") {
        const { error: signInError } = await client.auth.signInWithPassword({
          email: String(form.get("email") ?? "").trim(),
          password: String(form.get("password") ?? ""),
        });
        if (signInError) throw signInError;
      }

      if (mode === "sign-up") {
        const password = String(form.get("password") ?? "");
        const confirmPassword = String(form.get("confirm-password") ?? "");
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters.");
        }
        const { data, error: signUpError } = await client.auth.signUp({
          email: String(form.get("email") ?? "").trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (signUpError) throw signUpError;
        setSuccess(
          data.session
            ? "Your account is ready. You are now signed in."
            : "Check your email to confirm your account, then return to sign in.",
        );
      }

      if (mode === "forgot-password") {
        const { error: resetError } = await client.auth.resetPasswordForEmail(
          String(form.get("email") ?? "").trim(),
          { redirectTo: `${window.location.origin}/reset-password` },
        );
        if (resetError) throw resetError;
        setSuccess("If that email belongs to an account, a password reset link has been sent.");
      }

      if (mode === "reset-password") {
        if (!recoveryReady) {
          throw new Error("This reset link is invalid or expired. Request a new password reset.");
        }
        const password = String(form.get("password") ?? "");
        const confirmPassword = String(form.get("confirm-password") ?? "");
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters.");
        }
        const { error: updateError } = await client.auth.updateUser({ password });
        if (updateError) throw updateError;
        await client.auth.signOut();
        setSuccess("Your password was reset. Sign in with your new password.");
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The request could not be completed.";
      setError(message);
      onSignInError(message);
    } finally {
      onSubmittingChange(false);
    }
  }

  const copy = {
    "sign-in": {
      title: "Sign in",
      description: "Use your Supabase email and password to access the product modules.",
      button: "Sign in",
      busy: "Signing in…",
    },
    "sign-up": {
      title: "Create account",
      description: "Create a Supabase email/password account.",
      button: "Create account",
      busy: "Creating account…",
    },
    "forgot-password": {
      title: "Reset password",
      description: "Enter your email and we will send a Supabase password reset link.",
      button: "Send reset link",
      busy: "Sending reset link…",
    },
    "reset-password": {
      title: "Choose a new password",
      description: "Use the recovery link to set a new password for your account.",
      button: "Update password",
      busy: "Updating password…",
    },
  }[mode];

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <p className="eyebrow">GREEN DIAMOND</p>
      <h1 id="auth-title">{copy.title}</h1>
      <p className="lede">{copy.description}</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      {success && <p className="notice success" role="status">{success}</p>}

      {mode !== "reset-password" || recoveryReady ? (
        <form className="login-form" onSubmit={submit}>
          {mode !== "reset-password" && (
            <>
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" required />
            </>
          )}
          {(mode === "sign-in" || mode === "sign-up" || mode === "reset-password") && (
            <>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                minLength={mode === "sign-in" ? undefined : 8}
                required
              />
            </>
          )}
          {(mode === "sign-up" || mode === "reset-password") && (
            <>
              <label htmlFor="confirm-password">Confirm password</label>
              <input
                id="confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </>
          )}
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? copy.busy : copy.button}
          </button>
        </form>
      ) : (
        <p className="notice error" role="alert">
          This reset link is invalid or expired. Request a new reset link to continue.
        </p>
      )}

      <nav className="auth-links" aria-label="Account actions">
        {mode === "sign-in" ? (
          <>
            <Link href="/sign-up">Create account</Link>
            <Link href="/forgot-password">Forgot password?</Link>
          </>
        ) : (
          <Link href="/">Back to sign in</Link>
        )}
      </nav>
    </section>
  );
}

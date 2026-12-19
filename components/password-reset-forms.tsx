"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { AuthShell, Field, FormError } from "@/components/auth-form";
import { send } from "@/components/save-form";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setSending(true);
    setError(null);
    const result = await send("/api/auth/forgot-password", "POST", { email });
    setSending(false);
    if (result.ok) setSentTo(email);
    else setError(result.error);
  }

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        intro={
          <span role="status" className="[overflow-wrap:anywhere]">
            If {sentTo} has an account, we&apos;ve sent it a link to set a new
            password. It can take a few minutes; check your spam folder too.
          </span>
        }
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/login" className="btn btn-primary">
            Back to sign in
          </Link>
          <button
            type="button"
            onClick={() => setSentTo("")}
            className="btn btn-outline"
          >
            Use another email
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      intro="Enter your email and we'll send you a link to set a new one."
    >
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
        <FormError>{error}</FormError>
        <button type="submit" disabled={sending} className="btn btn-primary">
          {sending ? "Sending…" : "Send the link"}
        </button>
        <Link
          href="/login"
          className="text-link flex min-h-11 items-center self-start text-sm"
        >
          Back to sign in
        </Link>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setError(null);
    const result = await send("/api/auth/reset-password", "POST", {
      ...values,
      token,
    });
    setSaving(false);
    if (result.ok) setDone(true);
    else setError(result.error);
  }

  if (done) {
    return (
      <AuthShell
        title="Password changed"
        intro={<span role="status">You can sign in with it now.</span>}
      >
        <Link href="/login" className="btn btn-primary mt-8">
          Sign in
        </Link>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell
        title="This link isn't complete"
        intro="Open the link from the email again, or request a new one."
      >
        <Link href="/forgot-password" className="btn btn-primary mt-8">
          Request a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Set a new password"
      intro="Enter the email address the link was sent to."
    >
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
        />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, mixing three of: lowercase, uppercase, numbers, symbols."
          required
          minLength={8}
          maxLength={128}
        />
        <FormError>{error}</FormError>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : "Save new password"}
        </button>
        <Link
          href="/forgot-password"
          className="text-link flex min-h-11 items-center self-start text-sm"
        >
          Request a new link
        </Link>
      </form>
    </AuthShell>
  );
}

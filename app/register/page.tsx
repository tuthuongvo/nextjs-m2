"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell, Field, FormError } from "@/components/auth-form";
import { SignedOutOnly } from "@/components/signed-in";

export default function RegisterPage() {
  return (
    <SignedOutOnly>
      <RegisterForm />
    </SignedOutOnly>
  );
}

function RegisterForm() {
  const [form, setForm] = useState({
    firstname: "",
    lastname: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Account created" intro="You can sign in now.">
        <Link href="/login" className="btn btn-primary mt-8">
          Sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create an account"
      intro={
        <>
          Already have one?{" "}
          <Link href="/login" className="text-link font-medium text-ink">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <FormError>{error}</FormError>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="First name"
            autoComplete="given-name"
            required
            value={form.firstname}
            onChange={set("firstname")}
          />
          <Field
            label="Last name"
            autoComplete="family-name"
            required
            value={form.lastname}
            onChange={set("lastname")}
          />
        </div>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={set("email")}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, mixing three of: lowercase, uppercase, numbers, symbols."
          required
          minLength={8}
          maxLength={128}
          value={form.password}
          onChange={set("password")}
        />
        <button type="submit" disabled={loading} className="btn btn-primary mt-1">
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}

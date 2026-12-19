"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell, Field, FormError } from "@/components/auth-form";
import { SignedOutOnly } from "@/components/signed-in";
import { allowCartRestore } from "@/lib/cart";
import { customerChanged } from "@/lib/customer";

export default function LoginPage() {
  return (
    <SignedOutOnly>
      <LoginForm />
    </SignedOutOnly>
  );
}

function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      setPassword("");
      allowCartRestore();
      customerChanged();
      // Only pages of this store, so the link can't be used to redirect elsewhere
      const next =
        new URLSearchParams(window.location.search).get("next") ?? "";
      router.push(
        /^\/(account|product)(\/[\w.-]+)*$/.test(next) ? next : "/"
      );
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Sign in"
      intro={
        <>
          New here?{" "}
          <Link href="/register" className="text-link font-medium text-ink">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <FormError>{error}</FormError>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" disabled={loading} className="btn btn-primary mt-1">
          {loading ? "Signing in…" : "Sign in"}
        </button>
        <Link
          href="/forgot-password"
          className="text-link flex min-h-11 items-center self-start text-sm"
        >
          Forgot your password?
        </Link>
      </form>
    </AuthShell>
  );
}

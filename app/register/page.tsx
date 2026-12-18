"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    firstname: "",
    lastname: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
      router.push("/login");
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  const field =
    "rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none";

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold">Create Account</h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            First name
            <input required value={form.firstname} onChange={set("firstname")} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Last name
            <input required value={form.lastname} onChange={set("lastname")} className={field} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input type="email" required value={form.email} onChange={set("email")} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password (min 8 chars)
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={set("password")}
            className={field}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-orange-600 px-4 py-2 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {loading ? "Creating…" : "Create Account"}
        </button>
      </form>

      <p className="mt-6 text-sm text-zinc-500">
        Already have an account?{" "}
        <Link href="/login" className="text-orange-600 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

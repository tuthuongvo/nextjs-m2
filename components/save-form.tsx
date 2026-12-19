import { useState, type ReactNode, type SubmitEvent } from "react";
import { FormError } from "@/components/auth-form";

/** Send a JSON request to our API; the error is ready to show. */
export async function send(
  url: string,
  method: string,
  body: unknown
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => null);
    return {
      ok: false,
      status: res.status,
      error: data?.error ?? "That didn't work. Try again.",
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "You seem to be offline. Check your connection and try again.",
    };
  }
}

/** A form that posts its named fields as JSON. */
export function SaveForm({
  url,
  method,
  submitLabel,
  onCancel,
  onSaved,
  children,
}: {
  url: string;
  method: string;
  submitLabel: string;
  onCancel: () => void;
  onSaved: () => void;
  children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setError(null);
    const result = await send(url, method, values);
    setSaving(false);
    if (result.ok) onSaved();
    else setError(result.error);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {children}
      {/* Next to the button, where it is in view after submitting */}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-12 px-4 font-medium hover:underline"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

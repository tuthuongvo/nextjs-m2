"use client";

import { useSyncExternalStore } from "react";

export type Customer = { firstname: string; fullname: string };

const listeners = new Set<() => void>();

/** Call after signing in or out so every component re-reads the cookie. */
export function customerChanged() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Catches a sign-in or sign-out made in another tab
  window.addEventListener("focus", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("focus", listener);
  };
}

function readCookie(): string | null {
  return document.cookie.match(/(?:^|;\s*)m2_customer=([^;]+)/)?.[1] ?? null;
}

function decode(cookie: string): Customer | null {
  try {
    const binary = atob(cookie.replace(/-/g, "+").replace(/_/g, "/"));
    // atob yields bytes; decode as UTF-8 so accented names display correctly
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/**
 * The signed-in customer, null when signed out, or undefined while that isn't
 * known yet (server render and hydration). For display only: the real session
 * lives in Magento and can expire before this cookie does.
 */
export function useCustomer(): Customer | null | undefined {
  const cookie = useSyncExternalStore<string | null | undefined>(
    subscribe,
    readCookie,
    () => undefined
  );
  return cookie ? decode(cookie) : cookie === undefined ? undefined : null;
}

/** Drop the display cookie without touching the Magento session. */
export function forgetCustomer() {
  document.cookie = "m2_customer=; Path=/; Max-Age=0";
  customerChanged();
}

export async function signOut() {
  await fetch("/api/auth/logout", { method: "POST" });
  forgetCustomer();
}

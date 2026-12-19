import { Suspense } from "react";
import { getPaymentMethods, type SavedPayment } from "@/lib/account";
import { RemoveButton } from "@/components/account-actions";
import { AccountSkeleton, AccountTitle } from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";

const CARD_NAMES: Record<string, string> = {
  AE: "American Express",
  DI: "Discover",
  JCB: "JCB",
  MC: "Mastercard",
  VI: "Visa",
};

export default function PaymentMethodsPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <PaymentMethods />
    </Suspense>
  );
}

/** Providers fill `details` differently, so every part is optional. */
function describe(payment: SavedPayment) {
  let details: Record<string, unknown> = {};
  try {
    details = JSON.parse(payment.details ?? "{}") ?? {};
  } catch {
    // Not JSON: fall back to the generic name
  }
  const read = (key: string) =>
    typeof details[key] === "string" ? details[key] : "";
  const type = read("type") || read("cc_type");
  const digits = (read("maskedCC") || read("cc_last_4")).slice(-4);
  const name = CARD_NAMES[type] ?? (type || "Saved payment method");
  return {
    name: digits ? `${name} ending in ${digits}` : name,
    expires: read("expirationDate"),
  };
}

async function PaymentMethods() {
  const payments = await getPaymentMethods();
  if (!payments) return <SignInPrompt next="/account/payment-methods" />;

  return (
    <>
      <AccountTitle>Payment methods</AccountTitle>
      {payments.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {payments.map((p) => {
            const { name, expires } = describe(p);
            return (
              <li
                key={p.public_hash}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-5"
              >
                <div>
                  <p className="font-semibold">{name}</p>
                  {expires && (
                    <p className="mt-1 text-sm text-muted">Expires {expires}</p>
                  )}
                </div>
                <RemoveButton
                  url="/api/account/payment-methods"
                  body={{ hash: p.public_hash }}
                  label="Remove"
                  confirm="Remove this payment method?"
                  describe={name}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="bg-surface p-6">
          No saved payment methods. When you pay by card, you can choose to save
          it at checkout if the store offers that.
        </p>
      )}
    </>
  );
}

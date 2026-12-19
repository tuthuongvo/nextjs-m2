import { accountAction, text } from "@/lib/account-route";

/** Remove a saved card. */
export const DELETE = accountAction(
  "That card couldn't be removed. Try again.",
  (input) => {
    const hash = text(input.hash);
    if (!hash || hash.length > 256) return "Choose a saved card to remove.";
    return {
      query: `mutation RemoveCard($hash: String!) {
        deletePaymentToken(public_hash: $hash) { result }
      }`,
      variables: { hash },
    };
  }
);

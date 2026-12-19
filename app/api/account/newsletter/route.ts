import { accountAction } from "@/lib/account-route";

/** Subscribe to or unsubscribe from the newsletter. */
export const PUT = accountAction(
  "Your choice couldn't be saved. Try again.",
  (input) => {
    if (typeof input.subscribed !== "boolean") return "Choose yes or no.";
    return {
      query: `mutation UpdateNewsletter($input: CustomerUpdateInput!) {
        updateCustomerV2(input: $input) { customer { is_subscribed } }
      }`,
      variables: { input: { is_subscribed: input.subscribed } },
    };
  }
);

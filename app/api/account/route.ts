import { accountAction, text } from "@/lib/account-route";
import { setCustomerCookie } from "@/lib/session-cookies";

const MAX_NAME = 100;

/** Update the signed-in customer's name. */
export const PATCH = accountAction(
  "Your name couldn't be saved. Try again.",
  (input) => {
    const firstname = text(input.firstname);
    const lastname = text(input.lastname);
    if (
      !firstname ||
      !lastname ||
      firstname.length > MAX_NAME ||
      lastname.length > MAX_NAME
    ) {
      return `Enter a first and last name of up to ${MAX_NAME} characters.`;
    }
    return {
      query: `mutation UpdateName($input: CustomerUpdateInput!) {
        updateCustomerV2(input: $input) { customer { firstname } }
      }`,
      variables: { input: { firstname, lastname } },
      onSaved: (req, out) =>
        setCustomerCookie(req, out, {
          firstname,
          fullname: `${firstname} ${lastname}`,
        }),
    };
  }
);

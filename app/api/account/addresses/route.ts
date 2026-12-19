import { accountAction, text, type Input } from "@/lib/account-route";

const MAX = 255;
const SAVE_FAILED = "The address couldn't be saved. Try again.";

/** Form fields (all strings) to Magento's address input, or a message. */
function addressInput(input: Input) {
  const required = {
    firstname: text(input.firstname),
    lastname: text(input.lastname),
    city: text(input.city),
    telephone: text(input.telephone),
    country_code: text(input.country),
  };
  const street = [text(input.street1), text(input.street2)];
  const company = text(input.company);
  const postcode = text(input.postcode);
  const region = text(input.region);
  const regionId = text(input.regionId);

  if (!street[0] || Object.values(required).some((v) => !v)) {
    return "Fill in the name, street, city, country and phone number.";
  }
  if (!/^[A-Z]{2}$/.test(required.country_code)) return "Choose a country.";
  if (regionId && !/^\d{1,9}$/.test(regionId)) return "Choose a state.";
  const all = [...Object.values(required), ...street, company, postcode, region];
  if (all.some((v) => v.length > MAX)) {
    return `Keep each line under ${MAX} characters.`;
  }

  return {
    ...required,
    street: street.filter(Boolean),
    company,
    postcode,
    // Always sent, so moving to a country without states clears the old name.
    // Magento keeps the old region_id, which matches nothing in the new country.
    region: { region, region_id: Number(regionId) },
    default_shipping: Boolean(input.defaultShipping),
    default_billing: Boolean(input.defaultBilling),
  };
}

export const POST = accountAction(SAVE_FAILED, (input) => {
  const address = addressInput(input);
  if (typeof address === "string") return address;
  return {
    query: `mutation AddAddress($input: CustomerAddressInput!) {
      createCustomerAddress(input: $input) { uid }
    }`,
    variables: { input: address },
  };
});

export const PATCH = accountAction(SAVE_FAILED, (input) => {
  const uid = text(input.uid);
  if (!uid) return "Choose an address to change.";
  const address = addressInput(input);
  if (typeof address === "string") return address;
  return {
    query: `mutation UpdateAddress($uid: ID!, $input: CustomerAddressInput) {
      updateCustomerAddressV2(uid: $uid, input: $input) { uid }
    }`,
    variables: { uid, input: address },
  };
});

export const DELETE = accountAction(
  "The address couldn't be deleted. Try again.",
  (input) => {
    const uid = text(input.uid);
    if (!uid) return "Choose an address to delete.";
    return {
      query: `mutation DeleteAddress($uid: ID!) {
        deleteCustomerAddressV2(uid: $uid)
      }`,
      variables: { uid },
    };
  }
);

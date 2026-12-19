import { Suspense } from "react";
import { getAddressFormData } from "@/lib/account";
import { AccountSkeleton, AccountTitle } from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { AddressForm } from "@/components/address-form";

export default function NewAddressPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <NewAddress />
    </Suspense>
  );
}

async function NewAddress() {
  const data = await getAddressFormData();
  if (!data) return <SignInPrompt next="/account/addresses/new" />;
  const { customer, countries } = data;

  return (
    <>
      <AccountTitle>Add an address</AccountTitle>
      <AddressForm
        countries={countries}
        defaults={{
          firstname: customer.firstname,
          lastname: customer.lastname,
          country: customer.addresses[0]?.country_code ?? "",
        }}
      />
    </>
  );
}

import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAddressFormData } from "@/lib/account";
import { AccountSkeleton, AccountTitle } from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { AddressForm } from "@/components/address-form";

type Props = PageProps<"/account/addresses/[uid]">;

export default function EditAddressPage(props: Props) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <EditAddress {...props} />
    </Suspense>
  );
}

async function EditAddress({ params }: Props) {
  const { uid } = await params;
  const data = await getAddressFormData();
  if (!data) return <SignInPrompt next="/account/addresses" />;
  // Magento uids are base64, so "=" arrives percent-encoded
  const address = data.customer.addresses.find(
    (a) => a.uid === uid || encodeURIComponent(a.uid) === uid
  );
  if (!address) notFound();

  return (
    <>
      <AccountTitle>Edit address</AccountTitle>
      <AddressForm
        // Start over from the saved values after each change
        key={JSON.stringify(address)}
        countries={data.countries}
        address={address}
        defaults={{ firstname: "", lastname: "", country: "" }}
      />
    </>
  );
}

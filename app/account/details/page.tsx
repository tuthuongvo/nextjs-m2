import { Suspense } from "react";
import { getProfile } from "@/lib/account";
import { NewsletterSwitch } from "@/components/account-actions";
import { AccountDetails } from "@/components/account-details";
import { AccountSkeleton, AccountTitle } from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";

export default function DetailsPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Details />
    </Suspense>
  );
}

async function Details() {
  const profile = await getProfile();
  if (!profile) return <SignInPrompt next="/account/details" />;

  return (
    <>
      <AccountTitle>Details</AccountTitle>
      <AccountDetails
        firstname={profile.firstname}
        lastname={profile.lastname}
        email={profile.email}
      />
      <section aria-labelledby="newsletter" className="mt-12">
        <h2 id="newsletter" className="mb-2 text-xl font-bold tracking-tight">
          Newsletter
        </h2>
        <NewsletterSwitch subscribed={profile.is_subscribed} />
      </section>
    </>
  );
}

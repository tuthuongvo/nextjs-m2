import { Suspense } from "react";
import { getOrders } from "@/lib/account";
import {
  AccountSkeleton,
  AccountTitle,
  EmptyState,
  OrderList,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { Pagination, parsePage } from "@/components/pagination";

type Props = PageProps<"/account/orders">;

export default function OrdersPage(props: Props) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Orders {...props} />
    </Suspense>
  );
}

async function Orders({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const orders = await getOrders(page);
  if (!orders) return <SignInPrompt next="/account/orders" />;

  return (
    <>
      <AccountTitle>Orders</AccountTitle>
      {orders.items.length > 0 ? (
        <OrderList orders={orders.items} />
      ) : (
        <EmptyState>You haven&apos;t ordered anything yet.</EmptyState>
      )}
      <Pagination
        basePath="/account/orders"
        current={page}
        total={orders.page_info.total_pages}
      />
    </>
  );
}

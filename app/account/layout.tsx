import type { Metadata } from "next";
import { AccountFrame } from "@/components/account-frame";

export const metadata: Metadata = { title: "My account | M2Store" };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return <AccountFrame>{children}</AccountFrame>;
}

import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/password-reset-forms";

export const metadata: Metadata = { title: "Forgot your password? | M2Store" };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}

import { NextRequest, NextResponse } from "next/server";
import {
  badRequest,
  changeWithPassword,
  readInput,
  text,
} from "@/lib/account-route";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Change the email the customer signs in with. */
export async function POST(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const email = text(input.email);
  const { currentPassword } = input;

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return badRequest("Enter a valid email address.");
  }
  if (typeof currentPassword !== "string" || !currentPassword) {
    return badRequest("Enter your current password.");
  }

  return changeWithPassword(
    req,
    `mutation ChangeEmail($email: String!, $password: String!) {
      updateCustomerEmail(email: $email, password: $password) { customer { email } }
    }`,
    { email, password: currentPassword },
    "We couldn't confirm the change. Reload this page to see which email address is active."
  );
}

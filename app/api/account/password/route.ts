import { NextRequest, NextResponse } from "next/server";
import { badRequest, changeWithPassword, readInput } from "@/lib/account-route";

/** Change the signed-in customer's password. */
export async function POST(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const { currentPassword, newPassword } = input;

  if (typeof currentPassword !== "string" || !currentPassword) {
    return badRequest("Enter your current password.");
  }
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    return badRequest("Choose a new password of 8 to 128 characters.");
  }

  return changeWithPassword(
    req,
    `mutation ChangePassword($current: String!, $new: String!) {
      changeCustomerPassword(currentPassword: $current, newPassword: $new) { email }
    }`,
    { current: currentPassword, new: newPassword },
    "We couldn't confirm the change. Your new password may already be active: try it the next time you sign in, and use the old one if it doesn't work."
  );
}

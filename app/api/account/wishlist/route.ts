import { NextRequest, NextResponse } from "next/server";
import { customerMutation } from "@/lib/account";
import {
  badRequest,
  failure,
  notResponding,
  readInput,
  text,
} from "@/lib/account-route";
import { forwardSessionCookies } from "@/lib/session-cookies";

type Outcome = { result: { user_errors: { message: string }[] } };

/** Run a wish list mutation against the customer's own list. */
async function changeWishlist(
  req: NextRequest,
  query: string,
  variables: Record<string, unknown>,
  fallback: string
) {
  try {
    const lists = await customerMutation<{
      customer: { wishlists: { id: string }[] };
    }>(req, "query WishlistId { customer { wishlists { id } } }");
    if (!lists.ok) return failure(lists, fallback);
    const listId = lists.data.customer.wishlists[0]?.id;
    if (!listId) return NextResponse.json({ error: fallback }, { status: 502 });

    const result = await customerMutation<Outcome>(req, query, {
      listId,
      ...variables,
    });
    if (!result.ok) return failure(result, fallback);
    const problem = result.data.result.user_errors[0];
    if (problem) return badRequest(problem.message);
    const out = NextResponse.json({ ok: true });
    forwardSessionCookies(req, out, result.jar);
    return out;
  } catch {
    return notResponding();
  }
}

export async function POST(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const sku = text(input.sku);
  if (!sku || sku.length > 64) return badRequest("Choose a product to save.");
  return changeWishlist(
    req,
    `mutation SaveProduct($listId: ID!, $sku: String!) {
      result: addProductsToWishlist(
        wishlistId: $listId
        wishlistItems: [{ sku: $sku, quantity: 1 }]
      ) { user_errors { message } }
    }`,
    { sku },
    "This couldn't be saved to your wish list. Try again."
  );
}

export async function DELETE(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const itemId = text(input.itemId);
  if (!itemId) return badRequest("Choose a product to remove.");
  return changeWishlist(
    req,
    `mutation RemoveProduct($listId: ID!, $itemId: ID!) {
      result: removeProductsFromWishlist(
        wishlistId: $listId
        wishlistItemsIds: [$itemId]
      ) { user_errors { message } }
    }`,
    { itemId },
    "This couldn't be removed. Try again."
  );
}

# nextjs-m2 — Headless storefront on Magento 2

Next.js 16 (App Router, React 19, Tailwind 4) storefront backed by the
Magento/Mage-OS instance running at `http://localhost:8090` (Luma sample data,
~2.000 products). Checkout is **delegated to the Magento storefront** — see
"Checkout fallback" below.

![Storefront home page with featured products from the Luma sample catalog](docs/screenshot-home.png)

## Run

Requires Node.js 20.19+, 22.13+ or 24+.

```bash
# 1. Have a Magento 2 / Mage-OS instance running with GraphQL enabled

# 2. Configure: edit .env.local if Magento isn't at http://localhost:8090
cp .env.example .env.local

# 3. Start the storefront
npm install
npm run dev
# → http://localhost:3000
```

## Architecture

```
Browser ──► Next.js :3000 ──GraphQL──► Magento :8090
                │
                └── /api/checkout ──► Magento storefront session ──► redirect :8090/checkout
```

- `lib/magento.ts` — GraphQL client. Note: this Magento exposes the older
  schema (`categories`, `products` only — no `product`/`category` queries;
  `swatch_data` has no `type` field; `ProductSortInput` is named
  `ProductAttributeSortInput`).
- `lib/cart.tsx` — client cart (React context + localStorage).
- `app/api/checkout/route.ts` — checkout fallback (see below).

## Customer accounts

- `/login` + `/register` — auth backed by the Magento customer account.
- Login creates a real Magento storefront session (`POST
  /customer/account/loginPost/`), so `PHPSESSID` on `localhost` is
  **authenticated**: the cart belongs to the customer, guest items merge on
  login, and checkout on `localhost:8090` runs under the account.
- `m2_customer` (non-HttpOnly, base64url JSON) holds display-only name info
  for the header.
- `/api/auth/logout` hits `GET /customer/account/logout/` then expires
  `PHPSESSID`/`m2_customer`.
- Registration uses the GraphQL `createCustomerV2` mutation (anonymous).

### Password reset

`/forgot-password` asks Magento to email a reset link, and `/reset-password`
sets the new password. Magento needs two things for this to work:

1. **Working outgoing email.** Without it the page still says "Check your
   email", on purpose: it never reveals which addresses have an account. The
   server log shows `Magento couldn't send a password reset email`.
2. **A link that points here.** The default email links to the Luma page. In
   the Magento admin, create a template from "Forgot Password" under
   *Marketing > Email Templates*, replace the button's `href` with the line
   below, and select the template under *Stores > Configuration > Customers >
   Customer Configuration > Password Options*.

```
https://YOUR-STOREFRONT/reset-password?token={{var customer.rp_token}}
```

## Checkout fallback

The Next.js cart lives in `localStorage`, invisible to Magento. To check out:

1. `POST /api/checkout` opens or resumes the Magento session server-side
   (`GET /checkout/cart/` to obtain `PHPSESSID` + session `form_key`).
2. If the Magento cart already holds exactly these items, it is used as is.
   Otherwise it is **emptied and refilled**, so going back and checking out
   again never doubles quantities or brings back removed items. Each item is added via Magento's own storefront controller
   `POST /checkout/cart/add/product/{entity_id}/` with `form_key`, `qty`, and
   `super_attribute[{attribute_id}]={value_index}` for configurable products.
   (The GraphQL configurable `uid` is base64 `configurable/{attrId}/{valueIdx}`
   — decoded in `lib/magento.ts`.)
3. The route verifies the cart via `/customer/section/load/?sections=cart`,
   then returns the session cookies as `Set-Cookie` plus the redirect URL.
   Cookies ignore ports, so `PHPSESSID` set on `localhost:3000` is also sent to
   `localhost:8090`.
4. The browser navigates to `http://localhost:8090/checkout/` — the stock
   Magento/Luma checkout with the items already in the guest cart.

## Pages

| Route | Description |
|---|---|
| `/` | Home: featured products per category |
| `/category/[urlKey]` | Category listing, paginated |
| `/product/[urlKey]` | PDP with configurable options (color/size) |
| `/cart` | Cart review → checkout via Magento |
| `/account` | Overview (all `/account` pages need sign-in) |
| `/account/orders`, `/account/orders/[number]` | Order history and details, buy again |
| `/account/addresses` | Add, edit and delete addresses |
| `/account/wishlist`, `/reviews`, `/downloads`, `/payment-methods` | The rest of the Magento account menu |
| `/account/details` | Name, email, password, newsletter |

## Rate limiting & abuse protection

In-app limits (`lib/rate-limit.ts`, in-memory, single instance):

- **Login**: 10 attempts / 5 min **per email**, counted before the upstream
  call so parallel requests can't slip past; only failed authentications
  keep the count — success resets it, upstream errors refund it. Trade-off:
  an attacker who knows an email can lock that account for up to 5 min.
- **Register**: 5 attempts / hour per email.
- **Checkout**: concurrency cap of 20 in-flight requests.

There is deliberately **no IP-based limiting in app code** — `X-Forwarded-For`
is client-controlled and no trusted proxy supplies a real client IP here.
Before exposing this publicly, put it behind an edge that does per-IP
limiting and doesn't expose the app port directly:

- **Vercel**: add per-IP rate limiting rules in Vercel Firewall for
  `/api/auth/*` and `/api/checkout`, with limits similar to the ones below.
- **nginx**: limit the API routes separately, so page assets aren't throttled:

```nginx
# inside http { }
limit_req_zone  $binary_remote_addr zone=auth:10m     rate=10r/m;
limit_req_zone  $binary_remote_addr zone=checkout:10m rate=10r/m;
limit_conn_zone $binary_remote_addr zone=perip:10m;

# inside server { }
limit_req_status  429;
limit_conn_status 429;

# The app needs both: Host for the CSRF origin check, X-Forwarded-Proto for
# Secure cookies. Locations inherit them unless they set their own headers.
proxy_set_header Host              $http_host;
proxy_set_header X-Forwarded-Proto $scheme;

location /api/auth/ {
    limit_req  zone=auth burst=5 nodelay;
    proxy_pass http://127.0.0.1:3000;
}

location = /api/checkout {
    limit_req  zone=checkout burst=3 nodelay;
    limit_conn perip 2;
    proxy_pass http://127.0.0.1:3000;
}

location / {
    proxy_pass http://127.0.0.1:3000;
}
```

`limit_conn perip 2` matters most: a request rate alone doesn't protect
checkout, because a 50-item cart holds its slot for several seconds. Without a
per-IP cap, one machine can occupy all 20 checkout slots and deny checkout to
everyone else.

The in-app counters live in process memory. Running more than one instance
(including on Vercel) needs a shared store such as Redis.

## Config

Copy [.env.example](.env.example) to `.env.local`:

| Variable | Used for |
|---|---|
| `MAGENTO_BASE_URL` | Server-side Magento calls and the checkout redirect |
| `MAGENTO_GRAPHQL_URL` | GraphQL endpoint |
| `NEXT_PUBLIC_MAGENTO_BASE_URL` | Product images and the CSP; set it before `npm run build` |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately, as
described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Not affiliated with Adobe, Magento or Vercel.

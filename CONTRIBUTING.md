# Contributing

Thanks for helping out. For larger changes, please open an issue first so we
can agree on the approach.

## Setup

Follow "Run" in the [README](README.md). You need a Magento 2 or Mage-OS
instance with GraphQL enabled; the Luma sample data is enough.

## Before opening a pull request

```bash
npm run lint
npm run build
```

`npm run build` also type-checks. If you touched the cart, login or checkout,
try the full flow against a real Magento instance, including a product with
options (color/size), and say so in the pull request.

## Please don't include

- `.env.local`, credentials, or customer data
- URLs of private Magento instances

Report security problems privately, as described in [SECURITY.md](SECURITY.md).

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).

# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Use GitHub's private
reporting instead: **Security** tab → **Report a vulnerability**.

Include the affected route or file, steps to reproduce, and the impact.

Vulnerabilities in Magento or Mage-OS itself should go to those projects.

## Before deploying

Read "Rate limiting & abuse protection" in the [README](README.md). The app
relies on a reverse proxy or edge firewall for per-IP limits and should not be
exposed to the internet without one.

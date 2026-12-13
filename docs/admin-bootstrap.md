# DukaanLink — Secure Super Admin Bootstrap Guide

DukaanLink **prohibits** public `super_admin` registration (`POST /api/v1/auth/register` rejects any role other than `retailer` or `wholesaler`) and **never** ships hardcoded admin accounts or fixed passwords.

## Provisioning the Initial Super Admin

1. Ensure `MONGODB_URI`, `JWT_SECRET`, and `MARKET_CONFIG_PATH` are configured in `apps/api/.env` or the host secret manager.
2. Supply one-time bootstrap environment variables in your shell (never commit them to Git):

   **PowerShell:**
   ```powershell
   $env:SUPER_ADMIN_EMAIL = "ops-admin@yourdomain.com"
   $env:SUPER_ADMIN_PASSWORD = "<strong-12+-char-password-with-Upper-lower-09>"
   $env:SUPER_ADMIN_NAME = "Operations Lead"
   $env:SUPER_ADMIN_PHONE = "+92-300-0000000"
   npm.cmd -w @dukaanlink/api run bootstrap:admin
   Remove-Item Env:SUPER_ADMIN_PASSWORD
   ```

   **Bash:**
   ```bash
   SUPER_ADMIN_EMAIL="ops-admin@yourdomain.com" \
   SUPER_ADMIN_PASSWORD="<strong-12+-char-password>" \
   SUPER_ADMIN_NAME="Operations Lead" \
   npm -w @dukaanlink/api run bootstrap:admin
   ```

## Security Guarantees

- Password must be at least **12 characters** and contain uppercase, lowercase, and numeric characters.
- Password is hashed with `bcryptjs` (12 salt rounds) before persistence.
- Script is **idempotent**: if an account with `SUPER_ADMIN_EMAIL` already exists, it exits cleanly without overwriting credentials or elevating an existing user.
- Rotate or unset `SUPER_ADMIN_PASSWORD` from the shell environment immediately after execution.

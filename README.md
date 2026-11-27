# Sports HQ — Vercel + Hostinger MySQL edition

This is a Node.js 24 app prepared for Vercel Functions with a centralized MySQL/MariaDB database. It preserves the first version's registration form, finance review, per-player verification/photo cards, separate card issuance staff, issue management, replacements, private tracking links, duplicate CNIC and transaction checks, sports capacity settings, audit logs and CSV summaries.

## Vercel setup
1. Create a **private GitHub repository** and upload the contents of this folder (package.json, server.mjs, api, public, vercel.json, README.md). Do not upload local data, .env files, secrets or node_modules.
2. Import that repository in Vercel; Framework Preset: Other; Node.js 24.x; output directory public. The included vercel.json configures the Node API rewrite and security headers.
3. Create a new database and database user in Hostinger hPanel. Enable remote access only for approved Vercel outbound IP addresses (Vercel static IPs may require a paid plan). Confirm Hostinger supports verified TLS for your database endpoint. Set the variables below in the Vercel project. Use separate preview and production databases. Never allow arbitrary internet access to sensitive data just to make a connection work.
4. Generate a stable 32-byte encryption key locally with:
   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```
   Store it in Vercel as a sensitive environment variable; do not commit it. Use a different key for each environment and securely back it up. Losing or changing the key without migration makes existing encrypted records unreadable.
5. Set **ADMIN_PASSWORD** to a unique, high-entropy password of at least 12 characters. During initial database creation the username admin is created and the password hashed; changing the environment value later does not reset the existing account. Never share credentials in chat or commit them.
6. Deploy a preview first. Use fictional participant records to test registration, staff role access, photo retrieval, finance approval, flagged issues, pass issuance and tracking; then deploy production only after privacy/security review.

### Environment variables
| Name | Value |
| --- | --- |
| DB_HOST | Hostinger remote database hostname (not localhost) |
| DB_PORT | 3306 normally |
| DB_NAME | Full database name |
| DB_USER | Full database username |
| DB_PASSWORD | Database password |
| DB_SSL_CA | Optional trusted PEM CA for database TLS; use only a provider-supplied CA |
| DATA_ENCRYPTION_KEY | Base64 32-byte key |
| ADMIN_PASSWORD | Initial admin's unique password |

The schema and sports configuration initialize automatically on first startup. The database user must have permission to create tables and perform application queries; the MySQL connection requires verified TLS. If your provider cannot provide a verifiable TLS endpoint, host the backend beside the database or use a managed database with TLS. Do not disable certificate verification. Snooker is disabled until the missing fee is configured. The signup screen will only accept available sports.

## Local development
Node.js 24+ is required. With no DB_HOST configured the app uses local SQLite for development only. For MySQL mode run npm ci first, then configure the environment variables. Vercel requires MySQL and will not fall back to local storage. The automated local tests do not require external dependencies.

PowerShell:
```powershell
$env:ADMIN_PASSWORD="replace-with-your-unique-password"
npm start
```
Open http://localhost:3000.
```sh
npm test
```

Public paths: /#register and /#track. Staff: /#staff. The Super Admin creates individual staff accounts. Finance reviews the receipt against bank records; Desk 1 verifies or flags each player; Desk 2 issues a uniquely numbered physical card only if payment is verified and no unresolved issues block issuance.

## Data and uploads
- Each participant's photo and the payment receipt are resized/re-encoded in the browser before upload. The JSON payload is capped at 4 MiB to stay below Vercel's default 4.5 MB function payload ceiling. Images are served through authenticated access checks; never public links.
- CNIC, phone and image bytes are encrypted with AES-256-GCM. CNIC duplicate checks use keyed fingerprints. Passwords are salted scrypt hashes. Session/tracking tokens are hashed in the database; cookies are secure on Vercel.
- The database must be persistent and external; Vercel's local filesystem is not used for application data.
- Physical card issuance uses a transaction and unique active-card/serial constraints. Desk dashboards refresh after actions or manually.
- New features not yet implemented: real-time subscriptions, QR scanning, SMS/WhatsApp notifications, distributed rate limiting, 2FA, automatic backups, advanced staff/sport assignment, inventory counts, correction requests and tournament fixtures. Payment reconciliation is manual, not a gateway integration.
- Local integration tests exercise the business workflow and encrypted image retrieval. The local SQLite integration suite passed. The MySQL adapter, schema and credentials still need testing against an actual Hostinger MySQL/MariaDB instance; no database credentials were available. A live preview smoke test is required before production. No account or database was provisioned.
- This is a new MySQL schema. Existing data from another database is not transferred automatically. A deliberate migration is required if registrations already exist.
- Do not collect real CNICs or receipts until review and load testing, distributed authentication throttling, backups and recovery, upload scanning, access policies and data retention/deletion have been finalized.

## Troubleshooting
If the app displays a database configuration error, open Vercel Runtime Logs and check the named missing variable or connection error. Redeploy after changing variables. A MySQL connection timeout often indicates a hostname, remote IP allowlist, port, or firewall issue. Remove old database integration variables/connection from Vercel only when no other app needs them. The application no longer requires or imports the earlier cloud SQLite driver.

# Deploy JantaNet on Render

The repository includes a Render Blueprint at `render.yaml`. It creates a Node web service and deploys from the `main` branch.

## Required before first deploy

1. Create a MongoDB Atlas cluster and a database user with a strong password.
2. In Atlas Network Access, allow only the outbound IP ranges supported by your hosting plan where possible. Avoid a permanent `0.0.0.0/0` rule.
3. In Atlas, open **Connect → Drivers** and copy the Node.js connection string. Ensure the database name `jantanet` appears after the cluster hostname and before the query string.
4. In the Render web service environment, set `DATABASE_URL` to the complete MongoDB Atlas SRV URI. Keep credentials private and never commit this value.
5. Confirm `NEXT_PUBLIC_APP_URL` matches the actual public Render service URL.
6. Deploy and verify the database health endpoint, registration, login and core social routes in a private staging environment.

Example URI shape (replace placeholders; do not use this example as a real credential):

```text
mongodb+srv://DB_USER:ENCODED_PASSWORD@cluster0.example.mongodb.net/jantanet?retryWrites=true&w=majority
```

The database path `/jantanet` is required. A URI ending in `.mongodb.net/?retryWrites=...` has no database name and causes Prisma error P1013. Percent-encode reserved URL characters in the password.

## Render settings

- Runtime: Node
- Node version: 20+ (the package requires Node >=20.9)
- Build: `npm install --include=dev && npm run db:generate && npm run build`
- Start: `npm run db:deploy && npm start`
- Health check: `/api/health`
- Required secret: `DATABASE_URL`

The start command validates the MongoDB URL without printing credentials, then runs Prisma `db push` before starting Next.js. The repository currently has no npm lockfile, so the blueprint uses `npm install --include=dev` rather than `npm ci`. Add and commit a lockfile before adopting immutable/reproducible installs.

## Password recovery email

Configure these private Render environment variables before enabling password recovery:
- `RESEND_API_KEY`: API key for the Resend email service.
- `EMAIL_FROM`: a verified sender address/domain in Resend (for example, `JantaNet <no-reply@your-verified-domain>`).
- `NEXT_PUBLIC_APP_URL`: the public HTTPS origin used to construct reset links.

The recovery endpoint stores only a SHA-256 hash of a cryptographically random, single-use token. Links expire after 30 minutes. Password changes invalidate all existing sessions. Never place the email API key in client-side variables or commit it.

## First administrator

Only after the database is connected and the schema sync has completed, set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (14+ characters) and optionally `SEED_ADMIN_NAME` as private environment variables, then run `npm run db:seed` once from a secure environment. Do not add a public admin-registration endpoint and do not leave the seed password configured longer than needed.

## Launch limitations

This is an early-stage foundation, not a public-launch-ready social platform. Before opening registration broadly, implement email verification and password recovery, distributed rate limits/bot protection, automated auth tests, security headers and independent security review. Configure Atlas backups and test restoration. Messaging, media uploads, moderation, realtime notifications, payments, creator tools and cloud storage are not implemented.

The health endpoint pings MongoDB and returns HTTP 503 when the database is unreachable. A successful GitHub build does not prove the production Atlas connection is configured. Free Render services may sleep and have limited resources; choose suitable hosting and database plans for production reliability.

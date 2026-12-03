# JantaNet

**Connect • Chat • Share • Earn**

JantaNet is a modular, privacy-first digital community platform. The project is being delivered in phases; the current build contains the identity foundation, community features and an evolving private/group messaging system. It is not yet a fully featured or security-reviewed public social network.

## Current implementation

- Next.js App Router, React and TypeScript.
- Responsive public landing page, design system, SEO metadata, sitemap and robots rules.
- Email/password registration and login, server-side opaque sessions, logout, current-user endpoint, profile update API and protected profile page.
- MongoDB via Prisma. The production health endpoint checks MongoDB connectivity and reports a degraded status when the database cannot be reached.
- Feed: authenticated post creation, likes and paginated listing.
- Community: public groups, pages, polls and events, including membership/following, voting and attendance APIs.
- Private and group messaging with persisted conversations, membership-checked message history and sending.
- Direct-message access is gated by an accepted friendship. Users can send and accept/decline friend requests.
- Chat controls include message edit/delete by the sender, emoji reactions, typing indicators, delivery/read receipts and conversation notifications.
- Group chat creator/admin roles and admin-only member removal.
- Online/last-seen indicators while a user is active on the chat page.

## Messaging limitations

- Realtime updates use the application's current in-process transport; this is not yet a horizontally scalable realtime architecture and does not guarantee delivery while clients are disconnected.
- Presence reflects activity while the chat page is open, not device-wide presence.
- Attachments, voice/video calls, push notifications and end-to-end encryption are not implemented. Do not describe chats as end-to-end encrypted.
- Live two-account testing on the deployed Render service is still required before treating the messaging flows as production verified.

## Database and deployment

JantaNet uses MongoDB Atlas with a database named `jantanet`. Configure the complete MongoDB SRV URI as the private `DATABASE_URL` environment variable in Render; the URI must include `/jantanet` before the query string. See [MongoDB setup](docs/MONGODB_SETUP.md) and [Render deployment](docs/RENDER_DEPLOYMENT.md).

The Render Blueprint deploys the `main` branch, runs Prisma Client generation and the production build, then syncs the Prisma schema before starting the app. The `/api/health` endpoint is the deployment health check. A successful GitHub build does not prove that Render has deployed successfully or that its production database credentials are valid.

## Production launch gates

Do not open registration broadly until all of the following have been verified:

- Production Render health endpoint reports MongoDB connected.
- Email verification and secure password recovery are configured and tested.
- Distributed registration/login rate limits and bot protection are enabled.
- Authentication, authorization and social/messaging routes have automated tests.
- Security headers, dependency/secret scanning and an independent security review are completed.
- MongoDB backups and a restore drill are configured and verified.
- Two-account friend request, acceptance, messaging, group admin and mobile UI flows pass on the deployed service.

Password recovery code is present on a separate feature branch/PR until it has passed validation and the required Resend sender configuration is available. Do not assume it is active in production.

## Planned phases

1. **Foundation and identity** — app scaffold, design system, SEO, health checks, registration, login, sessions and profiles.
2. **Social core** — feed, posts, reactions, comments, follows, profiles, pages, groups, polls and events.
3. **Messaging** — private/group conversations, accepted-friend gating, message controls, receipts, typing, presence and notifications; scalable transport, attachments and calls remain future work.
4. **Communities and business** — richer moderation, channels, business pages, CRM/leads and marketplace foundations.
5. **Creator economy** — media publishing, creator studio, subscriptions, tips, memberships and analytics.
6. **Cloud and AI** — storage quotas, sharing, backups and consent-based assistant/search/recommendations with cost controls.
7. **Payments and monetization** — compliant payment-provider integration, ledger/reconciliation and subscriptions.
8. **Scale and governance** — observability, security testing, accessibility, localization, performance and disaster recovery.

## Local development

1. Install Node.js 20.9 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your MongoDB Atlas URI using the `jantanet` database.
4. Run `npm run db:generate` and `npm run db:deploy`.
5. Run `npm run dev`.

Useful commands: `npm run db:generate`, `npm run db:deploy`, `npm run db:seed`, `npm run typecheck`, `npm run lint`, `npm run build`.

## First administrator

Set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (at least 14 characters) and optionally `SEED_ADMIN_NAME` in a private environment, then run `npm run db:seed` once. Never commit these values or expose admin seeding as a public endpoint.

## Security boundaries

- Public registration always creates a USER role.
- Sessions store only a hash of a cryptographically random token.
- Payment custody, end-to-end encrypted chat, large-scale video and billion-user capacity are not claimed as implemented.
- Never commit credentials, OTPs, access tokens, private keys or production user data.

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md) and [MongoDB setup](docs/MONGODB_SETUP.md).

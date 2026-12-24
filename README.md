This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Enquiry submission

The customer form submits a JSON `POST` request to `/api/enquiries` with `name`,
`mobile` (10 digits), `email`, `service`, `pickup`, `destination`, and
`description`.
Supported service values are `Home Shifting`, `Office Relocation`, and
`Vehicle Transportation`.

The API validates the request, saves the customer and lead, and invokes the
existing provider allocation logic. A saved enquiry may have `ASSIGNED` or
`PENDING` status. If saving succeeds but allocation errors, the response
includes the enquiry reference so the saved lead can be investigated.

## Environment setup

Copy `.env.example` to `.env.local` for local development:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
SESSION_SECRET="replace-with-a-long-random-secret"
PROVIDER_BOOTSTRAP_PASSWORD="replace-with-a-password-at-least-12-characters"
```

For Neon, set `DATABASE_URL` to the pooled connection string for app traffic and
`DIRECT_URL` to the direct connection string for Prisma migrations. `DIRECT_URL`
is optional for local databases that don't provide separate endpoints.

Generate and deploy the database schema:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run prisma:seed-passwords
npm test
npm run lint
npm run build
```

The password seeding script assigns the first provider account the `ADMIN`
role and applies `PROVIDER_BOOTSTRAP_PASSWORD` to all provider accounts.

## Deployment

For a Vercel deployment:

1. Import the repository as a Next.js project.
2. Configure `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, and
   `PROVIDER_BOOTSTRAP_PASSWORD` as environment variables.
3. Set the build command to `npm run build`.
4. Run `npm run prisma:migrate` once against the hosted database.
5. Run `npm run prisma:seed` once to create the initial services, providers, and
   service mappings.
6. Run `npm run prisma:seed-passwords` once to initialize provider passwords.
7. Verify `/api/health` returns a successful response.

Do not commit real database credentials or session secrets. Use
environment-specific secret storage in the hosting provider.

## Notification and payment integrations

Configure these environment variables to enable external integrations:

- `RESEND_API_KEY` and `MAIL_FROM` enable Resend email notifications.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM` enable Twilio SMS.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and
  `RAZORPAY_WEBHOOK_SECRET` enable Razorpay billing.

When a key is missing, notification messages are recorded as `SKIPPED`
instead of failing enquiry submission. Billing order and webhook endpoints
return a configuration error until Razorpay credentials are supplied.

## Assignment API routes

### Customer enquiries

- `GET /request-service` - public enquiry form
- `POST /api/enquiries` - create a validated enquiry

An enquiry is unique by `Customer.mobile + Lead.serviceId`. The database enforces
this in addition to API validation, so simultaneous requests cannot create
duplicate leads for the same mobile number and service.

### Provider dashboard

- `GET /dashboard` - common testing dashboard with all providers
- `GET /api/dashboard` - database-backed dashboard data

The dashboard polls every 15 seconds. Provider authentication remains available
through `/login`; admin management is available under `/admin`.

### Subscription workflow

- `POST /api/subscribe` - create a pending provider subscription payment
- `POST /api/webhook/payment-success` - activate a provider after signed confirmation
- `POST /api/webhook/payment-failed` - mark a subscription payment failed

Payment webhooks require `PAYMENT_WEBHOOK_SECRET`. The supported authentication
methods are:

- `x-payment-secret: <PAYMENT_WEBHOOK_SECRET>`
- `x-payment-signature: <HMAC-SHA256 of the raw JSON body>`

Each processed event has a unique `eventKey`. Repeated success events are recorded
and ignored without resetting the monthly quota twice.

### Testing panel

- `GET /test-tools` - protected admin testing panel
- `GET /api/test-tools` - provider quotas, pending leads and failed notifications
- `POST /api/test-tools` - generate leads, simulate payments or retry pending work

Test tools require an authenticated `ADMIN` provider session.

## Database design

PostgreSQL stores customers, services, providers, leads, assignments, monthly usage,
allocation cursors, notification logs, payments and payment event history.

Key concurrency protections:

- Read-committed allocation transactions guarded by explicit lead, cursor and monthly-usage row locks
- Bounded retry with backoff for transient serialization/deadlock conflicts
- Lead and allocation-cursor row locks
- Atomic monthly usage increments
- Unique provider assignment per lead/provider
- Unique lead per customer/service
- Unique customer mobile number
- Unique provider/month/year usage row

Lead allocation is retried transactionally and remains idempotent. A failed
allocation records a reason and attempted timestamp on the lead.

## Notification recovery

Notification attempts are stored in `NotificationLog`. Failed or skipped attempts
can be retried through the testing panel or API. Retrying a notification never
creates or updates lead assignments.

## Installation summary

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run provider-passwords
npm run dev
```

## Provider dashboard

Open `/dashboard` to view provider services, monthly quota usage, and paginated
received leads. The page polls `/api/dashboard` every 15 seconds. Search uses
customer name/mobile and lead location/description; the service filter narrows
the received-lead list. The displayed city is the lead's pickup location.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

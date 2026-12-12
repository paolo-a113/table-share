# Publish Table Share on Cloudflare

This publishes the app and a persistent database in your Cloudflare account. Your Mac can be turned off afterward. You need a Cloudflare account and Node.js 22.13 or later. Run these commands in the macOS Terminal app.

## 1. Sign in and create the database (once)

```sh
cd /Users/paolo/table-share
npx wrangler login
npx wrangler d1 create table-share
```

Approve the browser login. The second command prints a `database_id`; copy that ID for the next step. If you already created this database, use `npx wrangler d1 list` to find its ID instead of creating it again.

## 2. Build and configure

```sh
npm run build
node scripts/prepare-public-deploy.mjs YOUR_D1_DATABASE_ID
```

Replace `YOUR_D1_DATABASE_ID` with the actual ID, without angle brackets. The helper creates a separate deployment configuration without changing the local preview or Sites configuration. Run it again after each build.

## 3. Initialize the hosted database and publish

```sh
npx wrangler d1 migrations apply DB --remote --config dist/server/wrangler.public.json
npx wrangler deploy --config dist/server/wrangler.public.json
```

Confirm applying the database migrations if prompted. Wrangler prints the public HTTPS address, typically `https://table-share.YOUR-SUBDOMAIN.workers.dev`. Follow any first-time Workers subdomain setup prompt.

Open the printed address on your phone and create a new table there. Its QR code will point to the hosted address. Local test tables and browser organizer credentials are not transferred. Create the table on the browser/device you want to use as organizer.

## 4. Check the real experience

Create a small test bill with two people, open its invite on a second device, claim an item, and check that both devices update. Finalize the table and verify the Venmo button appears. Reopen it from Manage table to allow edits again.

## Future updates

Repeat steps 2 and 3 using the same database ID. Existing hosted tables remain in the database. Do not create a new database for each update.

Deployment has not yet been completed or verified against a live Cloudflare account. Account quotas and billing depend on your Cloudflare plan.

Official references: [Workers deployment](https://developers.cloudflare.com/workers/wrangler/commands/#deploy), [D1 setup](https://developers.cloudflare.com/d1/get-started/), [D1 migrations](https://developers.cloudflare.com/d1/wrangler-commands/#migrations-apply).

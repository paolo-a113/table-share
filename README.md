# Table Share

Mobile bill splitting app: browser receipt OCR, editable bill review, persistent shared table sessions, QR invite, individual dish claims, matrix view, cent-exact allocation, proportional tax and tip, and optional USD Venmo links.

## Run locally

- Install dependencies: `npm run install:ci`.
- Start the app: `npm run dev`.
- D1 schema lives in `db/schema.ts`; the generated schema migration is in `drizzle/0000_tearful_obadiah_stane.sql`.
- Hosted deployments apply the migration through Sites. The current local preview database has already been initialized for development.

## Workflow

1. Photograph a receipt or add dishes manually.
2. Review the names, prices, currency, tax, and tip. Enter an optional Venmo recipient.
3. Enter your own name and optionally list the other guests. Create the table; the organizer is automatically signed in and can select their dishes immediately. Use Invite table to share its QR code or link.
4. Each guest taps their named avatar or adds their name if not listed, then selects their dishes. Shared dishes split equally. Listed seats can be joined once; the same browser remembers the guest identity for return visits.
5. Review each person's total after everyone is done. USD bills with a Venmo username can open a prefilled payment request, or copy the amount and open the recipient's profile.

The scanner runs Tesseract in the browser. Its first scan downloads OCR assets, so it requires an internet connection. Receipt recognition is approximate and reviewed before sharing. No receipt image is uploaded to the app database. Structured bills, guests, and claims use D1. Browser storage retains only a guest's session credential; it is not the authoritative bill store.

Venmo payment completion happens outside this app and is not verified. Prefilled links require Venmo on the device and should be tested on real iPhone and Android devices. A copy-amount/profile fallback is included.

Guests see all table selections and can change only their own. Table links use unguessable IDs. The app has no table directory or guest account requirement. Selections poll every two seconds. Bill editing is available before creating a shared table.

## Validation completed

- TypeScript check passed.
- Production build passed.
- 1,000 randomized allocation checks: totals plus unclaimed amounts always equal the full bill.
- Receipt text parser checked for items, tax, tip, and receipt total.
- Local API integration: table creation, two guests, shared dish, repeat claim, unauthorized claim rejection, and unclaim.
- Phone viewport visually inspected at 390 x 844.

## Publishing status

A Sites project is registered and set to public for guest QR access. No version has been deployed. Source publishing was blocked by execution permissions: terminal stdin submission was rejected, and the alternate persistent Node runtime could not access the source hosting service. The site manifest retains the existing project ID; reuse it rather than registering a second project. Credentials must be obtained afresh and passed privately to the standard site-workflow helper.

## Organizer management
New tables persist an organizer credential on the creator’s browser. Manage table edits the title, Venmo link, tax, tip, items, and guest roster. Existing selections are retained for unchanged IDs. Removed dishes or people have their claims removed in the same database batch. Organizer authorization is checked server-side. Earlier preview tables lack a saved organizer credential and require a new table to use management.

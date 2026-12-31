# Progress

## Done
- Phase 1: project setup, data models, seed, sign-in, owner setup script.
- Phase 2: block registry, page renderer, Home with all sections.
- Phase 3: product, cart, checkout, test/Razorpay/Stripe payments, orders, tracking, account, search, sitemap.
- Cosmic hero from the client's reference image (moon, nebulae, orbit rings, original logo).

- Glass navbar with the original emblem and wordmark; moon kept clear of it; thicker metallic orbit rings.
- Phase 4: site editor at /admin/site (text, pictures, blocks, pages, themes, settings, preview, publish,
  version history, sharing), with its own sign-in.
- Blue and violet carried through the whole store, drifting clouds, compact footer with email sign-up.
- Sharper shirt pictures on transparent backgrounds; shirt turn and shorts lettering fixed.
- Scroll animations run on phones and tablets too.
- 12 browser tests (buying and editing) pass on the development server.
- Admin panel: product search and bulk changes, inventory with SKUs, colours, own categories, partial refunds,
  order timeline, customer pages with notes, reports, downloads, password change. Runs on MySQL.

## Next
1. Animation polish.
2. Full testing on a production build, README.md, OWNER-GUIDE.md, LAUNCH.md, .env.example.

## Known problems and gaps
- Side navigation mode can be chosen in Settings but the store still shows top navigation.
- The navbar was built from the written brief; its reference picture has not been received.
- Vercel Blob uploads are written but not tried with a real token. Local uploads work.
- Razorpay and Stripe have not been tried with real test keys.
- Repeated-webhook and valid-signature cases have no tests yet.
- Lint has not been run. The tests have not been run on a production build yet.
- Product photos come from small source pictures (the running shirt and the Craft back view most of all).
  Enlarging them does not add detail: original high-resolution photos are needed for true HD.
- The emblem inside the hero logo cannot rotate: the logo is one flat picture.
- On phones the "Clothing Co." lettering inside the logo is very small.

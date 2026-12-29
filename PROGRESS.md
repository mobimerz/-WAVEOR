# Progress

## Done
- Phase 1: project setup, data models, seed, sign-in, owner setup script.
- Phase 2: block registry, page renderer, Home with all sections.
- Phase 3: product, cart, checkout, test/Razorpay/Stripe payments, orders, tracking, account, search, sitemap.
- Cosmic hero from the client's reference image (moon, nebulae, orbit rings, original logo).

Checked: type check passes, production build passes, 4 browser purchase tests pass
(paid order reduces stock by one; failed and cancelled keep the cart; browser prices and unsigned webhooks refused).

## Next
1. Site editor at /admin/site.
2. Products, orders, customers, discounts, settings; /admin sign-in.
3. Animation polish.
4. Full testing, README.md, OWNER-GUIDE.md, LAUNCH.md, .env.example.

## Known problems and gaps
- No admin panel yet, so nothing can be edited from the browser.
- Local image uploads and Vercel Blob uploads are not built yet.
- Razorpay and Stripe have not been tried with real test keys.
- Repeated-webhook and valid-signature cases have no tests yet.
- Lint has not been run.
- The emblem inside the logo cannot rotate: the logo is one flat picture. Separate rings turn around it.
- On phones the "Clothing Co." lettering inside the logo is very small. A layered or vector logo would fix both.
- Screenshots of the whole home page need retaking after the new hero.

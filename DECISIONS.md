# Decisions

1. Product photos were captured from the client's live site; no `client-assets` folder existed.
2. Cache Components is turned off. Every store page reads published content per request, so changes show as soon as the owner publishes.
3. Prices are 10.00 USD demo prices. Live payment keys are refused while a product still has a demo price.
4. Seeded stock is 10 per size. It is placeholder stock the owner must correct.
5. Admin and shoppers share one sign-in system; `/admin` has its own sign-in screen and every admin request checks the role on the server.
6. Test Payment works only on a local address and never on Vercel.
7. "Shirt 3" is seeded as a draft. The sheet prints "Undefined 001", but the site gives it no name.
8. Short 2, Short 3, Hoodie 1 to 3 and Pant 1 are empty placeholders on the live site, so no products were created for them.
9. Christmas is a hidden page plus a Home section that can be removed or added again.
10. Fonts ship with the app, so builds do not depend on a font service.

11. Cosmic hero (client's reference image). Purple and electric blue are used in the hero only, on the client's
    direct request, although the first brief ruled them out. The sky is painted by `store/scripts/cosmos.py`
    (no stock or licensed imagery). The rings are SVG and CSS, which replaced the earlier 3D star and removed
    three heavy libraries. The logo is the client's own artwork with its black backing made transparent.
12. Navbar. A floating glass capsule with violet light on the left and blue on the right, on every page, using
    the emblem and wordmark cut from the original logo file (never typed text).
13. Database. MySQL/MariaDB through `DATABASE_URL`, so everything stays on Hostinger. It replaced MongoDB on the
    owner's request. Tables are made on first start. On a Windows computer with XAMPP, `npm run dev` and
    `npm start` run their own local database when `DATABASE_URL` is empty.
14. Uploaded pictures are stored in the database (`store_files`), because a hosting folder can be emptied on each
    release. Pictures still in the old `.data/uploads` folder move over the first time they are shown.
15. A colour is part of the size key ("adults-M~black"), so cart, stock and orders needed no new concept.
16. Reports count days in UTC and leave out practice orders once live payment keys are in use.
17. Not built on purpose: gift cards, reviews, abandoned-cart emails, automatic discounts, several warehouses.

# Encore Danse

A multilingual static demonstration storefront. Use fictional details only.

## Local release candidate

Run these commands from the repository root with Python 3.9 or later.

```sh
python3 tests/check_catalogue.py
python3 tests/check_languages.py
python3 tests/check_release.py
python3 release.py
python3 release.py --check
```

Run `node tests/check_demo.mjs` with Node 24+ for the offline checkout and recovery checks.
Build again after each source change. Wrangler's assets directory is the generated
`dist/` directory. Only the files explicitly listed in `release.py` are copied there.
Review changes to the public list whenever photos, locales or modules change.
The builder validates source dependencies and stages in a fresh temporary directory.
It refuses symlinks or unexpected entries in the destination. Inspect and move
unexpected files out of the generated directory before rebuilding. The read-only
`--check` compares the package with current sources, including response headers.
Wrangler builds the package from source and verifies it on every deployment.
Keep this step enabled so fresh checkouts work without a committed dist directory.

For a quick layout preview run `python3 -m http.server 8193 --bind 127.0.0.1 --directory dist`
and open [the storefront](http://127.0.0.1:8193/). Python's static server ignores
`_headers`. For security QA use a local preview that applies every header in the
`/*` block. Check language switching, story navigation, direct product links,
zoom, bag editing, both rates, simulated payment and receipt reload. Confirm no
policy violations, third-party requests or order submissions.

The policy permits the existing inline CSS and a single reviewed inline startup
script by SHA-256 hash. If that script changes, review its contents before updating
the hash in `_headers`. Keep the script restriction and the noindex directives.
Building and checking the local package do not publish it. Obtain explicit founder
approval for each push or release. Check the effective public headers after an
approved deployment.

## Catalogue and routing

[The JSON feed](http://127.0.0.1:8193/catalogue.json) is also the storefront's source of truth.
Run `python3 tests/check_catalogue.py` to validate identity, stock, images and editorial coverage.

- Schema 1.0 uses merchant ID `encore-danse`, mode `test`, French copy and numeric EUR major units.
- Upsert products by `id`, variants by `variants[].id`. Each sellable size has a unique SKU, colour and integer inventory. Prices and currency are inherited from the product. Zero stock disables that size.
- Preserve IDs, SKUs and slugs when changing content. The absolute canonical and image URLs use encoredanse.com. In local tests substitute the preview origin. The public domain does not serve these changes until publication.
- Product URLs use `/?produit=robe-les-bains` so static hosts can handle reloads without rewrites. The editorial routes are `/#femme` and `/#homme`. Prefix either category with `collection-` to skip to the shop. Each product's `scenes` array maps to zero-based chapter positions in its own story. The first is the default.
- Photography is reused from the campaign. Small JPEG copies in `commerce/thumbs` use the product ID and the role (model or product). For new pieces export at 192 and 268 pixels wide respectively. Run `python3 tests/export_models.py` on macOS to rebuild the 480 and 768 pixel delivery copies from the original 2:3 model photos. The originals remain untouched. Direct links defer the cover, alternate views and hidden scenes. Zoom uses the original garment photo.
- The storefront validates the test feed before loading the bag. A failed, incomplete or stalled response offers an in-place retry after at most eight seconds per request. A missing product instead links to both collections. Run `python3 tests/preview_failures.py` for the isolated loopback preview on port 8215. Open a product, add a size, reload and retry through HTTP 503, malformed data and a stalled response. The fourth attempt restores the original product and bag.

## Languages

French is the default. The native language menu also offers English (UK), German, Spanish (Spain) and Portuguese (Portugal). The choice is stored as `encore.language` in the browser. Prices remain in EUR. The language changes in place, keeping the URL, selected variant, bag and checkout form intact.

Femme, Homme, La Collection, La maison and the chapter titles stay in French in every language. Define these names only in the French dictionary. Other dictionaries inherit them and translate the surrounding actions and shopping instructions.

Full product names come exclusively from `catalogue.json` and stay in French. Translations in `commerce/locales` use the same product IDs. When adding a product, translate only its colour, description, materials, fit and care in each non-French dictionary. Check all five languages with `python3 tests/check_languages.py`.

## Commerce boundary

`commerce/catalogue.js` normalises the feed for the current host. `commerce/bag.js` persists only variant IDs and quantities to local storage, checks stock and synchronises tabs. `commerce/checkout.js` provides shipping options, a quote and a test-only submit/receipt adapter. It makes no order requests. Receipts omit guest details and live in session storage. The UI lives in the view modules, collection, pages and store router.

When connecting Meteore, replace these adapters. Revalidate variant IDs, stock, shipping and prices on the server before accepting an order. Keep the demo isolated from live payment and fulfilment. Catalogue specifications, fit measurements, stock, service terms and shipping rates are illustrative.

## Availability and delivery

Sold-out sizes offer an on-site alert. `commerce/restock.js` saves variant IDs under `encore.restock.v1` in the current browser. On a subsequent page load with replenished catalogue stock, a notice links to the product with the watched size selected. Opening or dismissing it clears that alert. The demo has no background email or push delivery.

The demo accepts manually entered fictional details or fills an editable example. Shipping fields support browser autofill. When live lookup is unavailable, typing two characters in the street field searches 24 fictional examples by street, town or postcode. Each of the eight destinations has three examples. Try Madrid, 28010 or Último Baile. Postcode checks cover format only. Delivery estimates count weekdays excluding 25–26 December and 1 January. These are demo dates without carrier cutoffs or regional holiday calendars. Select by touch or with the arrow keys and Enter. When enabled, the street field suggests Geoapify results after four characters. Uncheck the visible suggestion control before typing to keep the address local. Pasting a complete address such as “18 Example Way, London NW1 6XE, UK” is parsed in the browser. The release includes the local parser in `commerce/address.js`. The dormant Photon adapter and its search UI stay outside the package. A content security policy restricts connections to the current origin and blocks native form submission. Manual entries, contact fields and order data stay local and guest details are excluded from receipts. Only the optional search query and language are sent to the address endpoint. Delivery covers the eight configured demo destinations including the United Kingdom, with illustrative euro rates.

## Manual smoke test

Open a story, select its centre portrait, check the guide, change product and use Back. Refresh a direct link. Change size and quantity in the bag, refresh, remove the last item and add again. Try both delivery rates, submit a test order and reload the receipt. Confirm the bag is empty. Repeat on a narrow phone and desktop. The document and static host headers request no indexing. This is not access control.


## End-to-end checkout checks

With Chrome and Playwright installed, run the local release preview above, then
run `node tests/check_checkout.cjs http://127.0.0.1:8193`. The test uses disposable
browser contexts, fictional addresses and loopback GETs only. It exercises both
rates in all eight destinations, checks manual correction, reopens the bag,
reloads the confirmation and verifies that guest details stay out of storage.

## Google Places trial (offline)

Run `node tests/check_places.mjs` to exercise the server-side adapter with simulated
responses. It is intentionally outside the public file set. No checkout route calls
it and no credential is bundled. The eight-search request guard per instance
is not an account spending limit.

Before a live trial, confirm the approved billing-enabled project, restrict a
server-side key to Places API (New), and set enforceable aggregate request limits
for autocomplete and details. Use a short-lived session per search, debounce input,
discard stale responses and retain manual entry. Do not log addresses or secrets.
Review Google Maps attribution and privacy terms before displaying predictions.

## Geoapify trial

Run `node tests/check_geoapify.mjs` for offline checks. The optional private
`--live` mode reads GEOAPIFY_API_KEY from the server environment and requests
one fixed public landmark per country from Geoapify’s EU endpoint. Keep the
key out of the repository, browser and logs. The script prints counts only.
An incomplete landmark result needs manual review and does not establish
delivery coverage. The checkout still uses local examples. No production
lookup or change to the Google adapter is part of this test.

## Optional checkout address search

The Cloudflare Worker in `server/worker.mjs` serves only `/api/address`.
GET returns feature availability. A same-origin JSON POST accepts only query
and language. Search defaults on for a fresh empty field with a visible opt-out. It excludes browser autofill, sample
addresses, manual entry and payment. Geoapify receives search text via its EU
endpoint. Avoid private information in the search box. Results are suggestions,
not proof of delivery. The browser does not persist lookup responses.

Search stays off until the Worker secret `GEOAPIFY_API_KEY` is configured.
The release sets `ADDRESS_SEARCH=enabled` in wrangler.toml.
The ADDRESS_LIMIT binding permits 20 requests per minute per IP
at each Cloudflare location. It is not a global daily quota. Monitor usage
during testing and remove the enable flag to fall back to local examples.
Do not log request bodies, upstream URLs or secrets. No secrets belong in Git.

Run `python3 release.py`, then `node tests/check_worker.mjs`. For a fully local
browser run, start `node tests/preview_checkout.mjs`. In another terminal run
`node tests/check_lookup.cjs` and `node tests/check_checkout.cjs http://127.0.0.1:18368`.
The loopback server uses the same handler with a synthetic provider and limiter.
It never uses live credentials. Verify the Cloudflare bindings and real provider
responses separately before exposing search to visitors.

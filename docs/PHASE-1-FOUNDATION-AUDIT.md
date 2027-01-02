# Phase 1 — Foundation and Existing-Code Audit

**Project:** Echo Grid  
**Repository:** https://github.com/MikkyPrestige/echo-grid  
**Audited branch:** `main`  
**Audited commit:** `7775bde6b17dfd16ad1cf52dc53b8bd931ab4b34`  
**Audit date:** 2 January 2027  
**Production URL:** https://echo-grid.pages.dev/  
**Hosting:** Cloudflare Pages  
**Status:** Phase 1 complete. Repository/source inspection, Cloudflare Pages dashboard configuration and the agreed owner-run production smoke checks are recorded below. Known product defects and checks outside the Phase 1 smoke-test scope remain explicitly identified; no application code was changed.

---

## 1. Executive summary

Echo Grid is a small static web application with a Cloudflare Pages Function. It currently uses vanilla HTML, CSS and JavaScript, with RSSHub as the upstream provider for X profile feeds. Custom RSS URLs are fetched through the same API function.

The codebase is intentionally minimal and has no application framework, package manifest, dependency lockfile, build tool, automated test suite or checked-in Cloudflare configuration file. The README describes a Git-connected Cloudflare Pages deployment with the static output in `public/` and the Pages Function in the repository-root `functions/` directory.

The repository inspection confirms that the main improvement-plan findings are grounded in the current source. In particular, the current application does not yet implement the newly documented version-1 URL contract. Existing paths and query parameters are still the only URL formats implemented in code.

**No application code was changed during this audit.** This document records the source-level baseline, owner-verified production results and the known issues handed to later implementation phases.

---

## 2. Repository and project structure

The audited `main` tree contains:

```text
.
├── .gitignore
├── Readme.md
├── docs/
│   └── PRODUCT-IMPROVEMENT-PLAN.md
├── functions/
│   └── api/
│       └── rss.js
└── public/
    ├── index.html
    ├── script.js
    └── styles.css
```

The recursive Git tree contains no additional project files.

### Confirmed absences

The repository currently has no:

- `package.json` or package-manager lockfile.
- Framework or bundler configuration.
- `wrangler.toml` or `wrangler.json` configuration.
- Checked-in `_routes.json`.
- GitHub Actions workflow or other checked-in CI configuration.
- Automated test files or test-runner configuration.
- Linter, formatter or type-checker configuration.

The `.gitignore` excludes `node_modules`, `.vercel`, `.env` and `.dev.vars*`. The README refers to `.dev.vars` as an optional local environment file, but no such file is committed. This is appropriate for keeping local environment values out of Git.

**Implication:** The project can retain its no-build, no-dependency approach. Phase 1 should not introduce tooling merely for appearance. A repeatable test approach is still needed before implementation work begins; it can start with focused tests using the existing platform or a minimal test runner only if justified.

---

## 3. Hosting and deployment configuration

### 3.1 Confirmed from repository documentation

The README describes the deployment as:

| Setting | Documented value |
|---|---|
| Hosting provider | Cloudflare Pages |
| Git production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `exit 0` |
| Build output directory | `public` |
| Pages Functions directory | Repository-root `functions/` |
| Required runtime variable | `RSSHUB_BASE` |

The Pages Function is located at `functions/api/rss.js`, which corresponds to the `/api/rss` route.

The production URL supplied and confirmed for this project is:

**https://echo-grid.pages.dev/**

The README already uses this URL. The improvement plan still contained the obsolete `echo-grid.zero-prestige.workers.dev` address in its deployment header, iframe example, canonical URL example and release announcement. Those references must use the confirmed Pages URL.

### 3.2 Runtime environment

The username-based request path reads `env.RSSHUB_BASE`. The function expects an HTTP(S) base URL with a root path and without credentials, query parameters or a fragment. It constructs the RSSHub username route:

```text
<RSSHUB_BASE>/twitter/user/<username>
```

The owner-provided Cloudflare Pages settings show the following Production variable:

```text
RSSHUB_BASE=https://rss-hub-orcin-one.vercel.app
```

The variable is configured as `plain_text`, which is appropriate for a non-secret service base URL. The live `/api/rss?username=openai` request returned a real OpenAI post, confirming that the deployed Pages Function, configured RSSHub endpoint and response path worked together at the time of the test.

The dashboard excerpt does not make clear whether this variable is also configured for Preview deployments. Preview behavior therefore remains unverified. The exact latest deployment timestamp was also not included in the supplied dashboard details.

The complete dashboard configuration and owner verification are recorded in Section 12.

### 3.3 Deployment verification limitation

The production hostname could not be resolved from the audit environment, so independent automated checks from that environment were unavailable. This was an environment limitation, not evidence of an outage.

The owner subsequently confirmed that `https://echo-grid.pages.dev/` opens and works normally in a regular browser. The username API, invalid-username response, custom RSS endpoint, two-source Community feed and iframe rendering were also tested by the owner. Their observed results are recorded in Section 13.

## 4. Existing routes and URL behavior

The current frontend parses configuration in `public/script.js`.

| Current route or parameter | Current meaning | Source-level status |
|---|---|---|
| `/` | No feed configured; displays an error message | Implemented |
| `/<username>` | One X profile | Implemented |
| `?feed=<url>` | One custom RSS URL | Implemented |
| `?feeds=<url1>,<url2>` | Multiple custom RSS URLs, comma-separated | Implemented |
| `?mode=multi` | Community mode for multiple sources | Implemented |
| `?mode=community` | Community mode for multiple sources | Implemented |
| `?filter=tag1,tag2` | Active keyword tags, comma-separated | Implemented |

The frontend calls the API using:

- `/api/rss?username=<username>` for X profile routes.
- `/api/rss?url=<encoded-url>` for custom RSS sources.

### Important route details

- The path parser treats a single path segment as a username when no `feed` or `feeds` query parameter exists.
- X usernames are validated against `^[A-Za-z0-9_]{1,15}$`.
- Multiple custom RSS URLs are split on commas. This makes commas inside an individual feed URL ambiguous in the legacy format.
- The current URL writer rebuilds the query string rather than preserving all unrelated parameters.
- The current URL writer preserves the pathname, writes `feed` or `feeds`, writes `mode=multi` for Community mode and writes comma-separated `filter` tags.
- Live text search is not written to or restored from the URL.
- The current implementation has no support for canonical `v`, typed repeated `source`, `layout`, `theme`, `q` or repeated `tag` parameters.

### Version-1 URL contract status

The version-1 contract is now documented in Section 7.1 of `docs/PRODUCT-IMPROVEMENT-PLAN.md` and is present on `main`.

It is a **design decision only** at this stage. The existing parser, URL writer and UI have not been migrated to it. Legacy formats must remain readable when the implementation is eventually updated.

---

## 5. Frontend baseline

### 5.1 State and behavior

The current application state includes:

- Configured feed URLs / usernames.
- The selected feed index.
- My Feed or Community mode.
- Live text-search input state.
- Active keyword tags.
- Retrieved and filtered posts.
- Current page and page size.
- Loading state.
- The username route, when applicable.

The page size is currently five posts.

The user can switch between My Feed and Community when multiple feeds are configured. Posts from all successful feeds are sorted by publication date before rendering.

Keyword tags are persisted under the `echo-grid-tags` localStorage key. When a `filter` URL parameter is present, it is loaded and saved to localStorage; otherwise, saved local tags are restored. Consequently, a feed opened without explicit tags may inherit the visitor's browser-local tags. This is a behavior to review when implementing portable shared configurations.

### 5.2 Current presentation

- Posts are rendered as a single vertical column.
- There is no Grid/List switch.
- The app fills the iframe/browser viewport using `height: 100vh` and internal scrolling.
- CSS responds to system light/dark preference using `prefers-color-scheme`.
- The JavaScript also toggles `.dark-mode` and `.light-mode` classes, but the current CSS colour variables are selected by the media query on `:root`, not by those classes.
- There are only limited small-screen adjustments, including a narrow-screen media query at 400px.
- The current CSS does not use container queries, so embedded behavior should be tested against the iframe's actual width rather than assumed from the viewport.

### 5.3 Confirmed markup issue

`public/index.html` contains two elements with the same `id="activity-dot"`. The frontend uses `document.querySelector("#activity-dot")`, which selects only the first matching element. Duplicate IDs are invalid markup and the second element is not independently controlled.

This is a small, confirmed cleanup item. It should be fixed in the relevant implementation work without changing the activity-indicator behavior.

---

## 6. Backend and feed-processing baseline

### 6.1 API route

The Cloudflare Pages Function is `functions/api/rss.js`. It accepts either:

- `username`, from which it constructs an RSSHub X route using `RSSHUB_BASE`.
- `url`, for a directly supplied custom feed URL.

The function returns JSON and currently sets permissive `Access-Control-Allow-Origin: *`.

### 6.2 Current URL validation and security gaps

The custom feed URL is parsed with the standard `URL` API. The function rejects unsupported protocols and embedded URL credentials.

The code does **not currently implement** the complete protection described by the improvement plan:

- No explicit rejection of localhost, private or reserved IP destinations.
- No DNS/IP resolution checks for private destinations.
- No manual redirect handling or validation of redirect destinations; the default fetch behavior follows redirects.
- No explicit request timeout.
- No response-size limit before reading the body.
- No supported content-type validation.
- No request-rate or per-request resource-abuse protection.
- No concurrency cap is applied by the backend.

These are confirmed source-level gaps and should be addressed before wider public promotion. Frontend URL validation alone will not protect the server-side fetch.

### 6.3 Error behavior

The function returns structured JSON errors for some invalid requests and configuration problems. However:

- An upstream non-2xx response is converted to an empty JSON array with HTTP 200.
- A fetch or parsing exception is also converted to an empty JSON array with HTTP 200.
- A successful request returns a JSON array of normalized posts.
- The frontend catches an individual feed failure, logs it and returns an empty array for that feed.

As a result, a genuinely empty feed and a failed upstream request are not distinguishable in the current user interface.

### 6.4 Feed parser

The parser is a hand-written regular-expression parser. It currently:

- Extracts RSS `<item>` blocks.
- Reads `title`, `link`, `pubDate`, `description` and `author`.
- Extracts the RSS channel image and the first image URL found in the description.
- Converts the publication date to an ISO string when parseable.
- Removes basic HTML tags and decodes a small set of common HTML entities.
- Hardcodes the normalized `platform` value to `x`.
- Derives the author handle from the URL path.

It does not currently support Atom entries or a robust namespace-aware XML parsing strategy. It also has limited handling for alternate date/author fields, media enclosures, missing data and non-X source metadata.

### 6.5 Caching

Successful feed responses set:

```http
Cache-Control: public, max-age=0, s-maxage=600, stale-while-revalidate=3600
```

This asks shared caches to use a 600-second freshness lifetime and permits stale-while-revalidate for 3600 seconds. A future refresh control must be designed with this caching behavior in mind so it does not promise fresh upstream data when the cache returns an existing response.

---

## 7. External services, dependencies and analytics

| Service / capability | Evidence | Audit status |
|---|---|---|
| Cloudflare Pages | Dashboard settings supplied by owner; production homepage opens | Owner-verified |
| Cloudflare Pages Functions | `functions/api/rss.js`; live username and custom RSS API responses | Source- and runtime-verified |
| RSSHub | Production `RSSHUB_BASE` shown in dashboard; valid OpenAI username request returned a post | Runtime-verified for tested account |
| Simple Analytics | Script tag in `public/index.html` | Source-confirmed; analytics delivery not separately tested |
| Browser localStorage | Tag persistence in `public/script.js` | Source-confirmed; persistence behavior not separately tested |
| External X content | Retrieved through RSSHub, not directly through the X API | Runtime-verified for tested OpenAI and NASA feeds |

There are no application package dependencies recorded because the project has no package manifest. The current app relies on browser-native APIs and the external analytics script.

The Echo Grid application is hosted on Cloudflare Pages. Its RSSHub upstream remains hosted at the configured Vercel URL. The application migration therefore removed Vercel from Echo Grid's own hosting path, but not from the complete feed-delivery chain.

## 8. Documentation findings

The README already identifies Cloudflare Pages and the correct production URL, `https://echo-grid.pages.dev`.

The improvement plan had four obsolete `workers.dev` references: the deployment header, iframe example, version-1 canonical URL example and release announcement. These references should be updated to the Pages URL.

Other README statements to revisit during the documentation/release work:

- The opening description calls the current interface a filterable “grid”, although the current implementation is a vertical list.
- The README describes the normalized API response and troubleshooting in terms of an array, including `[]` for several different failure conditions. This needs to change when the API response contract is improved.
- The README's multiple-feed example uses comma-separated URLs, inheriting the delimiter ambiguity of the legacy format.
- The README includes an example RSSHub hostname. It must not be treated as proof of the current Production `RSSHUB_BASE` value.
- The README says that RSSHub is self-hosted and also describes a Vercel-hosted example instance. Clarify the actual RSSHub hosting arrangement when its current configuration is verified.

These documentation items are recorded for the relevant implementation and release phases; this audit does not rewrite the README.

---

## 9. Regression baseline and production smoke tests

This section combines the source-level baseline with the manual production checks completed by the repository owner. These were browser-observed tests, not automated tests. The project still has no checked-in automated test suite or CI workflow.

| Area | Observed result | Status |
|---|---|---|
| Production homepage | Owner confirms `https://echo-grid.pages.dev/` opens and works normally | Pass |
| X username API | `/api/rss?username=openai` returned a populated JSON array with an OpenAI post | Pass |
| Invalid X username | `/api/rss?username=invalid%21` returned `{"error":"Invalid username"}` | Response body pass; HTTP status not supplied by owner |
| Custom BBC RSS API | Returned a non-empty JSON array | Fetch pass; parsing/normalization fail |
| My Feed | Showed only the first configured source (OpenAI) | Pass |
| Community | Showed NASA on the first page and both NASA and OpenAI by the final page | Pass for tested two-source configuration |
| Pagination | Community showed three pages; owner checked the final page | Pass for tested feed |
| Iframe embedding | Local HTML test page rendered the OpenAI feed inside an iframe | Render pass; independent inner scrolling not explicitly checked |
| Root route's exact empty-state message | Not specifically checked | Not tested |
| Search, tags and localStorage persistence | Not part of the production smoke checks | Not tested |
| URL synchronization and legacy-link round-trip | Not part of the production smoke checks | Not tested |
| Relative timestamps and activity indicator | Some timestamps were visible; indicator behavior not explicitly tested | Partial / not tested |
| Theme switching and responsive breakpoints | Not explicitly tested | Not tested |
| Missing-parameter and upstream-failure API responses | Not tested | Not tested |
| Atom feed support | Not supported by the current parser | Known limitation |
| Browser console and Network panel | Owner did not provide console/network inspection | Not tested |

### Repeatable manual regression procedure

The following checks can be repeated after implementation changes:

1. Open `https://echo-grid.pages.dev/` and confirm that the production page loads.
2. Open a known working username route, such as `https://echo-grid.pages.dev/OpenAI`.
3. Request `https://echo-grid.pages.dev/api/rss?username=openai` and confirm a JSON array containing posts.
4. Request `https://echo-grid.pages.dev/api/rss?username=invalid%21` and confirm the invalid-username JSON error. Inspect the HTTP status in the browser Network panel if the exact status matters.
5. Request `https://echo-grid.pages.dev/api/rss?url=https%3A%2F%2Ffeeds.bbci.co.uk%2Fnews%2Fworld%2Frss.xml` and inspect the returned entries. A non-empty array alone is not a parsing pass; titles, text, URLs, IDs and source metadata must be normalized correctly.
6. Open a configuration with two sources. Confirm My Feed shows only the first source and Community contains posts from both sources across pagination.
7. Embed a known working username route in a separate HTML page and confirm it renders inside an iframe.
8. For implementation releases, additionally inspect console/network errors and re-run unaffected search, tags, pagination, theme and responsive behavior.

### Phase 1 regression conclusion

The core owner-agreed smoke checks for homepage reachability, username retrieval, invalid-username rejection body, two-source feed selection/aggregation and iframe rendering have been performed. Custom RSS retrieval also works at the transport level, but its response exposes a parser defect. That defect is recorded for the planned RSS/Atom compatibility phase rather than being misreported as a pass.

The checks not performed are explicitly listed above; this audit does not imply that all application features have been exhaustively regression-tested.

## 10. Phase 1 decisions and constraints

1. Retain the current vanilla HTML/CSS/JavaScript architecture unless a concrete implementation need proves otherwise.
2. Keep Cloudflare Pages as the application host.
3. Use `https://echo-grid.pages.dev/` as the production base URL in project documentation and generated examples.
4. Keep RSSHub as the existing upstream dependency during this release; investigate alternatives only as a separately justified improvement.
5. Preserve all existing legacy routes while implementing the version-1 URL contract.
6. Treat the documented version-1 URL contract as not yet implemented.
7. Do not add a database, user authentication, paid service or frontend framework.
8. Treat the Cloudflare Function as the security boundary for custom feed URLs.
9. Treat dashboard configuration and production behavior as verified only to the extent recorded in Sections 12 and 13; do not generalize the owner-run checks into a claim that every feature has been exhaustively tested.

---

## 11. Phase 1 closure

| Check | Result | Evidence |
|---|---|---|
| Repository structure and source baseline | Complete | Sections 2–8 |
| Cloudflare Pages project and connected repository | Confirmed | Owner-provided dashboard settings in Section 12 |
| Production branch and build settings | Confirmed | `main`, `exit 0`, `public`, repository root |
| `RSSHUB_BASE` configured | Confirmed in supplied settings | Live OpenAI username API also returned data |
| Production homepage reachable | Pass | Owner-confirmed browser test |
| Username API retrieval | Pass | Owner-provided OpenAI JSON response |
| Invalid username rejection | Pass for response body | Exact HTTP status not supplied |
| Two-source My Feed / Community behavior | Pass | OpenAI-only My Feed; Community contains NASA and OpenAI across pages |
| Iframe rendering | Pass | Owner-provided local HTML iframe test |
| Custom RSS retrieval | Pass at fetch level | BBC endpoint returned entries |
| Custom RSS content normalization | Fail / known defect | BBC response contains malformed titles, empty text and incorrect metadata |
| Browser console and Network inspection | Not performed | Retain as a future regression check |
| Automated regression suite | Not present | No test runner or CI currently exists |

### Phase 1 exit decision

**Phase 1 is complete.** The purpose of this phase was to establish the repository baseline, verify the deployment configuration with the owner, run representative production smoke checks and record defects before feature implementation. Those activities are complete.

Completion does not mean every existing feature is defect-free. In particular, the BBC custom RSS normalization failure, incomplete entity decoding in X post text, backend security hardening, error transparency and lack of automated tests remain known work items for their designated phases.

No application code was changed during Phase 1.

## 12. Cloudflare Pages dashboard verification

**Verification source:** Project settings copied by the repository owner from the Cloudflare Pages dashboard on 2 January 2027.

| Setting | Dashboard value | Result |
|---|---|---|
| Pages project name | `echo-grid` | Confirmed |
| Connected Git repository | `MikkyPrestige/echo-grid` | Confirmed |
| Production branch | `main` | Confirmed |
| Automatic deployments | Enabled | Confirmed |
| Build command | `exit 0` | Confirmed |
| Build output directory | `public` | Confirmed |
| Root directory | Blank (repository root) | Confirmed |
| Build watch paths | `*` | Confirmed |
| Build cache | Disabled | Confirmed |
| Build system | Version 3 | Confirmed |
| Deploy hooks | None defined | Confirmed |
| Runtime variable | `RSSHUB_BASE` = `https://rss-hub-orcin-one.vercel.app` | Present in supplied settings |
| Variable type | `plain_text` | Confirmed |
| Pages Functions placement | Off | Confirmed |
| Compatibility date | Blank | Confirmed |
| Compatibility flags | Blank | Confirmed |
| Fail open/closed | Fail open | Confirmed |
| Preview access | Preview deployments public by default | Confirmed |

### Interpretation

The production branch, build command, output directory and repository-root layout match the repository's deployment instructions. The Pages project is configured to deploy automatically from `main`.

The configured upstream endpoint is on a `vercel.app` hostname. Echo Grid's frontend and Pages Function are hosted on Cloudflare Pages, while its RSSHub dependency remains at a Vercel-hosted endpoint. The migration therefore removed Vercel from Echo Grid's own hosting path, but not from the complete feed-delivery chain.

The variable is shown as `plain_text`. That is appropriate for a service base URL. Authentication tokens, if used by RSSHub, belong in the RSSHub deployment's secret configuration and must not be placed in the Echo Grid repository or exposed as a public frontend variable.

The copied settings do not clearly identify whether `RSSHUB_BASE` is scoped to Production only or also configured for Preview deployments. Preview behavior remains unverified. The exact latest deployment timestamp was not included in the copied dashboard details.

### Runtime confirmation

The owner confirmed that the production homepage opens and works normally. The live username API returned a populated OpenAI response, confirming that the Pages Function and configured RSSHub upstream were operational for the tested request. The custom BBC RSS endpoint also returned feed entries, although its content normalization failed. Multi-source aggregation and iframe rendering were separately checked by the owner.

**Dashboard verification result:** Complete based on owner-provided settings.  
**Representative production smoke checks:** Complete; detailed evidence and limitations are in Section 13.

## 13. Owner-verified production smoke-test results

**Verification date:** 2 January 2027  
**Verification method:** The repository owner opened the production URLs and test page in a normal browser and supplied the returned content/results.

### 13.1 Username API responses

| Test | Observed response | Result |
|---|---|---|
| Valid username: `/api/rss?username=openai` | JSON array containing an OpenAI post with ID `2135455971493441626`, author `@OpenAI`, an X status URL and a valid ISO timestamp | Pass — confirms the live Pages Function, configured RSSHUB_BASE, RSSHub upstream, parser and JSON response work together for this account. |
| Invalid username: `/api/rss?username=invalid%21` | `{"error":"Invalid username"}` | Pass — expected validation response body. The owner did not supply the HTTP status code, so this audit does not independently claim that the browser-observed status was HTTP 400. The source branch is expected to return 400. |

The OpenAI response's `text` field contained the literal entity `&nbsp;` (for example, `research job&nbsp;involving inference`). This shows that the current entity decoder does not cover this common entity. Record this for the feed-parser improvement phase.

### 13.2 Custom BBC RSS response — retrieval succeeds, normalization fails

**Feed tested:** BBC World News RSS — `https://feeds.bbci.co.uk/news/world/rss.xml`  
**Endpoint:** `/api/rss?url=<URL-encoded-BBC-feed>`

The production endpoint returned a non-empty JSON array containing BBC entries. This confirms that the custom URL path can reach the public feed and return a response.

**Functional parsing result: Fail.** The supplied entries are not normalized correctly for display:

| Observed output | Defect | Likely parser issue to validate against raw XML |
|---|---|---|
| `title` contains literal `<![CDATA[...]]>` | CDATA wrapper appears in the displayed title | Extracted XML content is not unwrapped |
| `text` is empty | Feed text/content is missing | Parser only reads `description`; a field such as `content:encoded` may need support, or the feed may omit description |
| URLs and IDs contain `&amp;` and query parameters | XML entities remain encoded and tracking parameters contaminate IDs | Link is not entity-decoded before use; ID is derived from URL without separating its query |
| `authorHandle` is `@news` | Generic publisher path is presented as an X account handle | Author handle is inferred from a fixed URL path segment for every source |
| `platform` is `x` | BBC entries are incorrectly classified as X posts | Platform value is hardcoded |
| `avatarUrl` is the channel image | Feed/source icon is treated as an author avatar | Normalized model does not distinguish source identity from author identity |
| `imageUrl` is null | No item image was extracted in the sample | Image extraction only checks an HTML image in `description` |

These output defects are directly observable. The suspected parser causes are grounded in the inspected implementation, but should be validated against the exact BBC XML before code changes.

**Phase assignment:** Record these defects for the planned RSS and Atom compatibility/source-normalization phase. Do not fix them out of sequence during Phase 1.

**Custom RSS result:** Endpoint retrieval passes; content normalization fails. This is a known product defect, not a production outage.

### 13.3 Multiple-source feed behavior

The owner tested a two-source configuration using OpenAI and NASA.

- **My Feed:** Displayed OpenAI posts only, consistent with the first configured source.
- **Community, first page:** Displayed NASA posts.
- **Community, final page (page 3 of 3):** Displayed NASA posts and an OpenAI post.

**Result:** Multi-source Community aggregation passes for this tested configuration across pagination. The first page and final page evidence together confirm that both configured sources appear in Community. This does not prove every arbitrary source-count, duplicate-handling or pagination edge case.

### 13.4 iframe embedding

The owner created and opened a local HTML page containing an iframe pointed at the OpenAI feed route. Echo Grid loaded inside the iframe and rendered the OpenAI post.

**Result:** iframe rendering passes. Independent iframe scrolling and broader cross-browser behavior were not explicitly tested.

### 13.5 Overall production result and limitations

The owner-confirmed homepage, username API response, invalid-username error body, two-source aggregation and iframe rendering establish that the representative production paths work. The custom RSS endpoint retrieves data but exposes serious normalization defects. The remaining untested application areas are listed in Section 9; they must not be represented as tested or passing.

**Phase 1 result:** Complete. Source inspection, owner-provided dashboard verification and the agreed representative smoke tests are recorded. No application code was changed.

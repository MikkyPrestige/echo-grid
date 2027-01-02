# Phase 1 — Foundation and Existing-Code Audit

**Project:** Echo Grid  
**Repository:** https://github.com/MikkyPrestige/echo-grid  
**Audited branch:** `main`  
**Audited commit:** `7775bde6b17dfd16ad1cf52dc53b8bd931ab4b34`  
**Audit date:** 2 January 2027  
**Production URL:** https://echo-grid.pages.dev/  
**Hosting:** Cloudflare Pages  
**Status:** Repository inspection complete. Cloudflare dashboard verification and live production smoke tests remain outstanding. Phase 1 is not yet complete.

---

## 1. Executive summary

Echo Grid is a small static web application with a Cloudflare Pages Function. It currently uses vanilla HTML, CSS and JavaScript, with RSSHub as the upstream provider for X profile feeds. Custom RSS URLs are fetched through the same API function.

The codebase is intentionally minimal and has no application framework, package manifest, dependency lockfile, build tool, automated test suite or checked-in Cloudflare configuration file. The README describes a Git-connected Cloudflare Pages deployment with the static output in `public/` and the Pages Function in the repository-root `functions/` directory.

The repository inspection confirms that the main improvement-plan findings are grounded in the current source. In particular, the current application does not yet implement the newly documented version-1 URL contract. Existing paths and query parameters are still the only URL formats implemented in code.

**No application code was changed during this audit.** This document records the source-level baseline and the remaining checks needed to close Phase 1.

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

The username-based request path reads `env.RSSHUB_BASE`. The function expects it to be configured and validates that it is an HTTP(S) base URL with a root path and without credentials, query parameters or a fragment.

The function then constructs the RSSHub username route:

```text
<RSSHUB_BASE>/twitter/user/<username>
```

The repository does not contain the live value of `RSSHUB_BASE`, and the Cloudflare dashboard was not accessible for this audit. Therefore, the following remain **unverified**:

- Whether `RSSHUB_BASE` is currently configured in the Production environment.
- Whether the configured value is the intended, currently working RSSHub instance.
- Whether the variable is also configured in Preview, if Preview deployments are expected to support username feeds.
- Whether the Pages production branch, build command and output directory still match the README.
- Whether the latest `main` deployment completed successfully.

The README includes an RSSHub Vercel URL as an example. That is documentation evidence of the intended upstream shape, not proof of the current configured runtime value or the present hosting status of RSSHub.

### 3.3 Deployment verification limitation

The public production URL could not be reached from the audit environment: the web viewer reported the URL as inaccessible, and the container could not resolve its hostname. This is an audit-environment limitation and **does not establish that the production site is down**.

Production behavior must be checked from a normal browser or network before it can be marked verified.

---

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

| Service / capability | Evidence in repository | Audit status |
|---|---|---|
| Cloudflare Pages | README deployment instructions and Pages Function structure | Repository-confirmed; dashboard unverified |
| Cloudflare Pages Functions | `functions/api/rss.js` | Source-confirmed |
| RSSHub | Runtime `RSSHUB_BASE` and documented request flow | Source-confirmed dependency; live endpoint unverified |
| Simple Analytics | Script tag in `public/index.html` | Source-confirmed |
| Browser localStorage | Tag persistence in `public/script.js` | Source-confirmed |
| External X content | Retrieved through RSSHub, not directly through the X API | README and API route confirm intended flow |

There are no application package dependencies recorded because the project has no package manifest. The current app relies on browser-native APIs and the external analytics script.

---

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

## 9. Regression baseline

This is a source-level baseline, not a claim that the production application has passed runtime tests.

| Area | Current expected behavior from source | Runtime verification |
|---|---|---|
| Root route | Shows “No feed configured” error | Not run |
| X username route | Parses one username and requests RSSHub | Not run |
| Single custom RSS | Reads `?feed=` | Not run |
| Multiple custom RSS | Reads comma-separated `?feeds=` | Not run |
| My Feed | Filters posts to the first source | Not run |
| Community | Shows posts from all configured sources | Not run |
| Search | Filters loaded post text in memory | Not run |
| Keyword tags | Adds/removes tags and persists them locally | Not run |
| URL synchronization | Writes legacy source/mode/tag parameters | Not run |
| Pagination | Displays five posts per page | Not run |
| Relative timestamps | Formats publication dates for display | Not run |
| Activity indicator | Shows recent activity within 24 hours for the first source | Not run |
| Theme | Follows system light/dark preference | Not run |
| iframe embedding | Uses a URL that loads the app in an iframe | Not run |
| API invalid username | Returns HTTP 400 for a username outside the accepted pattern | Not run |
| API missing URL/username | Returns HTTP 400 | Not run |
| Upstream failure | Currently returns `[]` with HTTP 200 | Not run |
| Atom feed | Not supported by the current parser | Not run |

### Required production smoke tests

Run these from a normal network/browser where the production hostname resolves:

1. Open `https://echo-grid.pages.dev/` and confirm the current root state.
2. Open a known working username route, `https://echo-grid.pages.dev/<username>`.
3. Request `https://echo-grid.pages.dev/api/rss?username=<known-username>` and inspect status, response type and returned data.
4. Request `https://echo-grid.pages.dev/api/rss?username=invalid%21` and confirm the invalid-username response is HTTP 400.
5. Request `https://echo-grid.pages.dev/api/rss?url=<URL-encoded-known-public-RSS-feed>` and inspect whether valid RSS entries are normalized.
6. Embed a known working username route in a test HTML page and confirm that it renders inside an iframe.
7. Inspect the browser console and Network panel for failed assets, failed API requests or runtime errors.

Record the date, URL, observed status and result for each check. Do not mark a test as passed based solely on the source code.

---

## 10. Phase 1 decisions and constraints

1. Retain the current vanilla HTML/CSS/JavaScript architecture unless a concrete implementation need proves otherwise.
2. Keep Cloudflare Pages as the application host.
3. Use `https://echo-grid.pages.dev/` as the production base URL in project documentation and generated examples.
4. Keep RSSHub as the existing upstream dependency during this release; investigate alternatives only as a separately justified improvement.
5. Preserve all existing legacy routes while implementing the version-1 URL contract.
6. Treat the documented version-1 URL contract as not yet implemented.
7. Do not add a database, user authentication, paid service or frontend framework.
8. Treat the Cloudflare Function as the security boundary for custom feed URLs.
9. Do not claim production health or correct dashboard configuration until they have been checked directly.

---

## 11. Outstanding checks before Phase 1 can be closed

| Check | What must be verified | Status |
|---|---|---|
| Cloudflare Pages project | Project is the expected Pages project and connected to this repository | Pending dashboard check |
| Production branch | Production branch is `main` | Pending dashboard check |
| Build configuration | Framework None, root directory, `exit 0`, output `public` | Pending dashboard check |
| Pages Functions | Root-level `functions/` is included in deployment | Pending production check |
| `RSSHUB_BASE` | Correct value exists in Production environment | Pending dashboard check |
| Preview environment | Determine whether Preview should have `RSSHUB_BASE` | Pending decision/check |
| Latest deployment | Latest `main` merge deployed successfully | Pending dashboard check |
| Root route | Production page loads | Pending live smoke test |
| Username feed | Production API reaches the configured RSSHub instance | Pending live smoke test |
| Custom RSS feed | Production API returns parsed content for a known public feed | Pending live smoke test |
| Iframe | Production page can be embedded externally | Pending live smoke test |
| Browser health | No blocking console/network errors in tested scenarios | Pending live smoke test |

### Phase 1 exit criteria

Phase 1 may be marked complete when:

- The repository and implementation baseline is documented.
- Cloudflare Pages settings and required environment variables are verified.
- The current production deployment is reachable.
- The core legacy routes and API paths pass the production smoke tests.
- The main regression cases have a repeatable test procedure.
- Known implementation gaps are recorded and assigned to the appropriate later phases.

**Current result:** Source inspection and documentation audit are complete. Dashboard and production verification remain open. No application code has been modified.


---

## 12. Cloudflare Pages dashboard verification

**Verification source:** Project settings copied by the repository owner from the Cloudflare Pages dashboard on 2 January 2027.

The owner-confirmed dashboard values are:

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
| Runtime variable | `RSSHUB_BASE` = `https://rss-hub-orcin-one.vercel.app` | Present in copied settings |
| Pages Functions placement | Off | Confirmed |
| Compatibility date | Blank | Confirmed |
| Compatibility flags | Blank | Confirmed |
| Fail open/closed | Fail open | Confirmed |
| Preview access | Preview deployments public by default | Confirmed |

### Interpretation

The production branch, build command, output directory and repository-root layout match the README and the source-level audit. The Pages project is configured to deploy from `main` automatically.

The configured upstream endpoint is on a `vercel.app` hostname. Echo Grid's frontend/API hosting is Cloudflare Pages, while its RSSHub dependency remains at a Vercel-hosted endpoint. The migration therefore removed Vercel from Echo Grid's own hosting path, but not from the complete feed-delivery chain.

The variable is shown as `plain_text`. That is appropriate for a service base URL. Authentication tokens, if used by RSSHub, belong in the RSSHub deployment's secret configuration and must not be placed in the Echo Grid repository or exposed as a public frontend variable.

The copied settings do not clearly identify whether the listed variable is scoped to Production only or is also configured for Preview deployments. The current Production value is recorded as present in the project settings shown; Preview behavior is still unverified.

### Production checks still outstanding

Attempts to open the production homepage, the invalid-username API validation URL and the configured RSSHub endpoint from the audit environment were blocked as inaccessible. These failures do not prove that any of the services are down.

The following still require a normal browser/network test:

- Current production deployment status and latest deployment timestamp.
- Homepage and a known-good username route load successfully.
- API returns expected data for a known-good username.
- API returns HTTP 400 for an invalid username.
- A known public custom RSS feed is fetched and parsed successfully.
- Iframe embedding works.
- Browser console and Network panel show no blocking runtime errors.

**Dashboard verification result:** Complete based on the owner-provided settings.  
**Production runtime verification result:** Pending.


---

## 13. Owner-confirmed production smoke check

**Verification date:** 2 January 2027  
**Verification source:** Repository owner tested the live site in a normal browser and confirmed that it opens and works normally.

| Check | Result | Evidence / limitation |
|---|---|---|
| Production homepage is reachable | Pass | Owner confirms `https://echo-grid.pages.dev/` opens normally in their browser. |
| Normal application usage | Pass (owner-confirmed) | Owner reports that the app works normally in their browser. |
| Known-good username API endpoint | Not independently verified | Audit environment cannot resolve or open the production hostname. |
| Invalid-username API response (HTTP 400) | Not independently verified | Audit environment cannot reach the production API. |
| Known public custom RSS feed | Response received; normalization failed | Owner-provided BBC response contains unstripped CDATA titles, empty text, encoded entities and incorrect X-specific metadata. See Section 13.2. |
| External iframe embedding | Not independently verified | Requires a separate embedding page/browser check. |
| Browser console and Network panel | Not independently verified | Cannot inspect the owner's browser session. |

### Tooling limitation

The production hostname and the API URLs were inaccessible from the current audit environment. Both the web viewer and a direct HTTPS request failed before an HTTP response was received because hostname resolution was unavailable. This is a limitation of the audit environment, not evidence of a production outage. The owner's successful browser check takes precedence for normal homepage reachability and ordinary app usage.

### Remaining manual production checks

To complete the targeted API checks, open these URLs in the same browser where the app works:

1. `https://echo-grid.pages.dev/api/rss?username=openai` — should return JSON for the chosen public account if RSSHub currently supports it.
2. `https://echo-grid.pages.dev/api/rss?username=invalid%21` — source code indicates this should return HTTP 400 with an invalid-username error.
3. `https://echo-grid.pages.dev/api/rss?url=https%3A%2F%2Ffeeds.bbci.co.uk%2Fnews%2Fworld%2Frss.xml` — should return a JSON array if the upstream feed is reachable and parseable.
4. Test embedding a known working username route in an iframe on another page.

For each API URL, record the HTTP status and whether the body is a JSON error object or an array with posts. A returned empty array is not sufficient evidence that the feed was successfully fetched, because the current backend also converts upstream failures to `[]` with HTTP 200.

**Production smoke-check result:** Homepage and normal app use are owner-confirmed. X username retrieval and invalid-username rejection body pass. Custom RSS fetch responds but its normalization fails. Multiple-source UI behavior and iframe embedding remain unverified. Phase 1 audit findings are documented; the known parser defect is assigned to Phase 5.


### 13.1 Owner-provided API responses

**Verification date:** 2 January 2027  
**Verification method:** Owner opened both production API URLs in a browser and pasted the response bodies.

| Test | Returned body | Result |
|---|---|---|
| Valid username: `/api/rss?username=openai` | JSON array containing an OpenAI post with ID `2135455971493441626`, author `@OpenAI`, URL `https://x.com/OpenAI/status/2135455971493441626`, and a valid ISO timestamp | Pass — confirms the live Pages Function, configured RSSHUB_BASE, RSSHub upstream, parser and JSON response work together for this account. |
| Invalid username: `/api/rss?username=invalid%21` | `{"error":"Invalid username"}` | Pass — confirms the expected input-validation response body. The owner did not provide the HTTP status from the browser, so HTTP 400 is not independently confirmed by this response text alone; the source code returns 400 for this validation branch. |

### Parser issue observed in live response

The returned `text` field contains the literal entity `&nbsp;` (for example, `research job&nbsp;involving inference`). The current `decodeEntities()` helper handles a small set of named entities but does not decode `&nbsp;` or general numeric/named entities. Record this for the feed-parser improvement phase. Do not modify the parser during the Phase 1 audit.

**API runtime result:** Valid username feed retrieval passes. Invalid username rejection body passes; HTTP status was not supplied. Custom RSS and iframe checks remain outstanding.


### 13.2 Owner-provided custom RSS response — parsing failure

**Verification date:** 2 January 2027  
**Feed tested:** BBC World News RSS — `https://feeds.bbci.co.uk/news/world/rss.xml`  
**Verification method:** Owner opened the production `/api/rss?url=...` endpoint and pasted its JSON response.

**Transport/integration result:** The production endpoint returned a non-empty JSON array containing BBC entries. This confirms that the custom URL path can reach the public feed and produce a response.

**Functional parsing result: Fail.** The returned entries are not normalized correctly for display:

| Observed output | Why it is a defect | Likely source-level cause |
|---|---|---|
| `title` contains literal `<![CDATA[...]]>` | The raw CDATA wrapper should not appear in a displayed title. | `extractTag()` returns inner XML without unwrapping CDATA. |
| `text` is empty for the returned entries | Feed content is not being extracted for this feed. | The parser only reads `description`; this BBC feed appears to provide usable content through a different field such as `content:encoded`, or may omit the description. |
| URLs and IDs contain `&amp;` and query parameters | XML entities remain encoded; IDs should not accidentally include query strings. | The extracted link is not entity-decoded before use, and the ID is derived from the final URL path segment without separating its query. |
| `authorHandle` is `@news` | A generic RSS publisher path segment is being presented as an X-style account handle. | The parser derives a handle from a fixed URL path segment for every feed. |
| `platform` is `x` | A BBC RSS entry is incorrectly classified as an X post. | The parser hardcodes `platform: "x"`. |
| `avatarUrl` is the RSS channel image | The channel-level image is being used as an author avatar. | The normalized model does not distinguish a feed/source icon from an author avatar. |
| `imageUrl` is null | No item image was extracted from the returned entries. | Current image extraction only looks for an HTML `<img>` element inside `description`. |

These are directly observable response issues. The suspected parser causes are grounded in the current implementation but should be validated against the exact BBC XML before code changes.

**Phase assignment:** Record the parser and normalization defects for **Phase 5 — RSS and Atom Compatibility**. Do not fix them as part of the Phase 1 audit or jump ahead of the agreed implementation order.

**Custom RSS result:** Endpoint fetch/response succeeds; content normalization fails the acceptance check. This is a known existing defect, not a production outage.

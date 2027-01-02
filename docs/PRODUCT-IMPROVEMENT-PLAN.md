# Echo Grid — Product Improvement & Release Implementation Blueprint

**Project:** Echo Grid
**Repository:** https://github.com/MikkyPrestige/echo-grid
**Current deployment:** https://echo-grid.pages.dev
**Hosting:** Cloudflare Pages
**Release objective:** A meaningful product update alongside the Cloudflare migration.

---

# 1. Project Overview

## 1.1 What Echo Grid Is

Echo Grid is a lightweight, embeddable social feed viewer that aggregates and displays X (Twitter) timelines through RSS feeds.

It allows users to:
- Display an X profile's posts without visiting X directly.
- Combine multiple feeds into one timeline.
- Connect custom RSS feeds.
- Filter posts using text searches and keyword tags.
- Switch between individual and community feeds.
- Embed feeds into other websites.

The project is intentionally lightweight and does not require user accounts or a database.

## 1.2 Current Architecture

The current architecture consists of:

1. **Frontend:** Vanilla JavaScript, HTML and CSS.
2. **Backend:** Cloudflare Pages Functions.
3. **Feed provider:** RSSHub.
4. **Storage:** Browser localStorage for saved filter tags.
5. **Analytics:** Simple Analytics.

### Request flow

Browser → Cloudflare Pages Function → RSSHub → X/Twitter RSS feed → Normalized JSON → Echo Grid frontend.

The Cloudflare migration moved the application hosting and API layer. RSSHub remains an external dependency.

## 1.3 Existing Features

These features must be preserved unless an explicitly approved improvement changes their implementation.

| Feature | Current implementation |
|---|---|
| X profile feeds | Username-based routes |
| Custom RSS | `?feed=` |
| Multiple feeds | `?feeds=` |
| Feed aggregation | Combined chronological timeline |
| My Feed | Individual feed mode |
| Community | Multiple-feed mode |
| Text filtering | Live keyword search |
| Filter tags | Add/remove persistent tags |
| Tag persistence | localStorage |
| URL synchronization | Shareable feed configuration |
| Pagination | Five posts per page |
| Relative timestamps | Human-readable dates |
| Profile avatars | RSS channel image |
| Post images | Extracted from RSS descriptions |
| Theme | Automatic system light/dark detection |
| Activity indicator | Recent activity within 24 hours |
| Embedding | iframe-compatible URLs |

---

# 2. Product Direction

## 2.1 Main Objective

Transform Echo Grid from a functional but technically configured feed viewer into an accessible, customizable feed-building and embedding tool.

The objective is not to turn it into a complicated social media platform.

The product should remain:

- Lightweight.
- Fast.
- Easy to deploy.
- Easy to embed.
- Independent of user accounts.
- Minimal in infrastructure requirements.
- Free to operate under the existing project constraints.

## 2.2 Core Product Improvement

The central addition will be a **Feed Builder & Embed Generator**.

This will connect existing capabilities into a coherent workflow.

Instead of users manually constructing URLs, they should be able to configure feeds through an interface and immediately preview the result.

The product experience should become:

**Create → Configure → Preview → Share → Embed**

## 2.3 Release Definition

The release should combine:

1. A proper starting experience.
2. Feed Builder and Embed Generator.
3. Responsive Grid and List layouts.
4. Improved feed reliability and refresh controls.
5. Backend security improvements.
6. Documentation updates.

Additional improvements should be implemented only where they support these objectives.

---

# 3. Identified Problems in the Existing Implementation

These are existing implementation issues that must not disappear from the improvement plan.

## 3.1 No Proper Starting Experience

**Current behaviour:**

Visiting the root URL without feed parameters displays:

"No feed configured. Visit a username URL or add ?feed= or ?feeds= with RSS URLs."

This exposes internal configuration requirements to new users.

**Required improvement:**

Create a proper welcome and feed-creation experience at the root URL.

It should allow users to:

- Enter an X username.
- Enter a custom RSS feed URL.
- Add multiple feed sources.
- Preview their configuration.
- Generate a shareable feed URL.
- Generate an embed snippet.

The existing direct username and query-parameter routes must continue working.

## 3.2 No Actual Grid Layout

**Current behaviour:**

The application uses a vertically arranged timeline even though the product is called Echo Grid.

**Required improvement:**

Introduce two presentation modes:

- Grid View: Responsive multi-column post layout.
- List View: Traditional single-column timeline.

Grid columns should adapt to available container width, particularly when embedded inside another website.

Do not assume that viewport width and iframe width are identical.

## 3.3 Feed Errors Are Disguised as Empty Feeds

**Current behaviour:**

The Cloudflare Function returns an empty array with HTTP 200 when an upstream RSS request fails.

This causes the frontend to interpret an upstream failure as a successful request containing no posts.

**Required improvement:**

Introduce proper feed-status handling.

Distinguish between:

- Successful feed with posts.
- Successful feed with no posts.
- Upstream HTTP error.
- RSSHub unavailable.
- Invalid RSS response.
- Invalid feed configuration.
- Network timeout.
- Parsing failure.

Provide meaningful error messages and retry functionality.

For multiple feeds, one failed source should not prevent successful sources from displaying.

## 3.4 Limited RSS Parsing

**Current behaviour:**

The parser expects RSS `<item>` elements and primarily uses `pubDate`.

Atom feeds use different structures.

The normalized platform field is also hardcoded to `x`.

**Required improvement:**

Improve feed parsing to support:

- Standard RSS feeds.
- Atom feeds.
- Different publication-date fields.
- Different author representations.
- Standard feed descriptions.
- Media attachments and common image formats.
- Missing optional fields.

Introduce source-aware metadata instead of assuming every source is X.

Preserve compatibility with existing RSSHub feeds.

## 3.5 Backend Security

**Current behaviour:**

The API accepts arbitrary HTTP(S) feed URLs and fetches them server-side.

This introduces potential server-side request forgery and resource-abuse risks.

**Required improvement:**

Implement:

- Destination URL validation.
- Private and reserved IP address restrictions.
- Redirect validation.
- Request timeouts.
- Response-size limits.
- Supported content-type checks.
- Safe handling of malformed URLs.
- Appropriate abuse protection and request limits.

Security validation must apply to the final redirect destination as well as the initial URL.

Do not break legitimate public RSS feeds.

## 3.6 Search Is Not Fully Shareable

**Current behaviour:**

Filter tags are synchronized with the URL, but live text searches are not.

**Required improvement:**

Preserve active search queries in shareable URLs.

Opening a shared URL should restore the relevant filtering configuration.

Also ensure URL updates do not unintentionally discard unrelated query parameters or break direct profile routes.

## 3.7 Minor HTML and Frontend Issues

The current implementation contains:

- Duplicate `activity-dot` IDs in `index.html`.
- Feed errors that are silently swallowed in `fetchAllFeeds()`.
- Limited visibility into individual feed failures.
- No dedicated manual refresh control.
- No last-updated indicator.
- Limited empty-state messaging.
- No proper feed configuration interface.

These should be addressed as part of the relevant implementation phases.

---

# 4. Proposed Features and Improvements

## Phase 1 — Foundation and Existing-Code Audit

**Objective:** Establish a reliable baseline before introducing new functionality.

### Tasks

1. Review the current repository and deployment configuration.
2. Verify the existing Cloudflare Pages setup.
3. Review environment variables, particularly `RSSHUB_BASE`.
4. Confirm existing routes and URL conventions.
5. Review frontend and backend dependencies.
6. Identify existing browser compatibility requirements.
7. Establish a baseline for existing functionality.
8. Identify technical debt and potential regressions.

### Important requirements

- Do not rewrite the application unnecessarily.
- Preserve the vanilla JavaScript architecture unless there is a demonstrated reason to change it.
- Do not introduce a database or authentication system.
- Do not introduce paid services.
- Do not remove existing features simply to simplify implementation.

### Completion criteria

All existing functionality is documented and tested, and the current deployment remains operational.

---

## LUKSO Grid mini-app compatibility requirement

Echo Grid is both a standalone website and a feed viewer intended to run as an embedded mini app inside LUKSO Grid. This is a product requirement, not an optional later enhancement.

All relevant implementation phases must consider:

- **Standalone web:** normal document scrolling, responsive sizing, direct links and browser navigation.
- **LUKSO Grid:** the host-controlled iframe/container dimensions, embedded viewport, touch interaction, scroll ownership and restricted clipboard permissions.
- **Shared behavior:** feed configuration must survive URL transport through Grid's mini-app configuration; embedded rendering must not depend on top-level window access or opening a new tab.
- **Embed contract:** the Grid IFRAME widget's `properties.src` must receive the raw canonical Echo Grid URL. The HTML `<iframe>` snippet is for websites that accept HTML embed markup; it must not be pasted as the value of an iframe `src` property.
- **Validation:** test the exact raw URL in a LUKSO Grid IFRAME mini app, not only in a browser tab or generic HTML iframe.

## Phase 2 — Feed Builder and Generator

**Priority: Critical**

This is the central product improvement.

### 2.1 Feed Creation Interface

Create a proper landing experience.

Users should be able to select or enter:

- X username.
- Custom RSS URL.
- Multiple feed sources.

Allow users to add and remove sources dynamically.

Each source should be identifiable and editable.

Validate user input before generating a configuration.

### 2.2 Feed Preview

Before generating a final configuration, users should be able to preview their selected sources.

The preview should demonstrate:

- Combined posts.
- Source identification.
- Chronological ordering.
- Selected display layout.
- Basic feed status.

Users should be able to modify their sources without restarting the process.

### 2.3 Configuration Generation

Generate all new shareable and embed URLs using the versioned canonical format defined in **Section 7.1 — URL Configuration Contract**.

Continue accepting existing username routes and legacy query parameters so current bookmarks and embeds do not break. Legacy formats are compatibility inputs; the Feed Builder must not generate new legacy-format URLs.

Do not invent a second configuration format for embeds. The iframe URL and the share URL must serialize the exact same feed configuration.

### 2.4 Embed Generator

Generate a ready-to-use iframe snippet.

Example:

```html
<iframe
  src="https://echo-grid.pages.dev/..."
  width="100%"
  height="600"
  frameborder="0"
  loading="lazy"
  title="Echo Grid Feed"
></iframe>
```

The actual generated snippet should reflect the user's configuration.

Provide a copy-to-clipboard action and clear feedback when copying succeeds.

### 2.5 Shareable Feed URLs

Provide a direct link to the configured feed.

Users should be able to:

- Copy the URL.
- Open it in a new tab.
- Share it with others.
- Reopen it without losing configuration.

### Completion criteria

A user unfamiliar with Echo Grid's URL syntax can create a feed, preview it, generate a shareable URL and obtain an embed snippet without manually editing code.

---

## Phase 3 — Responsive Grid and List Layouts

**Priority: Critical**

### 3.1 Grid View

Introduce a genuine responsive grid.

Requirements:

- Multiple columns on wider containers.
- Fewer columns on narrower containers.
- Single-column fallback when necessary.
- Consistent spacing.
- Flexible post heights.
- Proper image sizing.
- No horizontal overflow.

The grid should adapt to the actual available container width.

### 3.2 List View

Preserve and improve the existing vertical timeline.

Requirements:

- Comfortable reading width.
- Better post spacing.
- Clear author information.
- Readable timestamps.
- Proper media presentation.

### 3.3 Layout Switching

Allow users to switch between Grid and List.

The selected layout should be configurable through the Feed Builder and reflected in the generated URL.

### 3.4 Post Card Improvements

Improve post presentation:

- Author avatar.
- Author name.
- Username.
- Relative timestamp.
- Post text.
- Post images.
- Source/platform identification.
- Link to original post.

Handle missing images and author information gracefully.

### 3.5 Responsive Embedding

The widget must work inside:

- Full-width website sections.
- Narrow sidebars.
- Blog articles.
- Smaller iframe containers.
- Mobile layouts.

Do not assume the application will always occupy the entire browser viewport.

### Completion criteria

Both layouts work consistently across desktop, tablet and mobile widths, including narrow embedded containers.

---

## Phase 4 — Feed Reliability and Refresh Controls

**Priority: Critical**

### 4.1 Proper API Response Handling

Replace misleading empty-array responses for failed requests with meaningful HTTP errors and structured error responses.

Establish a consistent API response contract.

For example:

Successful response:

```json
{
  "success": true,
  "data": [],
  "error": null
}
```

Failed response:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "UPSTREAM_UNAVAILABLE",
    "message": "The feed provider is temporarily unavailable."
  }
}
```

These are illustrative response structures; the final contract should be designed before implementation and used consistently.

### 4.2 Individual Feed Status

For multiple sources, track each feed independently.

Possible states:

- Loading.
- Available.
- Empty.
- Failed.
- Stale.

One failed source must not prevent successful sources from rendering.

### 4.3 Manual Refresh

Introduce a refresh control.

Requirements:

- Allow users to request fresh feed data.
- Show loading feedback.
- Prevent accidental duplicate concurrent requests.
- Update timestamps after successful retrieval.
- Preserve active filters and layout.
- Handle individual feed failures.

### 4.4 Last Updated

Display when the feed was last successfully updated.

Do not confuse the last successful retrieval time with the publication date of the latest post.

### 4.5 Retry Behaviour

Provide retry actions for failed feeds.

Retrying one source should not require reloading every successful source.

### 4.6 Cache Strategy

Review the existing Cloudflare caching strategy:

```http
Cache-Control:
public, max-age=0, s-maxage=600, stale-while-revalidate=3600
```

Ensure refresh behaviour, cache duration and stale-data handling are consistent.

The refresh interface must not misleadingly imply that fresh upstream data has been retrieved when a cached response was returned.

### Completion criteria

Users can identify feed failures, distinguish empty feeds from failed feeds, retry requests and see when data was last successfully retrieved.

---

## Phase 5 — RSS and Atom Compatibility

**Priority: High**

Improve the feed parser without unnecessarily increasing application complexity.

### Requirements

Support:

- RSS 2.0.
- Atom feeds.
- Publication date variations.
- Author variations.
- Feed titles.
- Feed descriptions.
- Image attachments.
- Embedded image URLs.
- Missing optional fields.
- HTML entities.
- Basic HTML cleanup.

### Normalized Feed Model

Establish a consistent internal post representation.

Suggested fields:

```javascript
{
  id: "",
  title: "",
  text: "",
  createdAt: null,
  url: "",
  authorName: "",
  authorHandle: "",
  avatarUrl: null,
  imageUrl: null,
  platform: "",
  sourceFeed: null
}
```

Additional fields can be introduced where necessary, but avoid storing redundant information.

### Source Identification

Do not hardcode all feeds as X.

Identify the source or platform where possible.

Support generic RSS sources even when the platform cannot be identified.

### Completion criteria

Common RSS and Atom feeds can be retrieved and rendered without breaking existing X/RSSHub functionality.

---

## Phase 6 — Backend Security and Abuse Protection

**Priority: Critical before wider promotion**

### 6.1 URL Validation

Validate incoming feed URLs.

Only accept supported HTTP(S) destinations.

Reject:

- Invalid URLs.
- Credentials embedded in URLs.
- Localhost destinations.
- Private network destinations.
- Reserved IP ranges.
- Unsupported protocols.

### 6.2 Redirect Validation

Do not blindly follow redirects.

Validate redirect destinations to prevent bypassing initial URL validation.

### 6.3 Request Limits

Introduce:

- Fetch timeouts.
- Response-size limits.
- Appropriate request limits.
- Content-type validation.
- Safe failure handling.

### 6.4 Resource Protection

Prevent arbitrary requests from consuming excessive Cloudflare resources.

Review how multiple feeds are fetched concurrently.

Introduce sensible concurrency limits where needed.

### 6.5 Error Handling

Do not expose internal configuration values or sensitive implementation details in public API errors.

Log useful diagnostic information without leaking secrets.

### 6.6 CORS

Review the existing permissive CORS configuration.

Determine which access patterns actually require cross-origin access, particularly for embedding.

Keep the public embedding experience functional while avoiding unnecessarily broad permissions.

### Completion criteria

The API safely handles untrusted public feed URLs, redirects, malformed responses and resource-abuse scenarios.

---

## Phase 7 — URL Configuration and State Improvements

**Priority: High**

The URL should serve as a portable representation of a feed configuration.

## 7.1 URL Configuration Contract

**Decision:** Use one versioned, query-parameter-based format for all newly generated share and embed URLs. Existing routes and query formats remain supported as legacy inputs.

This contract is the shared interface between the Feed Builder, feed viewer, share links and iframe generator. These features must use the same serializer and parser rather than constructing URLs independently.

### Canonical format — version 1

Use the following parameters:

| Parameter | Meaning | Rules |
|---|---|---|
| `v` | Configuration format version | Required; currently `1`. |
| `source` | Feed source descriptor | Repeat once per source; preserve order. |
| `mode` | Active feed mode | `community` displays all sources; omitted means `my` (the first source). |
| `layout` | Post presentation | `grid` or `list`. New Feed Builder configurations default to `grid`. |
| `theme` | Colour theme | `auto`, `light` or `dark`. Default is `auto`. |
| `q` | Live text-search query | Optional; omit when empty. Preserve the complete query as one value. |
| `tag` | Active keyword-filter tag | Repeat once per tag; do not comma-join tags. |

Each `source` value is typed:

- `x:<username>` — an X profile. Store the username without the leading `@`; validate it using the existing X username rules.
- `rss:<url>` — an absolute public RSS or Atom feed URL using HTTP or HTTPS.

The `rss:` descriptor identifies a feed URL, not a promise that the document is RSS 2.0. Feed format detection belongs to the feed parser.

### Example

Readable source values:

```text
source=x:openai
source=rss:https://example.com/feed.xml
```

A complete generated URL may look like:

```text
https://echo-grid.pages.dev/?v=1&source=x%3Aopenai&source=rss%3Ahttps%3A%2F%2Fexample.com%2Ffeed.xml&mode=community&layout=grid&theme=dark&q=cloudflare&tag=workers&tag=serverless
```

This represents two ordered sources, Community mode, Grid layout, a dark theme, a live search query and two active keyword tags.

### Source and mode semantics

1. The order of repeated `source` parameters is significant and must be preserved.
2. The first source is the source shown by **My Feed**.
3. **Community** combines every configured source in chronological order.
4. If `mode` is omitted, the active mode is `my`. Emit `mode=community` only when Community is selected.
5. A single-source configuration always behaves as My Feed; an irrelevant Community setting must not create a second mode.
6. Normalize and validate each source before serialization. Remove an optional leading `@` from X usernames, normalize RSS URLs with the standard `URL` API, and remove URL fragments because fragments are not sent in HTTP requests.
7. Duplicate normalized sources should be removed while retaining the first occurrence and its position.

### Defaults and state

- **Layout:** Existing links without a layout parameter must continue rendering as List View, preserving current embeds. The new Feed Builder should start with Grid View selected and serialize the selected layout explicitly.
- **Theme:** Missing theme means `auto`, preserving system light/dark detection. Explicit `light` and `dark` values override the visitor's system preference.
- **Search:** `q` restores the live text-search field and its filter. It is independent of keyword tags.
- **Tags:** Each `tag` parameter restores one active tag. Normalize tags consistently with the existing lowercase tag behavior. A tag may contain commas because tags are no longer represented as a comma-separated string.
- **Pagination:** The current page is transient view state and is not part of the shareable feed configuration.
- **Personal preferences:** localStorage must not be the source of truth for a shared configuration. State explicitly represented in the URL takes precedence; generated share and embed URLs must contain the active settings needed to reproduce the intended view.

Newly generated URLs should always include `v=1`, the ordered `source` values, and explicit `layout` and `theme` values. They should include `mode=community`, `q` and repeated `tag` parameters only when applicable.

### Legacy URL compatibility

The parser must continue accepting these existing formats:

| Legacy format | Interpretation |
|---|---|
| `/{username}` | One X profile source. |
| `?feed=<url>` | One custom RSS/Atom source. |
| `?feeds=<url1>,<url2>` | Multiple custom RSS/Atom sources. |
| `?mode=multi` or `?mode=community` | Community mode. |
| `?filter=tag1,tag2` | Legacy comma-separated keyword tags. |

Legacy formats are read-compatible only. New share URLs and iframe snippets must use version 1 with repeated typed `source` parameters and repeated `tag` parameters. The comma-separated `feeds` and `filter` formats must not be generated because commas can be legitimate characters inside feed URLs and tag text.

When both canonical `source` parameters and legacy source parameters are present, canonical `source` values take precedence. Otherwise, parse legacy `feeds` before legacy `feed`, then fall back to the single-username path. An invalid canonical source must produce a visible configuration error; it must not silently fall back to a legacy source.

A `source` configuration must include the supported version `v=1`. Unknown versions must produce a clear unsupported-configuration message rather than being interpreted as version 1.

### Encoding and URL update rules

- Build and parse URLs with the standard `URL` and `URLSearchParams` APIs.
- Append each source and tag as a separate parameter. Do not manually concatenate query strings or pre-encode values before passing them to `URLSearchParams`; this avoids delimiter bugs and double encoding.
- Feed URLs containing their own query parameters, commas, ampersands, equals signs or non-ASCII characters must survive a serialize/parse round trip.
- Runtime URL synchronization must update only Echo Grid-owned parameters and preserve unrelated query parameters and the URL fragment.
- The Feed Builder's copy/share action should create a clean canonical URL containing only the supported Echo Grid configuration, not carry unrelated tracking parameters into a new share link.
- The generated iframe `src` must be the same canonical URL as the share link. Only the iframe presentation attributes (such as width, height, title and lazy loading) should be added around it.

### Validation and practical limits

- X usernames must pass the existing username validation rules.
- RSS/Atom URLs must be absolute HTTP(S) URLs. URLs containing embedded username/password credentials are not allowed.
- Feed URLs must be public and safe to share. Do not put private tokens, passwords or API keys in feed URL query strings.
- Frontend validation is for immediate user feedback only. The Cloudflare Function remains the security boundary and must independently validate the destination, including redirect destinations, DNS/IP resolution, private/reserved address ranges, timeout, response size and content type.
- Do not silently truncate sources or settings. Invalid or unsupported values must produce clear feedback.
- A hard maximum source count and maximum serialized URL length are intentionally not fixed in this design decision. Establish them during the security/performance work using Cloudflare request constraints and realistic feed URLs; enforce any selected limits consistently in the Builder and API.

### Required round-trip behaviour

The implementation must satisfy:

`parse(serialize(configuration)) === normalize(configuration)`

The comparison must preserve source order, source type, mode, layout, theme, search query and tags. Share URLs and iframe URLs must restore the same configuration in a fresh browser without relying on the creator's localStorage.



Preserve existing URL compatibility.

Support:

- Feed sources.
- Multiple feed sources.
- Active mode.
- Grid/List layout.
- Search query.
- Keyword tags.
- Other approved display settings.

### State Restoration

Opening a generated URL should restore the configured feed and its supported settings.

### URL Synchronization

Changes to the configuration should update the URL appropriately.

Avoid:

- Duplicate parameters.
- Lost feed sources.
- Broken direct username routes.
- Unnecessary history entries.
- Unintentional removal of unrelated query parameters.

### Local Storage

Review the current localStorage implementation.

Keep persistent preferences where appropriate, but distinguish personal browser preferences from shareable feed configuration.

A shared feed should not depend on the creator's localStorage.

### Completion criteria

Feed configurations can be shared and reconstructed reliably across browsers and devices.

The URL contract in Section 7.1 is implemented and covered by round-trip tests for single X sources, multiple X sources, single RSS/Atom sources, multiple RSS/Atom sources and mixed source lists. Tests must also cover legacy URL formats, mode restoration, Grid/List, theme overrides, search, repeated tags, delimiter characters inside RSS URLs and invalid configuration versions.

---

## Phase 8 — Embed Customization

**Priority: High**

Expand the Feed Builder to expose useful display options.

### Customization options

1. Grid or List layout.
2. Automatic theme.
3. Light theme.
4. Dark theme.
5. Responsive sizing.
6. Appropriate post display settings.
7. Optional source identification.
8. Other lightweight presentation controls justified by the existing architecture.

### Theme Behaviour

Preserve automatic system-theme detection.

Allow explicit theme overrides for embeds.

An explicitly selected embed theme must not be overridden by the visitor's operating-system preference.

### Embed Preview

Show a preview of the configured widget before generating the iframe code.

The preview should reflect the actual configuration rather than being a separate mockup.

### Completion criteria

Website owners can customize the appearance of their embedded feed without manually modifying the application source.

---

# 5. Additional Quality Improvements

These improvements should be incorporated into the relevant phases rather than treated as unrelated feature projects.

## 5.1 Better Empty States

Differentiate between:

- No feed configured.
- No posts available.
- No posts matching the current search.
- No posts matching active tags.
- Feed temporarily unavailable.

Each should have appropriate messaging and relevant actions.

## 5.2 Accessibility

Review:

- Keyboard navigation.
- Input labels.
- Button accessibility.
- Focus visibility.
- Colour contrast.
- Image alternative text.
- Screen-reader feedback.
- Reduced-motion preferences.

## 5.3 Performance

Review:

- Image loading.
- Lazy loading.
- Feed concurrency.
- DOM rendering.
- Unnecessary re-rendering.
- Cache effectiveness.
- Large feed handling.

Do not introduce complex virtualization unless actual performance testing justifies it.

## 5.4 Mobile Experience

Ensure:

- Feed Builder works on small screens.
- Configuration controls remain accessible.
- Grid columns adapt appropriately.
- Embed snippets are easy to copy.
- Post cards remain readable.
- No horizontal overflow occurs.

## 5.5 Analytics

Review existing Simple Analytics integration.

Identify useful product-level measurements, such as:

- Landing page visits.
- Feed creation activity.
- Grid/List usage.
- Embed generator usage.

Respect existing privacy expectations and avoid collecting unnecessary personal data.

---

# 6. Design and Experience Direction

Echo Grid should retain its lightweight identity.

The improvements should not turn it into a generic SaaS dashboard.

### Design principles

- Minimal and functional.
- Clear visual hierarchy.
- Responsive by default.
- Strong typography.
- Restrained use of colour.
- Consistent spacing.
- Clear interaction feedback.
- No unnecessary decorative elements.
- No excessive gradients, glows or generic AI-style components.

### Experience priorities

The interface should prioritize:

1. Finding and creating feeds.
2. Viewing feeds comfortably.
3. Customizing their presentation.
4. Sharing and embedding them.

The Feed Builder should feel like part of Echo Grid, not a separate administration panel.

---

# 7. Recommended Implementation Order

The implementation must follow this sequence unless an identified dependency requires a justified adjustment.

| Phase | Work | Priority |
|---|---|---|
| 1 | Foundation and code audit | Required |
| 2 | Feed Builder and Embed Generator | Critical |
| 3 | Responsive Grid and List layouts | Critical |
| 4 | Feed reliability and refresh | Critical |
| 5 | RSS and Atom compatibility | High |
| 6 | Backend security | Critical |
| 7 | URL and state improvements | High |
| 8 | Embed customization | High |
| 9 | Final QA, documentation and release | Required |

Security work must not be postponed until after public promotion. Its implementation can overlap with other phases where dependencies permit.

---

# 8. Testing and Acceptance Requirements

Every phase must include appropriate testing before being marked complete.

## Existing Functionality Regression Tests

Verify:

- Direct username routes.
- Single custom RSS feeds.
- Multiple custom RSS feeds.
- My Feed mode.
- Community mode.
- Keyword filtering.
- Tag creation and removal.
- Tag persistence.
- Pagination.
- Relative timestamps.
- Activity indicator.
- Light/dark themes.
- Shareable URLs.
- Existing iframe embeds.

## New Feature Tests

Verify:

- Root landing experience.
- Feed Builder.
- Multiple source management.
- Feed preview.
- Generated feed URLs.
- Generated iframe snippets.
- Grid/List switching.
- Responsive layouts.
- Individual feed failures.
- Manual refresh.
- Last-updated indicators.
- RSS/Atom parsing.
- Theme overrides.
- Configuration restoration.

## Security Tests

Verify:

- Invalid URL rejection.
- Private IP rejection.
- Redirect validation.
- Request timeouts.
- Response-size limits.
- Invalid content types.
- Malformed XML.
- Upstream failure handling.
- Excessive request handling.

## Deployment Tests

Verify the actual production deployment, not just local development.

Check:

- Cloudflare Pages deployment.
- Pages Functions.
- Environment variables.
- RSSHub connectivity.
- Caching behaviour.
- Direct route handling.
- Browser console errors.
- Mobile behaviour.
- Embed functionality on an external page.

---

# 9. Documentation Requirements

Update the documentation alongside implementation.

## README

The README must accurately describe:

- What Echo Grid does.
- Current architecture.
- Supported feed types.
- Username-based routes.
- Custom RSS configuration.
- Multiple-feed configuration.
- Filtering and tags.
- Grid and List layouts.
- Feed Builder.
- Embed Generator.
- Theme customization.
- Deployment requirements.
- Environment variables.
- Known limitations.

Remove obsolete Vercel-specific deployment instructions where they no longer apply.

Retain references to external services that are still used, including RSSHub.

## Other Documentation

If additional documentation exists, review it for consistency.

Document:

- API response structure.
- Feed normalization.
- Configuration parameters.
- Security restrictions.
- Caching behaviour.
- Deployment process.
- Testing instructions.

Do not create unnecessary documentation files merely to increase the documentation count.

---

# 10. Release Strategy

## Release Positioning

The announcement should focus on product improvements, not just infrastructure migration.

The Cloudflare migration should be mentioned as part of the update.

### Proposed announcement

**Echo Grid is evolving.**

A better way to bring social feeds together, customize how they appear, and embed them wherever you need them.

This update introduces an easier feed-building experience, flexible layouts, and improved reliability.

Echo Grid is also now running on Cloudflare Pages.

Explore the updated experience:

https://echo-grid.pages.dev

The final announcement should be adjusted to reflect only features that have actually shipped.

## Release Checklist

- [ ] All implementation phases completed.
- [ ] Existing functionality preserved.
- [ ] New functionality tested.
- [ ] Security improvements verified.
- [ ] Production deployment verified.
- [ ] README updated.
- [ ] Other relevant documentation updated.
- [ ] Old deployment references removed or corrected.
- [ ] New URL verified.
- [ ] External embedding tested.
- [ ] Release announcement prepared.

---

# 11. Scope Restrictions and Non-Goals

To prevent feature creep, the following are not part of this release unless a concrete technical requirement emerges.

- User accounts and authentication.
- Database-backed user settings.
- Paid subscriptions.
- Paid APIs or services.
- Complex administration dashboards.
- AI-powered feed recommendations.
- Unnecessary third-party integrations.
- Building a social network.
- Replacing the lightweight architecture without justification.

The goal is to improve the existing product, not reinvent it.

---

# 12. Implementation Workflow and Progress Tracking

This section governs how work should proceed.

## 12.1 One Phase at a Time

Work through the implementation phases sequentially.

Do not jump between unrelated phases or start new feature work while an earlier phase has unresolved dependencies.

## 12.2 Inspect Before Changing

Before implementing a task:

1. Inspect the relevant existing code.
2. Understand how it currently works.
3. Identify affected components and dependencies.
4. Determine whether an existing feature can be extended.
5. Establish the intended implementation.
6. Make the changes.
7. Test the result.

Do not assume the code still matches the initial audit. Recheck the current repository before every implementation phase.

## 12.3 Maintain a Progress Record

Maintain a progress record containing:

- Current phase.
- Completed tasks.
- Outstanding tasks.
- Files changed.
- Important implementation decisions.
- Tests performed.
- Test results.
- Known issues.
- Dependencies for the next phase.

At the end of each phase, provide a concise completion report.

Never mark a task complete simply because its code has been written. Completion requires verification.

## 12.4 Preserve Previous Decisions

Do not reopen completed decisions without a concrete reason.

If a technical issue requires changing an earlier decision:

1. Explain the issue.
2. Explain why the existing approach is insufficient.
3. Propose the smallest necessary adjustment.
4. Record the revised decision.

## 12.5 Avoid Unnecessary Rewrites

Preserve existing working functionality.

Prefer incremental improvements over replacing working modules.

Do not introduce a framework, dependency or external service without demonstrating its value.

## 12.6 Git Workflow

Use a dedicated feature branch for the improvement work.

Keep changes logically grouped into commits.

Do not push directly to `main` without explicit approval.

After each significant phase, provide:

- Summary of changes.
- Files affected.
- Tests performed.
- Commit message suggestion.
- Remaining work.

## 12.7 Completion Standard

The release is complete only when:

- All required features are implemented.
- Existing functionality remains operational.
- Critical errors are resolved.
- Security requirements are satisfied.
- Production deployment works.
- Documentation is consistent.
- The release is ready for users.

---

# 13. Final Product Vision

Echo Grid should evolve from a URL-configured X feed viewer into a lightweight, configurable social feed aggregation and embedding tool.

Its defining experience should be:

**Bring feeds together. Shape how they appear. Share them anywhere.**

The Feed Builder makes the product accessible.

The Grid and List layouts make it more useful.

The reliability improvements make it dependable.

The embed customization makes it more valuable to website owners.

All of this should be achieved without sacrificing the simplicity, lightweight architecture and zero-cost operating philosophy that make Echo Grid practical in the first place.

---

**Document status:** Implementation blueprint
**Current stage:** Phase 1 — Foundation and Existing-Code Audit — complete. Repository inspection, owner-provided Cloudflare Pages dashboard configuration, production homepage, username API, invalid-username response body, two-source My Feed/Community aggregation across pagination, and iframe rendering are recorded in `docs/PHASE-1-FOUNDATION-AUDIT.md`. The BBC custom RSS endpoint returns entries, but content normalization fails; this and the incomplete HTML entity decoding are recorded for the planned feed-parser phase. Phase 1 completion does not imply every application feature has been exhaustively tested.
**Release status:** Not yet started
**Source repository:** https://github.com/MikkyPrestige/echo-grid

**Important:** This document defines the intended scope and direction. Implementation details must be validated against the current codebase before changes are made. It is the source of truth for tracking this release, and any approved scope changes should be recorded here.
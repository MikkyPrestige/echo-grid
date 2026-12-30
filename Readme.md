# Echo Grid

A lightweight, embeddable social feed widget that renders an X (Twitter) user's timeline as a clean, filterable grid. Powered by RSSHub and deployed on Cloudflare Pages.

**Live:** https://echo-grid.pages.dev

Visit a user's timeline directly:

```text
https://echo-grid.pages.dev/username
```

---

## How It Works

Echo Grid is a thin rendering layer on top of an RSS feed. It does **not** communicate with the X API directly.

```text
┌─────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   Browser   │ ───▶ │  Echo Grid       │ ───▶ │     RSSHub      │ ───▶ X (Twitter)
│  /username  │      │  Cloudflare      │      │  (self-hosted)  │
│             │      │  Pages Function  │      │                 │
└─────────────┘      └──────────────────┘      └─────────────────┘
                            │
                            ▼
                     RSSHUB_BASE
                  (Environment Variable)
```

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| Frontend | `public/` | UI, filtering, pagination, theming |
| API | `functions/api/rss.js` | Fetches RSS XML, normalizes it to JSON |
| Feed source | RSSHub instance | Communicates with X and returns RSS |
| Hosting | Cloudflare Pages | Serves the frontend and runs API Functions |
| Configuration | Cloudflare Variables and Secrets | Stores the RSSHub base URL |

### Username Routing

When someone visits:

```text
https://echo-grid.pages.dev/username
```

The frontend extracts the username and requests:

```text
/api/rss?username=username
```

The Pages Function reads `RSSHUB_BASE` and constructs the corresponding RSSHub URL:

```text
https://rss-hub-orcin-one.vercel.app/twitter/user/username
```

The RSS response is fetched, parsed and returned as JSON to the frontend.

Cloudflare Pages handles unmatched frontend routes through its default SPA fallback. No Vercel rewrite configuration is required.

**The critical dependency is the RSSHub instance.** If it goes down, its X credentials become invalid, or its route stops working, Echo Grid may display *"No tweets found"* even though the widget itself is functioning correctly.

---

## Features

- Direct username-based feed access.
- Custom RSS feed support.
- Multiple feed support.
- Search and filter tweets by text.
- Save and manage filter tags.
- Persistent filter preferences using localStorage.
- Light and dark theme detection.
- Paginated tweet display.
- Tweet images and author avatars.
- Relative timestamps.
- Activity indicator for recent posts.
- Shareable URLs with filter parameters.
- Embeddable through a single URL.

---

## Deploy

Echo Grid is deployed using **Cloudflare Pages** and GitHub integration.

### 1. Connect the repository

1. Open the Cloudflare dashboard.
2. Navigate to **Workers & Pages**.
3. Select **Create application** and choose Pages.
4. Select **Import an existing Git repository**.
5. Connect your GitHub account if necessary.
6. Select the Echo Grid repository.

### 2. Configure build settings

Use the following configuration:

| Setting | Value |
| :--- | :--- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `exit 0` |
| Build output directory | `public` |

The `functions/` directory must remain at the repository root, not inside `public/`.

### 3. Configure the RSSHub environment variable

Navigate to:

**Cloudflare Dashboard → Workers & Pages → Echo Grid → Settings → Variables and Secrets**

Add the following variable:

| Variable | Example |
| :--- | :--- |
| `RSSHUB_BASE` | `https://rss-hub-orcin-one.vercel.app` |

Use the base URL of your RSSHub instance without `/twitter/user/` or a trailing slash.

Configure this variable for both Production and Preview environments if you want username feeds to work in both.

The variable is read by the Pages Function at runtime. There is no hardcoded RSSHub fallback in the frontend.

Changes to environment variables take effect on the next deployment.

### 4. Deploy

Save the configuration and deploy.

Cloudflare automatically deploys subsequent changes pushed to the connected production branch.

### 5. Access Echo Grid

Once deployment succeeds:

```text
https://echo-grid.pages.dev
```

Visit a user's feed:

```text
https://echo-grid.pages.dev/<x-username>
```

---

## Custom RSS Feeds

Echo Grid also supports feeds that do not use the default RSSHub username route.

### Single feed

```text
https://echo-grid.pages.dev/?feed=ENCODED_RSS_URL
```

Example:

```text
https://echo-grid.pages.dev/?feed=https%3A%2F%2Fexample.com%2Ffeed.xml
```

### Multiple feeds

```text
https://echo-grid.pages.dev/?feeds=ENCODED_URL_1,ENCODED_URL_2
```

Multiple feeds are displayed through the Community mode.

Custom RSS feeds are fetched through the same Pages Function, using the `url` query parameter.

---

## Embedding

Echo Grid can be embedded into another website using an iframe.

```html
<iframe
  src="https://echo-grid.pages.dev/username"
  title="Echo Grid social feed"
  loading="lazy"
  style="width: 100%; height: 720px; border: 0;"
></iframe>
```

Replace `username` with the X username whose timeline you want to display.

---

## Project Structure

```text
.
├── functions/
│   └── api/
│       └── rss.js          # Cloudflare Pages Function: RSS → JSON
│
├── public/
│   ├── index.html          # Application markup
│   ├── script.js           # State, configuration, filtering, rendering
│   └── styles.css          # Application styling
│
├── .dev.vars               # Local environment variables (not committed)
├── .gitignore
└── Readme.md
```

### Important Files

| File | Purpose |
| :--- | :--- |
| `functions/api/rss.js` | Handles RSS requests, fetches feeds and converts XML into JSON |
| `public/index.html` | Main application structure |
| `public/script.js` | Handles frontend functionality and username routing |
| `public/styles.css` | Controls layout, appearance and responsive styling |
| `.dev.vars` | Optional local environment configuration |
| `.gitignore` | Excludes local development files |

---

## Troubleshooting

### Symptom: "No tweets found"

This can originate from either the RSSHub instance or Echo Grid's RSS parsing.

Follow this diagnostic process.

#### Step 1 — Test RSSHub directly

Open the RSSHub URL in a browser:

```text
https://rss-hub-orcin-one.vercel.app/twitter/user/YOUR_HANDLE
```

| What you see | Meaning | Next step |
| :--- | :--- | :--- |
| Valid RSS XML with `<item>` entries | RSSHub is returning feed data | Step 2 |
| Empty feed / no `<item>` entries | Upstream route or authentication issue | Step 3 |
| **Twitter API error: 403** | **Possible invalid or rate-limited X authentication token** | Step 3 |
| 500 / hosting error / timeout | RSSHub deployment problem | Step 4 |

#### Step 2 — Test Echo Grid's API

Open:

```text
https://echo-grid.pages.dev/api/rss?username=YOUR_HANDLE
```

Expected response: a JSON array containing the parsed feed entries.

For example:

```json
[
  {
    "id": "123456789",
    "title": "Example post",
    "text": "Example tweet content",
    "createdAt": "2026-01-01T12:00:00.000Z",
    "url": "https://x.com/example/status/123456789",
    "authorName": "Example User",
    "authorHandle": "@example",
    "avatarUrl": "https://example.com/avatar.jpg",
    "imageUrl": null,
    "platform": "x"
  }
]
```

The example illustrates the expected response structure.

Interpret the result:

| Response | Meaning |
| :--- | :--- |
| JSON array containing posts | API is working |
| `[]` | Upstream fetch failed, feed is empty, or parsing found no entries |
| HTTP 500 mentioning `RSSHUB_BASE` | Environment variable is missing or incorrectly configured |
| HTTP 400 | Invalid request parameters |

If RSSHub returns valid XML but Echo Grid returns an empty array, inspect the RSS parser in `functions/api/rss.js` against the actual XML structure.

#### Step 3 — Refresh the X authentication token

This addresses authentication-related `403` errors.

1. **Get a fresh `auth_token`:**
   - Log into `x.com` in a desktop browser.
   - Open Developer Tools (`F12` or `Ctrl+Shift+I`).
   - Open the Application tab (Chrome/Edge) or Storage tab (Firefox).
   - Navigate to Cookies → `https://x.com`.
   - Locate the `auth_token` cookie.

2. **Update the RSSHub environment variable:**
   - Open the hosting provider's dashboard for your RSSHub deployment.
   - Navigate to its environment variables.
   - Update `TWITTER_AUTH_TOKEN` with the fresh token.
   - Where supported, multiple tokens can be comma-separated to allow rotation.

3. **Redeploy RSSHub:**
   - Trigger a full redeployment so the new environment variable is loaded.

4. **Verify:**
   - Revisit the RSSHub URL from Step 1.
   - Confirm that RSS XML with feed entries is returned.

**Important:** `TWITTER_AUTH_TOKEN` belongs to the RSSHub deployment, not Echo Grid. Never commit or expose this token in the Echo Grid repository.

#### Step 4 — RSSHub deployment is broken

If RSSHub itself returns a hosting error or times out:

- Check the hosting provider's deployment logs.
- Check the RSSHub application logs for runtime errors.
- Verify that its environment variables are correctly configured.
- Redeploy RSSHub if necessary.
- Check whether the RSSHub Twitter route remains compatible with X.

If your RSSHub instance is still deployed on Vercel, its deployment and function logs remain in your Vercel dashboard.

Migrating Echo Grid to Cloudflare Pages does not automatically migrate RSSHub.

#### Step 5 — Echo Grid deployment or parsing issue

If RSSHub works but Echo Grid does not:

1. Open browser Developer Tools.
2. Navigate to the Network tab.
3. Refresh the affected Echo Grid page.
4. Find the API request.

For username feeds:

```text
/api/rss?username=YOUR_HANDLE
```

For custom feeds:

```text
/api/rss?url=...
```

Inspect the response and status code.

If the API returns valid JSON containing posts but the interface remains empty, investigate `public/script.js` and the frontend rendering logic.

Also check the Cloudflare Pages Function logs for runtime errors.

---

### Symptom: RSSHUB_BASE is not configured

Username-based feeds require the `RSSHUB_BASE` environment variable.

Check:

1. Cloudflare Dashboard → Workers & Pages.
2. Select Echo Grid.
3. Open Settings → Variables and Secrets.
4. Confirm that `RSSHUB_BASE` exists.
5. Confirm that its value points to the correct RSSHub instance.
6. Verify that it is configured for the relevant deployment environment.

After changing the variable, trigger a new deployment.

### Symptom: Feed works for some users but not others

Possible causes include:

- X authentication rate-limiting.
- Expired or invalid authentication tokens.
- Account privacy or availability.
- RSSHub route failures.

Check the upstream RSSHub feed before investigating the Echo Grid frontend.

### Symptom: Intermittent 403 errors

This may indicate rate-limiting on the X authentication token.

RSSHub may temporarily disable a token following repeated failures.

Refresh the token or configure token rotation if supported by your RSSHub deployment.

---

## Quick Reference — Error → Cause

| Error / Symptom | Possible cause | Recommended action |
| :--- | :--- | :--- |
| `Twitter API error: 403` | Expired or rate-limited X token | Refresh authentication token |
| `No valid Twitter token found` | Missing RSSHub authentication variable | Configure `TWITTER_AUTH_TOKEN` |
| `This account doesn't exist` | Invalid username, unavailable account or possible rate-limiting | Verify account and RSSHub logs |
| Empty feed, no error | Upstream route failure or changed RSS structure | Inspect RSSHub output |
| `RSSHUB_BASE is not configured` | Missing Pages environment variable | Configure `RSSHUB_BASE` |
| RSSHUB_BASE configuration error | Invalid base URL | Correct the Cloudflare variable |
| Echo Grid API returns `[]` | Empty upstream feed, failed fetch or parsing issue | Test RSSHub directly |
| Pages Function HTTP 500 | Configuration or runtime failure | Check Cloudflare Function logs |
| RSSHub hosting 500 / timeout | Upstream hosting problem | Check RSSHub deployment logs |

---

## Security Considerations

The custom RSS endpoint accepts externally supplied HTTP(S) feed URLs.

```text
/api/rss?url=...
```

Because this endpoint fetches external resources, it should not be treated as a private or unrestricted proxy.

Before making the service widely available, consider:

- Restricting permitted feed hosts.
- Preventing access to private and internal network addresses.
- Adding appropriate request limits and abuse protection.
- Improving error reporting without exposing sensitive upstream information.

Keep authentication credentials exclusively in the environment of the service that requires them.

---

## Roadmap

- [ ] Evaluate alternative hosted feed providers to reduce RSSHub authentication maintenance.
- [ ] Improve `functions/api/rss.js` error handling so upstream failures can be distinguished from genuinely empty feeds.
- [ ] Surface diagnostic messages in the UI when an upstream feed is unavailable.
- [ ] Improve resilience against RSSHub outages and rate-limiting.
- [ ] Accessibility pass: keyboard navigation for pagination and ARIA labels on filter chips.

---

## Maintenance Checklist

Run this checklist when a feed stops updating:

- [ ] Open the RSSHub URL for the affected username.
- [ ] Confirm whether valid RSS XML and `<item>` entries are returned.
- [ ] If RSSHub returns `403`, investigate and refresh `TWITTER_AUTH_TOKEN`.
- [ ] Test the Echo Grid API endpoint.
- [ ] If the API returns `[]`, inspect the upstream response and RSS parser.
- [ ] Confirm that `RSSHUB_BASE` is configured in Cloudflare Pages.
- [ ] Check Cloudflare Pages Function logs for runtime errors.
- [ ] Check RSSHub deployment logs if the upstream service is failing.
- [ ] Verify that the affected feed works again.

---

## Technologies

- HTML5
- CSS3
- Vanilla JavaScript
- Cloudflare Pages
- Cloudflare Pages Functions
- RSSHub
- RSS XML

---

**Echo Grid** — A cleaner way to follow the conversations that matter.
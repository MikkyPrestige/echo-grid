```
# Echo Grid

A lightweight, embeddable social feed widget that renders an X (Twitter) user's timeline as a clean, filterable grid. Deploy to Vercel, embed with a single URL.

```
https://echo-grid.prestige.pages.dev/username
```

---

## How It Works

Echo Grid is a thin rendering layer on top of an RSS feed. It does **not** talk to the X API directly.

```
┌─────────────┐      ┌──────────────┐      ┌─────────────────┐
│   Browser   │ ───▶ │  Echo Grid   │ ───▶ │     RSSHub      │ ───▶ X (Twitter)
│  /username  │      │  /api/rss    │      │  (self-hosted)  │
└─────────────┘      └──────────────┘      └─────────────────┘
```

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| Frontend | `public/` | UI, filtering, pagination, theming |
| API | `api/rss.js` | Fetches RSS XML, normalizes to JSON |
| Feed source | RSSHub instance | Talks to X, returns RSS |
| Routing | `vercel.json` | Maps `/username` → `/?feed=...` |

**The critical dependency is the RSSHub instance.** If it goes down or its X credentials go stale, Echo Grid will show *"No tweets found"* — even though the widget itself is fine.

---

## Deploy

1. Fork this repo and import it to Vercel.
2. Set the environment variable pointing at your RSSHub instance:

   | Variable | Example |
   | :--- | :--- |
   | `RSSHUB_BASE` | `https://rss-hub-orcin-one.vercel.app` |

   (If not set, the code falls back to the hardcoded default in `script.js`.)
3. Deploy.
4. Visit `https://your-app.vercel.app/<x-username>`.

---

## Project Structure

```
.
├── api/
│   └── rss.js          # Serverless RSS → JSON proxy
├── public/
│   ├── index.html
│   ├── script.js       # State, filtering, rendering
│   └── styles.css
├── vercel.json         # /:username rewrite
└── README.md
```

---

## 🚨 Troubleshooting

### Symptom: "No tweets found"

**99% of the time this is an RSSHub problem, not an Echo Grid problem.**

Follow this decision tree:

#### Step 1 — Test RSSHub directly

Open your RSSHub URL in a browser:

```
https://rss-hub-orcin-one.vercel.app/twitter/user/YOUR_HANDLE
```

| What you see | Meaning | Go to |
| :--- | :--- | :--- |
| Valid RSS XML with `<item>` entries | RSSHub is fine; Echo Grid parsing issue | Step 4 |
| Empty feed / no `<item>` entries | RSSHub route broken or token rate-limited | Step 2 |
| **"Twitter API error: 403"** | **X auth token expired/invalid** | **Step 2** |
| 500 / Vercel error page / timeout | RSSHub deployment broken | Step 3 |

#### Step 2 — Refresh the X auth token (most common fix)

This is the fix for the `403` error.

1. **Get a fresh `auth_token`:**
   - Log into **x.com** in a desktop browser.
   - Open DevTools (`F12` / `Ctrl+Shift+I`).
   - **Application** tab (Chrome/Edge) or **Storage** tab (Firefox).
   - **Cookies** → `https://x.com`.
   - Copy the value of the **`auth_token`** cookie.

2. **Update Vercel env var:**
   - Vercel dashboard → your **RSSHub** project → **Settings** → **Environment Variables**.
   - Edit **`TWITTER_AUTH_TOKEN`** with the new value.
   - Multiple tokens: comma-separate them (`token1,token2,token3`) — this is the single best defence against rate-limiting.

3. **Redeploy RSSHub:**
   - Vercel → Deployments → **Redeploy** (must be a full redeploy, not just a restart, so the new env var is picked up).

4. **Verify:**
   - Re-run the Step 1 URL. You should see RSS XML with items.

#### Step 3 — RSSHub deployment is broken

Try, in order:
- **Redeploy** the RSSHub project on Vercel (Deployments → Redeploy).
- **Check the Vercel function logs** for build/runtime errors (common culprits: `ERR_REQUIRE_ESM`, Node version drift, path alias failures).
- If it keeps breaking: **migrate off Vercel.** Vercel's serverless runtime is a poor long-term host for RSSHub. Recommended alternatives:
  - Docker on a small VPS (most reliable)
  - Railway
  - Render
  - Fly.io

#### Step 4 — Echo Grid parsing issue (rare)

If RSSHub returns valid XML but Echo Grid shows nothing:
- Open browser DevTools → **Network** → look at the `/api/rss?url=...` request.
- Check the JSON response:
  - `[]` → API couldn't parse the feed. Inspect `api/rss.js`'s regex/selectors against a sample of the current XML.
  - Error status → check Vercel function logs for `api/rss`.
- Confirm the feed URL in the request matches what you see in Step 1.

---

### Symptom: Feed works for some users but not others

Usually **rate-limiting on a single token.** Add more tokens to `TWITTER_AUTH_TOKEN` (comma-separated) so RSSHub can rotate.

### Symptom: Intermittent 403s that resolve on their own

Rate-limiting lockout. RSSHub temporarily disables a token after repeated failures. Either wait it out or add more tokens.

---

## Quick Reference — Error → Cause

| Error | Cause | Fix |
| :--- | :--- | :--- |
| `Twitter API error: 403` | Expired/invalid `auth_token` | Refresh token (Step 2) |
| `No valid Twitter token found` | Env var missing or unset | Set `TWITTER_AUTH_TOKEN` |
| `This account doesn't exist` | Often a **rate-limited** token, not a real 404 | Refresh / rotate token |
| Empty feed, no error | Route broken upstream or X layout changed | Check RSSHub logs; update RSSHub |
| Vercel 500 / timeout | Deployment broken | Redeploy; consider migrating |

---

## Roadmap

- [ ] Replace self-hosted RSSHub with a **hosted feed provider** (e.g., RSS.app) to eliminate token-maintenance entirely.
- [ ] Improve `api/rss.js` error handling — return a distinguishable error state instead of `[]` so the frontend can say *"Feed temporarily unavailable"* instead of *"No tweets found."*
- [ ] Surface a small diagnostic message in the UI when the upstream feed fails.
- [ ] Optional: per-deployment RSSHub base URL via env var (partially done).
- [ ] Accessibility pass: keyboard nav for pagination, ARIA labels on chips.

---

## Maintenance Checklist

Run this when the feed goes quiet:

- [ ] Open the RSSHub URL for the affected handle — does it return items?
- [ ] If not, check the error message against the table above.
- [ ] If `403` → refresh `TWITTER_AUTH_TOKEN` and redeploy RSSHub.
- [ ] If still broken → check RSSHub Vercel logs.
- [ ] Consider adding more tokens if the same fix keeps recurring.
```
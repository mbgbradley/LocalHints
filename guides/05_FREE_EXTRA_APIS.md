# Guide 05: The other free services (ZIP, address check, email, hosting)

Short guide. Do the parts you need. **Part C (email) is the one to do soon.**

## Part A: ZIP code lookup (nothing to do)

- The "Where are you?" box looks up ZIP codes with `api.zippopotam.us`. It is free, needs **no account and no key**, and covers the US.
- It runs in the shopper's browser. There is nothing to set up.
- If it ever stops working, shoppers see "We could not look up that ZIP code right now." They can still use "Use my current location".
- Plan B if it dies: tell Claude, and we add a small built-in table of ZIP centers.

## Part B: Address check (optional, the current one is NOT free)

**What it is for:** when a shop signs up, it checks that the address is real and puts the pin in the right spot.

**Today:** the Worker setting `GOOGLE_MAPS_API_KEY` turns on Google's Geocoding service. Google asks for a billing
account (a credit card) and gives a monthly free allowance. Check Google's current pricing page before you turn it on.
If you leave the setting empty, the address check is simply off, and the app still works (the pin position falls back to what the shop typed).

**Free alternatives (not built yet; ask Claude to switch it in V10 if you want):**

| Service | Cost | Good for | Catch |
|---|---|---|---|
| US Census Geocoder (`geocoding.geo.census.gov`) | Free, no key | US street addresses | US only; slower |
| Nominatim (OpenStreetMap) | Free, no key | Worldwide | Strict fair-use rules: about one request per second, and you must identify your app. Fine for a pilot, not for heavy use. |

**If you want to keep Google:**
- [ ] 1. Open `https://console.cloud.google.com` → your project (same one as the wallet is fine) → **APIs & Services → Library** → enable **Geocoding API**.
- [ ] 2. **Billing**: link a billing account when asked. (Set a **budget alert** under Billing → Budgets & alerts, for example $5, so you are never surprised.)
- [ ] 3. **APIs & Services → Credentials → Create credentials → API key**.
- [ ] 4. Click the new key → **API restrictions → Restrict key → Geocoding API only**. Save. Because this key is only used by your Worker (not in the web page), also leave "Application restrictions" as None.
- [ ] 5. Cloudflare → your Worker → Settings → Variables and Secrets → add **Secret** `GOOGLE_MAPS_API_KEY`. **Deploy**.

## Part C: Email (password reset, team invites, admin reset) - do this soon

LocalHints sends email through **Resend** (`resend.com`). The free plan is enough to start. (Check Resend's
current free limits when you sign up.)

**Important honest note:** to send email *from your own address* (like `hello@yourshop.com`), you must own a
domain name, which costs about $10 to $15 per year. Without a domain you can only send test emails to your own
Resend sign-up address. That is fine for trying it out, but real users will not get the emails.

### C1: Test version (no domain, free)

- [ ] 1. Go to `https://resend.com` → **Sign up** (use the email you want test emails sent to).
- [ ] 2. Open **API Keys** → **Create API Key** → name `localhints` → permission **Sending access** → **Add**.
- [ ] 3. **Copy the key now** (it starts with `re_`). Resend only shows it once. Put it in your private notes.
- [ ] 4. Cloudflare → Worker → Settings → Variables and Secrets → add:

| Type | Name | Value |
|---|---|---|
| **Secret** | `RESEND_API_KEY` | the `re_...` key |
| Text | `EMAIL_FROM` | `LocalHints <onboarding@resend.dev>` |
| Text | `SITE_URL` | your site address including the folder, e.g. `https://yourname.github.io/localhints` |
| Text | `ADMIN_EMAIL` | the same email you signed up to Resend with |

- [ ] 5. **Deploy**.
- [ ] 6. On the admin page, click **Forgot password**. **You should see** an email arrive at `ADMIN_EMAIL` within a minute (check spam).

### C2: Real version (with your own domain)

- [ ] 1. Buy a domain (for example at Cloudflare Registrar, Namecheap, or Porkbun).
- [ ] 2. Resend → **Domains → Add Domain** → type your domain.
- [ ] 3. Resend shows a few **DNS records**. Add each one exactly at the place where you manage the domain's DNS (if the domain is at Cloudflare: **DNS → Records → Add record**).
- [ ] 4. Back in Resend, click **Verify**. It can take a few minutes up to a day. **You should see** the status turn to **Verified**.
- [ ] 5. Change the Worker setting `EMAIL_FROM` to `LocalHints <hello@yourdomain.com>`. **Deploy**.
- [ ] 6. Test again with **Forgot password** and a **team invite**.

### If it did not work
- No email, no error: check `RESEND_API_KEY` is a **Secret** with no spaces, and you clicked **Deploy**.
- Email goes to spam: finish the DNS records in C2 (they prove the email is really from you).
- "You can only send testing emails to your own email address": you are still on the test sender. Do C2.

## Part D: Hosting limits to keep an eye on

| Service | What we use it for | Note |
|---|---|---|
| GitHub Pages | The website | Free for public repositories |
| Cloudflare Workers + KV | The back end and the data | Free allowance exists. **Check Cloudflare's current free limits**, especially for KV writes per day. If you start getting errors with a lot of use, the $5 plan removes most limits. |
| unpkg.com | Delivers the MapLibre program | Free. See guide 01 Part E to host it yourself later. |
| OpenFreeMap | Map pictures | Free, no key. See guide 01 Part D for plan B. |

## Part E: Optional paid extras (you can skip these)

- **Claude AI "What to try next"** (`ANTHROPIC_API_KEY`): pay-per-use, small amounts. Leave empty to use the built-in tips.
- **Text messages (SMS)**: not built. Needs a paid provider and written consent from shoppers.

## Checklist at a glance

- [ ] ZIP lookup: nothing to do
- [ ] Decided about the address check (leave off, or switch to a free one with Claude's help)
- [ ] Resend account and API key
- [ ] Four Worker settings added and **Deployed**
- [ ] "Forgot password" email arrived
- [ ] (Later) Domain bought and verified in Resend

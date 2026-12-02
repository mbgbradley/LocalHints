# START HERE: the roadmap (read this first, then pick one guide)

You can do these guides in any spare 20 to 40 minutes. **Each guide stops at a safe place**, so you can quit
in the middle of the day and come back. Every guide has check boxes. Tick them as you go.

> Tip for a tired brain: do **one numbered part at a time**. When a part says "You should see", stop and make
> sure you really see it before moving on. If you do not, go to the "If it did not work" box under that part.

## What each guide does and what it costs

| # | Guide | What you get | Cost | Time |
|---|---|---|---|---|
| 01 | `01_MAP_MAPLIBRE.md` | The deal map (already built into V9). Nothing to sign up for. | Free | 10 min to test |
| 02 | `02_GOOGLE_WALLET.md` | "Add to Google Wallet" button works for Android phones | Free | 1 to 2 hours, plus Google's review wait |
| 03 | `03_APPLE_WALLET.md` | The accounts and files needed for "Add to Apple Wallet" on iPhones | **$99 per year** | 1 to 2 hours, plus Apple's sign-up wait |
| 04 | `04_WALLET_NOTIFICATIONS.md` | How a shop sends a message to people who saved its deal. This is the idea that makes LocalHints special. Read it once, no setup. | Free to read | 30 min |
| 05 | `05_FREE_EXTRA_APIS.md` | Email (password resets, team invites), address check, ZIP lookup | Mostly free | 30 to 60 min |

## Suggested order

1. **Test the map** (guide 01). It is already working. Just look at it on your phone.
2. **Read guide 04** so you understand where we are going.
3. **Google Wallet** (guide 02). Free, so you can start now. Google reviews your request, which takes days. Start early.
4. **Apple Developer account** (guide 03, Part A only). Apple's sign-up can take a day or two to approve. Start it while you wait on Google.
5. **Email** (guide 05, Part C).
6. Come back to Claude and say: **"I finished guide 02"** (or 03, or 05). Then the next version wires the code to
   the accounts you made. Do not paste any secret keys into the chat (see the rule below).

## What is built today, and what needs your accounts first

| Feature | State today |
|---|---|
| Map with MapLibre and OpenFreeMap | **Done (V9)** |
| Save a deal, heart, Favorites, My Deals | Done |
| Google Wallet save link | Built. Switches on when you finish guide 02 Part D |
| Apple Wallet pass file | Built but **unsigned**. A real, signed pass needs guide 03 and the next version |
| Apple "pass updates" and notifications from shops | **Not built yet.** Needs guide 03 first |
| Google Wallet messages from shops | **Not built yet.** Needs guide 02 first |
| Shop "Message my savers" box | **Not built yet.** Designed in guide 04 |
| Email | Built. Switches on when you finish guide 05 Part C |

## The three rules that keep you safe

1. **Never put a secret in GitHub or in the chat.** Secrets are: API keys, the Google `private_key`, Apple
   `.key` / `.p12` / `.p8` files, passwords. Secrets go in **Cloudflare → your Worker → Settings → Variables and
   Secrets**, and you choose the type **Secret** (not "Text").
2. **Write things down as you go.** Make a plain text note on your computer called `localhints-accounts.txt`
   (not in the GitHub folder!). For each account, write: the website, the email you used, and where you saved files.
3. **After you change a Worker setting, click "Deploy" (or "Save and deploy").** The change does nothing until you do.

## Words you will see

- **Issuer**: Google's word for "the company that makes passes" (that is LocalHints).
- **Pass Type ID**: Apple's name tag for LocalHints passes. Looks like `pass.com.yourname.localhints`.
- **Worker**: your Cloudflare program. It is the "back end" of LocalHints.
- **Secret**: a setting nobody else may ever see.
- **API key**: a password a website gives you so your program can use its service.
- **Demo mode / test users**: a safe testing stage. Only people you add can try it.

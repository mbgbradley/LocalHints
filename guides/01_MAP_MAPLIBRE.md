# Guide 01: The map (MapLibre + OpenFreeMap)

**Good news: V9 already contains all of this. There is nothing to sign up for and no key to paste.**
This guide explains what you got, how to test it, and what to do if you ever want to change it.

## What these two names mean

- **MapLibre GL JS** is a free program that *draws* the map in the phone's browser (zoom, drag, pins).
  It does **not** include any map pictures.
- **OpenFreeMap** is a free service that *supplies* the map pictures (the streets, parks, names). It needs
  no account, no key, and no credit card. Its own rules say it is provided as-is and could change or stop,
  so Part D below is your "plan B".

The map style address is one line in `docs/js/consumer.js`:

```js
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
```

## Part A: Test the map (10 minutes)

- [ ] 1. Open your LocalHints site on your **phone** (use the internet, not airplane mode).
- [ ] 2. Tap the **Map** tab at the bottom.
- [ ] 3. **You should see** a street map and round colored pins with emoji, and zoom buttons (+ and −) at the top right.
- [ ] 4. Tap a pin. **You should see** a white box with the shop name, its deals, and a small heart next to each deal.
- [ ] 5. Tap the heart. **You should see** the heart turn red, and the pin's outline turn **red** (it was white).
- [ ] 6. Tap the red heart. **You should see** the heart and the outline go back to normal.
- [ ] 7. Tap the deal's name in the box. If you hearted it, its pass opens. If not, the deal details open.
- [ ] 8. Tap **Set location**, type a ZIP code, tap **Use my zip code**. **You should see** the map move to that ZIP, with a blue dot.
- [ ] 9. Look at the bottom right of the map. **You should see** a small "i" or text with "OpenFreeMap" and "OpenStreetMap". **Leave this credit alone.** Those services require it.

### If it did not work

| What you see | What to do |
|---|---|
| Gray empty box and the words "The map pictures could not load right now" | Your internet or OpenFreeMap is down. Wait a few minutes and reload. If it stays broken, do Part D. |
| Words "This phone or browser cannot draw the map (it needs WebGL)" | Very old phone or a browser with graphics turned off. Try Chrome or Safari. The list still works. |
| Words "The map needs an internet connection to load" | The map program could not download. Check your connection. |
| Pins but no street pictures | Reload. If it keeps happening, open `https://tiles.openfreemap.org/styles/liberty` in a browser tab. If that page does not show a block of text, the service is down. |
| Nothing at all, no error | Open the browser's developer console (on a computer: F12 → Console) and send Claude the red text. |

## Part B: What changed from the old map (so you are not surprised)

- The old map used Leaflet pictures from CARTO. The new one uses MapLibre and OpenFreeMap. Pins look the same.
- The map is drawn with WebGL, so it is smoother to zoom and drag.
- The popup (the white box) has a close **X** at the top right and a heart next to each deal.
- The pin turns **red-outlined** when you have hearted any deal at that shop.
- Only one popup is open at a time.

## Part C: Make your own pin look different (optional)

Pins are made in `docs/js/consumer.js`, inside the function `drawPins`, in the line that starts with
`el.innerHTML = ...`. Colors there are normal CSS colors. If you change it, **bump the cache number**: open
`docs/sw.js` and change `localhints-v7` to `localhints-v8` so phones pick up the change.

## Part D: Plan B if OpenFreeMap ever stops

You only change **one line** (`MAP_STYLE`). Pick one:

### Option 1: MapTiler (easiest, free tier, needs an account)

- [ ] 1. Go to `https://cloud.maptiler.com` and create a free account.
- [ ] 2. Open **Account → API keys**. Copy the default key (or create one named `localhints`).
- [ ] 3. **Restrict the key**: edit the key and add your website address (for example `yourname.github.io`) as the allowed origin. This stops strangers from using your key.
- [ ] 4. Open `docs/js/consumer.js` on GitHub (pencil icon) and change the line to:
  `const MAP_STYLE = 'https://api.maptiler.com/maps/streets-v2/style.json?key=PASTE_YOUR_KEY';`
- [ ] 5. Commit. Wait a minute. Reload the site on your phone.
- Note: a map key in a website is visible to anyone who views the page source. That is normal for maps, which is why step 3 matters. Check MapTiler's current free-plan rules (some free plans do not allow commercial use) before you rely on it.

### Option 2: Host your own tiles (free, more work)

Protomaps lets you serve a map from a single file on Cloudflare R2 (Cloudflare's file storage, which has a free
allowance). It takes about an hour and some command-line work. Ask Claude to walk you through it if you ever need it.

## Part E: Keeping things legal and kind

- Keep the attribution text on the map. Do not hide it with CSS.
- Do not hammer the tile server. We do not: the map only loads the tiles for what is on screen.
- The map program is downloaded from `unpkg.com` (a free code library site). If you want it to be fully under your control later, you can copy the two files into the `docs` folder and change `loadMapLibre` in `docs/js/ui.js` to point there.

# Guide 04: How a shop sends messages to people who saved its deal

**This is the idea that makes LocalHints special.** A shopper saves a deal to their phone's wallet. Later, the
shop can send a short message ("Fresh batch of cookies at 3pm, deal still on!") and it shows up on the shopper's
lock screen, even though the shopper never installed an app.

This guide is for **reading and deciding**. There is no setup in it. It tells you what is possible, what the
limits are, how we will build it, and what choices are yours.

> Status: **designed, not built.** It needs guide 02 (Google, free) and guide 03 (Apple, $99/year) first.
> The Android half can be built as soon as guide 02 works.

---

## 1. The two ways a saved pass can notify someone

| | Way 1: **Messages** (the shop decides when) | Way 2: **Nearby** (the phone decides when) |
|---|---|---|
| What happens | The shop writes a short message. The phone shows it. | The pass pops onto the lock screen when the shopper is near the shop. |
| Who triggers it | The shop, through LocalHints | The phone, by itself |
| Sound? | Yes, like a normal notification (if the shopper allows it) | Apple: quiet suggestion, no sound. Google: Google decides. |
| Our control | High, but with limits | Low. It is a bonus. |
| Already built? | No | **Yes.** Each pass already carries the shop's location (about 300 m on Apple). |

## 2. How Way 1 works on each phone

### Android (Google Wallet)

1. The shop's message goes to the Google Wallet API as a message on the pass, marked **TEXT_AND_NOTIFY**.
2. Google shows a notification. When tapped, Wallet opens the pass with a "View message" banner.
3. Google can attach a message to one pass, or to a whole pass *class* (every pass in it). Today all LocalHints passes share one class, so to message "everyone who saved this deal" we send one request per saved pass. (Later we may give each deal its own class so one request is enough.)

**Google's limits:**
- At most **3 buzzing messages per pass in any 24 hours**. Going over gives an error, and you must switch to a quiet message type.
- The shopper must have **notifications turned on** for their wallet passes.
- Google decides how the notification looks. We cannot change it.
- Messages must follow Google's acceptable-use policy. Keep it honest.

### iPhone (Apple Wallet)

Apple works differently. There is no "send a message" button. Instead the **pass changes**, and the phone tells the shopper about the change:

1. When the shopper adds the pass, their iPhone **registers** with *our server* ("I hold pass 123, here is my push address").
2. When the shop writes a message, we **change a field** on the pass (a field called "Latest from the shop").
3. That field has a **change message** setting (`"changeMessage": "%@"`). It means "when this field changes, show the new text as a notification".
4. We send Apple a tiny empty push. Apple wakes the phone. The phone asks our server for the new version of the pass, and shows the notification.

**Apple's catches:**
- A notification only appears if the changed field has a `changeMessage`. We will add one to the "Latest from the shop" field (we already use `changeMessage` on the offer and stamps fields).
- The push has to be sent with the certificate used to sign the pass, and only works in Apple's production environment.
- Reports from other developers say iPhones sometimes stop fetching updates after a burst of pushes. So do not send lots of messages.
- The shopper can turn off notifications for a pass, or delete the pass. If deleted, the phone tells our server and we stop.
- Apple gives no "was it seen" receipt. We will know the push was accepted, not that it was read.

### What the shopper sees

- **Android:** a Google Wallet notification, then a banner on the pass.
- **iPhone:** a lock-screen notification with the shop's text, then the updated pass.

## 3. What LocalHints will build (the "Message my savers" feature)

### On the business page (new button on a deal: **Message savers**)

1. Shop opens a deal that has saves → taps **Message savers**.
2. Sees: "**N people saved this deal and allowed messages.**" (This number only counts people who ticked the box in section 4.)
3. Types a message. **Limit 80 characters.** No links, no phone numbers (keeps it simple and safe).
   - Examples shown under the box: "Fresh cookies out at 3pm", "Last 10 coffees at half price today".
4. Taps **Send**. Sees: "Sent to N people" and the message appears in the shop's **Messages sent** list with the time.

### Rules we will put in (these are ours; you can change the numbers)

| Rule | Default | Why |
|---|---|---|
| Messages per deal per day | 1 | Protects shoppers and Google's limit of 3 |
| Messages per shop per week | 3 | Prevents spam |
| Only on a live deal | Yes | Do not message about ended deals |
| Quiet hours | No messages between 9pm and 8am **shop's local time** | Nobody wants a 2am buzz |
| New shops: held for review | Admin approves the first 3 messages | Stops abuse early |
| Shopper can mute one shop | Yes, in the app | Keeps people from deleting passes |
| Shown to the admin | Every message, who sent it, how many received | Accountability, same spirit as the redemption log |

### On the shopper side

- At the moment they add the pass to their phone wallet: a clear checkbox, **ticked only by them**:
  "Let [Shop] send me deal updates through my wallet." This must be a real choice. No pre-ticked boxes.
- In **My Deals**, each pass shows "Updates: on/off". Tapping turns it off, and we stop sending to that pass.
- Anyone who never added the pass to Apple/Google Wallet still gets the message in the **Alerts** tab in LocalHints (already built).

### What we store (small)

- `walletRegistrations`: for each Apple pass: `{passSerial, deviceId, pushToken, createdAt}`.
- `savers`: `{passId, updatesAllowed, mutedUntil}`.
- `shopMessages`: `{id, bizId, dealId, text, sentAt, sentToCount, status: sent|held|rejected}`.
- Admin screen lists `shopMessages`.

## 4. Privacy and rules checklist (please read once)

- [ ] Shoppers choose to receive messages. The default is **off**.
- [ ] Every message screen says who it is from. We never show a shopper's name or phone to a shop.
- [ ] We keep only what is needed: a device id and push address for Apple passes, and we delete them when the pass is removed.
- [ ] The shop never sees who exactly got the message, only a count.
- [ ] Put a short plain-English privacy page on the site that explains this before launch.
- [ ] Google and Apple can both review how you use passes. Keep every pass tied to a real deal.
- [ ] If you ever add text messages (SMS), that needs separate written consent and a "reply STOP" rule in the US.

## 5. What we still need to check when building (so nothing is promised that is not true)

| Question | Plan |
|---|---|
| Can a Cloudflare Worker send Apple's pass pushes? They need a certificate-based connection to Apple. | We test it. If not, we use a tiny helper program on a free hosting plan that the Worker calls. |
| Does the free Cloudflare KV allowance handle the writes? Messages and registrations add writes. | Check Cloudflare's current free limits. If close, switch to the $5 plan or D1 (see `CLOUDFLARE_WORKER.md`). |
| Will Google approve the pass design for publishing access? | Do guide 02 Part F early and use honest screenshots. |
| How often will iPhones fetch pass updates? | Test with 3 real iPhones before launch. |

## 6. Test plan (when it is built)

1. Save a deal on **your Android**. Tick "Let shops send updates". Send a message from the business page. **Expect** a notification within a minute.
2. Repeat on **your iPhone**. **Expect** a lock-screen notification, and the pass shows the new text.
3. Send 2 messages to the same pass in one day. **Expect** the second one to be refused by our own rule.
4. Turn off updates for the pass. **Expect** nothing arrives.
5. Delete the pass from the phone. **Expect** our server to stop trying that device.
6. Check the admin screen. **Expect** every test message and its counts.
7. Try 9:30pm shop time. **Expect** "Messages can only be sent between 8am and 9pm."

## 7. Your decisions (write answers here, then tell Claude)

- Message length (80 characters is the default): ______
- Limit per deal per day (1): ______  Limit per shop per week (3): ______
- Should new shops be held for review? (recommended yes): ______
- Quiet hours (9pm to 8am): ______
- Is messaging for **all shops or Pro shops only**? ______
- Do you want a **"Message my nearby shoppers"** option too (the existing Neighborhood Drop)? ______

## 8. Order of work

1. Guide 02 (Google). Then Claude builds the Android half (the message API and the whole business-page feature).
2. Guide 03 (Apple). Then Claude builds the iPhone half (signing, update service, pushes).
3. Test with real phones.
4. Admin review and mute controls.
5. Launch to a few friendly shops first.

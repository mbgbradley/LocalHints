# Guide 02: Google Wallet (Android) - free

**Goal:** a shopper on an Android phone taps "Google Wallet" on their pass and the deal lands in their Google Wallet app.

**Cost:** free. **Review:** Google has to approve you before strangers can use it (Part F). Until then only
people you list as *test users* can try it. That is fine for a demo.

**What the code already does:** V9 already builds the pass and the signed "Save to Google Wallet" link
(`walletPayloads` in `docs/js/engine.js`). It switches on by itself when three settings exist on your Worker.
So this guide is *only* about making the accounts and pasting three values.

You will end up with three values. Write them in your notes file as you find them:

| Value | Looks like | Goes into the Worker setting |
|---|---|---|
| Issuer ID | `3388000000022123456` (long number) | `GOOGLE_WALLET_ISSUER_ID` |
| Service account email | `localhints-wallet@my-project.iam.gserviceaccount.com` | `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL` |
| Private key | starts with `-----BEGIN PRIVATE KEY-----` | `GOOGLE_WALLET_PRIVATE_KEY` (**Secret**) |

---

## Part A: Create the Google Wallet issuer account (15 minutes)

- [ ] 1. Open `https://pay.google.com/business/console` and sign in with the Google account you want to own LocalHints. (Use a real account you will keep, not a throwaway.)
- [ ] 2. If it asks you to create a business profile, do it. Use the public business name **LocalHints** (this name can show on passes), your country, and a support email.
- [ ] 3. In the left menu, click **Google Wallet API**.
- [ ] 4. Click **Build your first pass** (or **Get started**) and accept the terms. If it shows a "create issuer account" form, fill in the public name **LocalHints**, a contact email, and finish.
- [ ] 5. **You should see** a page titled "Google Wallet API" with a long number called **Issuer ID** near the top.
- [ ] 6. Copy the Issuer ID into your notes file.

> New issuer accounts start in **demo mode**. Demo mode has the same features as the real thing, but only
> test users can add your passes, and passes show the words **[TEST ONLY]** at the top. That is expected.

### If it did not work
- You do not see "Google Wallet API" in the menu: the business profile is not finished. Click **Business profile** and complete every required box.
- Your country is not offered: Google Wallet is not available everywhere. Tell Claude your country.

## Part B: Turn on the API and make a service account (20 minutes)

A **service account** is a robot login that lets the LocalHints Worker talk to Google.

- [ ] 1. Open `https://console.cloud.google.com` (same Google account).
- [ ] 2. Top left, click the project picker → **New project**. Name it `localhints-wallet`. Click **Create**. Wait about 20 seconds, then make sure that project is selected in the picker.
- [ ] 3. Open the menu (three lines) → **APIs & Services** → **Library**.
- [ ] 4. Search **Google Wallet API**. Click it. Click **Enable**.
- [ ] 5. Menu → **IAM & Admin** → **Service Accounts** → **Create service account**.
- [ ] 6. Name: `localhints-wallet`. Click **Create and continue**. Skip the "grant access" step (click **Continue**), skip the last step (click **Done**).
- [ ] 7. **You should see** your service account in the list, with an email ending in `.iam.gserviceaccount.com`. **Copy that email** into your notes.
- [ ] 8. Click the email → **Keys** tab → **Add key** → **Create new key** → choose **JSON** → **Create**.
- [ ] 9. A file downloads (`localhints-wallet-xxxx.json`). **This file is a secret.** Move it to a private folder on your computer (not the GitHub folder). Never email it or paste it in chat.

### If it did not work
- "You do not have permission to create a service account": you are in a project you do not own. Check the project picker.
- The **Create new key** option is missing or says it is blocked: a Google organization policy may disable keys. Use a personal Google account instead.

## Part C: Let the service account manage your passes (5 minutes)

- [ ] 1. Go back to `https://pay.google.com/business/console`.
- [ ] 2. In the left menu click **Users** → **Invite a user**.
- [ ] 3. Paste the **service account email** from Part B step 7.
- [ ] 4. Set the access level to **Developer**. Click **Invite**.
- [ ] 5. **You should see** the service account in the user list.

### If it did not work
- The invite says the email is not valid: copy the email again from the service account page. It must be the long `...iam.gserviceaccount.com` one.

## Part D: Paste the three values into your Worker (10 minutes)

- [ ] 1. Open the JSON file from Part B in a text editor (Notepad, TextEdit). Find the line that starts `"private_key":`. The value is a very long text in quotes. It begins `-----BEGIN PRIVATE KEY-----\n` and ends `\n-----END PRIVATE KEY-----\n`.
- [ ] 2. Open Cloudflare → **Workers & Pages** → click your LocalHints Worker → **Settings** → **Variables and Secrets** → **Add**.
- [ ] 3. Add these three, one at a time:

| Type | Name | Value |
|---|---|---|
| Text | `GOOGLE_WALLET_ISSUER_ID` | the Issuer ID number |
| Text | `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL` | the service account email |
| **Secret** | `GOOGLE_WALLET_PRIVATE_KEY` | everything inside the quotes after `"private_key":` (do **not** include the quote marks themselves). Leave the `\n` characters exactly as they are. |

- [ ] 4. Click **Deploy** (or **Save and deploy**).
- [ ] 5. Open `https://YOUR-WORKER-ADDRESS/api/health` in a browser. **You should see** text that includes `"googleWallet":true`. If it says `false`, one of the three values is missing or has a typo.

## Part E: Add yourself as a test user and try it (20 minutes)

- [ ] 1. In the Wallet console → **Google Wallet API** → **Manage** tab → **Set up test accounts**.
- [ ] 2. Type the **Gmail address that is signed in on your Android phone**, one per line. Save.
- [ ] 3. On the Android phone, open your LocalHints site and heart a deal (or tap Save).
- [ ] 4. Open **Favorites** → tap the pass → tap **Google Wallet** (the button in the "keep it on your phone" part).
- [ ] 5. **You should see** Google's "Add to Google Wallet" screen with the deal. Tap **Save**.
- [ ] 6. Open the **Google Wallet** app. **You should see** the pass, with **[TEST ONLY]** at the top. Open it and check the shop name, deal text, and QR code.
- [ ] 7. On the shop's **Redeem** screen, scan or type the code to confirm it still redeems.

### If it did not work

| What you see | What it means / what to do |
|---|---|
| No "Google Wallet" button | `/api/health` says `googleWallet:false`. Redo Part D. |
| Google page says "Something went wrong" | Most common: the service account email is not a **Developer** user (redo Part C), or the private key was pasted wrong (missing the `-----BEGIN` or `-----END` line, or quote marks included). |
| "You can't add this pass" | The Gmail you are using is not on the test list (redo Part E step 2). |
| The pass shows but is blank | Tell Claude. Send a screenshot (never the key). |
| It works for you but not a friend | Expected in demo mode. Add the friend as a test user, or do Part F. |

## Part F: Ask Google to let everyone use it ("publishing access") (30 minutes, then wait)

Google says you need these before you ask: a **completed business profile**, **at least one pass class**, and **screenshots of your passes**.
Your first successful save in Part E creates the pass class for you.

- [ ] 1. Take screenshots on your phone: (a) the pass inside Google Wallet, (b) the LocalHints screen with the "Google Wallet" button. Save them on your computer.
- [ ] 2. Wallet console → **Google Wallet API** → find **Request publishing access** (it shows when the prerequisites are met).
- [ ] 3. Fill in the form. Describe LocalHints honestly: "Neighborhood deals saved as passes. A shopper taps save; the shop scans the pass to redeem it."
- [ ] 4. Submit. Google emails you when it is decided. It can take days. You can keep testing in demo mode meanwhile.
- [ ] 5. After approval, the words **[TEST ONLY]** disappear and anyone with an Android phone can save passes.

> Pass rules: only issue passes for real, honest deals. Do not put ads or misleading text on a pass.

## Part G: What comes next (shop messages)

After this guide works, shops can also send a message that appears on a saved pass and **buzzes the shopper's phone**.
That is explained in `04_WALLET_NOTIFICATIONS.md`. Google allows at most **3 buzzing messages per pass per 24 hours**
and the shopper must have Wallet notifications turned on. When you are ready, tell Claude: "Google Wallet is working; build shop messages."

## Checklist at a glance

- [ ] Issuer ID saved in notes
- [ ] Google Wallet API enabled in Google Cloud
- [ ] Service account created, JSON key saved privately
- [ ] Service account invited as **Developer** in the Wallet console
- [ ] Three Worker settings added and **Deployed**
- [ ] `/api/health` shows `"googleWallet":true`
- [ ] Test user added, pass saved on an Android phone
- [ ] Publishing access requested

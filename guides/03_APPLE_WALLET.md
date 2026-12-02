# Guide 03: Apple Wallet (iPhone) - needs a paid Apple account ($99 per year)

**Goal:** get the accounts and files that make a real, signed Apple Wallet pass, so shops can later update
passes and send messages to people who saved a deal.

**Be honest with yourself about cost:** Apple does not allow free Wallet passes. You must join the **Apple
Developer Program ($99 per year)**. If you are not ready to pay, skip this guide and ship Android first.

**What is already built vs. not:**
- Built: the pass contents (`pass.json`) with the shop's location, QR code, and message fields.
- **Not built:** (1) signing the pass file, (2) the small web service Apple needs for updates, (3) sending update pushes to iPhones.
  Those three need the files you create below. When you finish this guide, tell Claude: **"Apple Wallet accounts are ready"** and the next version builds them.

You will collect these (write them in your private notes file):

| Item | Looks like | Worker setting name (the next version will use these) |
|---|---|---|
| Pass Type ID | `pass.com.yourname.localhints` | `APPLE_PASS_TYPE_ID` (Text) |
| Team ID | 10 letters and numbers, like `AB12CD34EF` | `APPLE_TEAM_ID` (Text) |
| Web service address | `https://YOUR-WORKER-ADDRESS/api/apple` | `APPLE_WEB_SERVICE_URL` (Text) |
| Pass certificate (public) | text starting `-----BEGIN CERTIFICATE-----` | `APPLE_PASS_CERT_PEM` (**Secret**) |
| Pass private key | text starting `-----BEGIN PRIVATE KEY-----` or `RSA PRIVATE KEY` | `APPLE_PASS_KEY_PEM` (**Secret**) |
| Apple's helper certificate (WWDR) | text starting `-----BEGIN CERTIFICATE-----` | `APPLE_WWDR_PEM` (**Secret**) |

---

## Part A: Join the Apple Developer Program (start this first, it can take days)

- [ ] 1. You need an **Apple ID with two-factor authentication on**. Make one at `https://appleid.apple.com` if needed.
- [ ] 2. Open `https://developer.apple.com/programs/enroll/` and follow the steps. Choose **Individual** (simplest) unless you have a registered company and a D-U-N-S number.
- [ ] 3. Individuals may be asked to confirm identity with a government ID in the Apple Developer app on an iPhone. Do what it asks.
- [ ] 4. Pay the **$99** yearly fee when asked.
- [ ] 5. Wait for the email that says your membership is active. (Sometimes minutes, sometimes a couple of days.) You can read guide 04 while you wait.
- [ ] 6. When active, open `https://developer.apple.com/account`. Scroll to **Membership details**. **Copy the Team ID** (10 characters) into your notes.

### If it did not work
- Stuck on "pending": Apple often just takes time. If it is over a week, use "Contact us" on the Apple Developer site.
- Your Apple ID will not enroll: enable two-factor authentication on the Apple ID first.

## Part B: Make the pass signing request on your computer (15 minutes)

A pass is "signed" so Apple Wallet knows it really came from you. You make a private key and a request file.
These commands use **OpenSSL**, which comes with Mac and Linux. On Windows, install **Git for Windows** and use the **Git Bash** program (it includes OpenSSL).

- [ ] 1. Make a new empty folder on your computer called `apple-pass-files`. **Not inside your GitHub folder.**
- [ ] 2. Open a terminal (Mac: Terminal. Windows: Git Bash) **inside that folder**.
- [ ] 3. Type these two commands (one at a time, press Enter after each). Replace `Your Name` and `US` if you are not in the US:

```
openssl genrsa -out pass.key 2048
openssl req -new -key pass.key -out pass.csr -subj "/CN=LocalHints Pass/O=Your Name/C=US"
```

- [ ] 4. **You should see** two new files in the folder: `pass.key` (**secret!**) and `pass.csr` (safe to upload to Apple).
- [ ] 5. Back up `pass.key` somewhere private. If you lose it, you must make a new certificate.

### If it did not work
- "openssl: command not found": on Windows, you are not in Git Bash. On Mac, Terminal should have it already; try restarting it.

## Part C: Register the Pass Type ID (10 minutes)

- [ ] 1. Open `https://developer.apple.com/account` → **Certificates, Identifiers & Profiles** → **Identifiers**.
- [ ] 2. Click the blue **+** button.
- [ ] 3. Choose **Pass Type IDs** → **Continue**.
- [ ] 4. Description: `LocalHints deals`. Identifier: `pass.com.yourname.localhints` (use your own name or business; letters, numbers, dots and dashes only; it must start with `pass.`). Click **Continue** → **Register**.
- [ ] 5. Copy the identifier into your notes. **You cannot change it later**, and every pass is tied to it.

## Part D: Create the certificate (10 minutes)

- [ ] 1. In **Identifiers**, click your new Pass Type ID.
- [ ] 2. Click **Create Certificate** (under "Production Certificate").
- [ ] 3. When asked for a CSR, click **Choose File** and upload **`pass.csr`** from Part B. Click **Continue**.
- [ ] 4. Click **Download**. You get `pass.cer`. Move it into your `apple-pass-files` folder.
- [ ] 5. In your terminal (still inside that folder), convert it:

```
openssl x509 -inform DER -in pass.cer -out pass.pem
```

- [ ] 6. See which Apple helper certificate it needs:

```
openssl x509 -in pass.pem -noout -issuer
```

It prints a line containing `Apple Worldwide Developer Relations` and a name such as **G4** or **G6**. Write down that name.

- [ ] 7. Open `https://www.apple.com/certificateauthority/`. Under **Apple Intermediate Certificates**, download the **Worldwide Developer Relations** certificate with **the same G-number** from step 6. Put the file (`.cer`) in your folder.
- [ ] 8. Convert it (replace the file name with the one you downloaded):

```
openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem
```

- [ ] 9. **You should now have** these files: `pass.key`, `pass.pem`, `wwdr.pem`. Open each in a text editor to check that they start with `-----BEGIN`.

### If it did not work
- "Unable to load certificate" in step 5: the download may already be in PEM form. Try `openssl x509 -in pass.cer -out pass.pem`.
- No "Create Certificate" button: you are looking at the wrong thing. It is on the **Pass Type ID** page, not the main list.
- Certificates **expire**. Apple's page shows the expiry date. If it expires, passes already on phones keep working, but you can no longer sign new passes or send updates. **Put a reminder in your phone's calendar 3 weeks before the date.**

## Part E: Put the pieces into your Worker (15 minutes)

The next version needs these. It is safe to add them now.

- [ ] 1. Cloudflare → **Workers & Pages** → your Worker → **Settings** → **Variables and Secrets** → **Add**.

| Type | Name | Value |
|---|---|---|
| Text | `APPLE_PASS_TYPE_ID` | your Pass Type ID |
| Text | `APPLE_TEAM_ID` | your Team ID |
| Text | `APPLE_WEB_SERVICE_URL` | `https://YOUR-WORKER-ADDRESS/api/apple` |
| **Secret** | `APPLE_PASS_CERT_PEM` | the entire text of `pass.pem` |
| **Secret** | `APPLE_PASS_KEY_PEM` | the entire text of `pass.key` |
| **Secret** | `APPLE_WWDR_PEM` | the entire text of `wwdr.pem` |

- [ ] 2. Click **Deploy**.
- [ ] 3. Delete nothing, but keep the three files in a private backup (a password manager or an encrypted drive).

## Part F: Testing later (after the next version)

- You need a **real iPhone**. Apple Wallet passes cannot be fully tested on a computer.
- Pass **update pushes only work in Apple's production environment**. There is no sandbox for them. That is fine because passes use your production certificate.
- Plan to test with your own phone and one or two friends.

## What you should ask Claude next

Send this (without any secret): **"Apple Wallet accounts are ready. Team ID and Pass Type ID are set as Worker settings. Please build V10: signed passes, the Apple web service, and update pushes."**

Claude will also have to check one technical question with you: Apple's update pushes need a connection that uses your certificate.
A Cloudflare Worker may or may not be able to make that connection. If it cannot, a tiny helper program on a free hosting plan will send the pushes. Claude will tell you which one.

## Checklist at a glance

- [ ] Apple Developer Program active ($99)
- [ ] Team ID saved
- [ ] `pass.key` and `pass.csr` made (key backed up privately)
- [ ] Pass Type ID registered
- [ ] Certificate created, converted to `pass.pem`
- [ ] Matching WWDR certificate converted to `wwdr.pem`
- [ ] Six Worker settings added and **Deployed**
- [ ] Calendar reminder for the certificate expiry date

# Understory 🌱

A grow log for microgreens and bean sprouts. Single-page PWA — no build step, works offline, syncs between devices behind an email login.

## What's in the repo

| File | What it is |
|---|---|
| `index.html` | App shell — loads React, Babel and Firebase, registers the PWA |
| `app.jsx` | The whole app (UI, data, sync). **The only file you ever edit** |
| `manifest.json` | Makes it installable to the Home Screen |
| `service-worker.js` | Offline cache. **Bump `CACHE` when you change the app** |
| `icon-*.png`, `apple-touch-icon.png` | App icons |
| `fraunces.ttf`, `hanken.ttf`, `dmmono-regular.ttf`, `dmmono-medium.ttf` | Self-hosted fonts (you add these — step 2) |

## 1 · Firebase (sync + login)

1. Go to **console.firebase.google.com** → *Add project* → name it `understory` (Analytics off is fine).
2. **Build → Authentication → Get started → Email/Password → Enable → Save.**
3. **Build → Realtime Database → Create database** → location *europe-west1* → start in **locked mode**.
4. In the database's **Rules** tab, replace everything with this and **Publish**:

```json
{
  "rules": {
    "understory": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    }
  }
}
```

Only a signed-in person can touch data, and only their own branch.

5. **Project settings (gear) → General → Your apps → Web `</>`** → register (no hosting) → copy the config values.
6. Open `app.jsx`, find `FIREBASE_CONFIG` near the top, and paste in `apiKey`, `authDomain`, `databaseURL`, `projectId`.

> Leave the config blank and the app still works — local-only, no login.

## 2 · Fonts (self-hosted, offline)

1. On **fonts.google.com** download each family (*Get font → Download all*): **Fraunces**, **Hanken Grotesk**, **DM Mono**.
2. Unzip in the Files app. Take these four files and rename them exactly:
   - `Fraunces-VariableFont_SOFT,WONK,opsz,wght.ttf` → **`fraunces.ttf`** (not the Italic one)
   - `HankenGrotesk-VariableFont_wght.ttf` → **`hanken.ttf`**
   - `DMMono-Regular.ttf` → **`dmmono-regular.ttf`**
   - `DMMono-Medium.ttf` → **`dmmono-medium.ttf`**
3. Upload the four files to the repo root, next to `index.html`.

If they're missing the app falls back to system fonts — it works, just loses its typography.

## 3 · Deploy to GitHub Pages

1. New repo → **Add file → Upload files** → drop in everything → *Commit*.
2. **Settings → Pages** → Source: *Deploy from a branch* → `main` / `/ (root)` → Save.
3. After ~1 minute your app is at `https://<username>.github.io/<repo>/`.

## 4 · Install on iPhone & iPad

1. Open the URL in **Safari** (must be Safari on iOS).
2. **Share → Add to Home Screen → Add.**
3. Launch from the icon — full screen, no browser bars. Repeat on the other device.

## 5 · Sign in & sync

Tap the **cloud** button (top right) → enter an email + password → **Create account** on the first device, **Sign in** with the same details on the second. The cloud icon turns green when syncing. First sign-in uploads whatever is already on that device; after that, edits stream live both ways. Signing out keeps a local copy on the device.

## 6 · Reminders

Tap the **bell** → toggle on → *Allow* → pick a time. One summary a day of everything pending (mist, water, uncover, rinse, harvest). Needs iOS 16.4+ and the Home-Screen app (not a Safari tab). Fires while the app is open or recently backgrounded — fully-closed scheduled push would need a push server.

## Updating the app

1. Edit `app.jsx` (or replace it) in the repo.
2. In `service-worker.js` bump `const CACHE = "understory-v2"` → `-v3` (and so on). Commit both.
3. On the devices, open the app, pull to refresh / reopen once or twice — the new version installs itself.

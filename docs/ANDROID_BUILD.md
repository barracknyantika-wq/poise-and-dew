# Android builds

Every Android build runs on GitHub Actions. You do not need Android Studio, a JDK or the Android SDK on your laptop.

- **Android** (`.github/workflows/android.yml`) runs on every push to `main`, and whenever you start it by hand. It makes:
  - a **debug APK** to install on your own phone;
  - a **release AAB** for Google Play, signed with the upload key. This part is skipped until the signing secrets exist.
- **Create upload key** (`.github/workflows/create-upload-key.yml`) is run by hand **once**. It makes the upload keystore that signs every release.

> **Never paste a secret value into chat, an issue, a commit or a screenshot.** The steps below copy values straight to your clipboard and from there into GitHub.

---

## 1. Create the GitHub secrets

1. Open https://github.com/barracknyantika-wq/poise-and-dew.
2. Go to **Settings**, then **Secrets and variables**, then **Actions**.
3. Click **New repository secret** for each row below. The name must match exactly (capitals and underscores).

| Secret name | What goes in it | Where it comes from |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | The project URL | Supabase dashboard, Project Settings, API (the same value as in `apps/member/.env.local`) |
| `VITE_SUPABASE_ANON_KEY` | The anon (public) key | The same page. **Never** the service role key. |
| `GOOGLE_SERVICES_JSON_BASE64` | `google-services.json` encoded as base64 | Step 2 below, using `apps/member/android/app/google-services.json` |
| `ANDROID_KEYSTORE_PASSWORD` | A new long password for the keystore | Make one in your password manager (at least 20 characters, no spaces) |
| `ANDROID_KEY_ALIAS` | A short name for the key | For example `upload` |
| `ANDROID_KEY_PASSWORD` | A second new long password for the key | Your password manager again |
| `ANDROID_KEYSTORE_BASE64` | The keystore file encoded as base64 | Step 3 below, **after** running Create upload key |

Save both passwords and the alias in your password manager **before** you create the secrets. GitHub never shows a secret again, and a lost upload key password means asking Google to reset the key.

## 2. Copy a file to the clipboard as base64 (PowerShell)

Run this one line in PowerShell. Change the path to the file you need:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Users\barrack.nyantika\Downloads\poise-and-dew\apps\member\android\app\google-services.json")) | Set-Clipboard
```

Nothing is printed. The value goes straight to the clipboard. Open the new secret in GitHub, paste it into **Secret** with Ctrl+V, and save. Then copy a single space to clear your clipboard.

## 3. Create the upload key (once)

1. Create `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` first (step 1).
2. Go to **Actions**, choose **Create upload key** on the left, click **Run workflow**, then **Run workflow** again.
3. Wait for the green tick (about one minute), then open the run.
4. The **summary** shows two lines, `SHA1: ...` and `SHA256: ...`. These are certificate fingerprints. They are **not** secret. Copy them into your notes for step 6.
5. Under **Artifacts**, download **upload-keystore**. It is a zip holding `upload-keystore.jks`. **It is deleted after 1 day**, so do this now.
6. Unzip it and keep **two backups** of `upload-keystore.jks`:
   - one in your password manager, as an attachment next to the passwords;
   - one on an offline USB drive kept somewhere safe.
   Do not put it in the repo, Google Drive shared folders, email or chat.
7. Create the last secret from the file. Change the path to where you unzipped it:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Users\barrack.nyantika\Downloads\upload-keystore.jks")) | Set-Clipboard
   ```
   Paste it into a new secret named `ANDROID_KEYSTORE_BASE64`.
8. Delete the unzipped copy from Downloads (keep the two backups).

Run **Create upload key** only once. A second run makes a different key. Play only accepts the first one you upload with, unless you ask Google to reset it.

## 4. Build, download and install the debug APK

1. Every push to `main` starts **Android** automatically. To start it by hand, go to **Actions**, choose **Android**, then **Run workflow**.
2. Wait for **Debug APK** to turn green (about 8 to 12 minutes the first time, faster after that).
3. Open the run. Under **Artifacts**, download `poise-and-dew-debug-<version>-<code>`. It is a zip, kept for 14 days.
4. Unzip it to get `app-debug.apk`.
5. Put it on your phone. Either:
   - email or Drive it to yourself and open it on the phone; or
   - plug the phone in by USB and copy it into **Download**.
6. On the phone, open the file. Android asks to allow installs from this source (Chrome, Files or Gmail): tap **Settings**, allow it, go back, then tap **Install**.
7. If an older Poise and Dew is installed from a different build machine, Android may say the app is not installed. Uninstall the old one first.

The debug APK and the Play version can sit side by side only if they have different package names. They do not, so uninstall one before installing the other.

## 5. The release AAB

When all four signing secrets exist (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`), every **Android** run also produces `poise-and-dew-release-<version>-<code>` under **Artifacts**. That zip holds `app-release.aab`.

If any of them is missing, the **Release AAB** job ends green with the notice *"Release AAB skipped: signing secrets are missing"*, and it names the missing ones.

**Versions.** The `versionCode` is the run number plus 100, so every build is higher than the last, which Play requires. The `versionName` is `version` in `apps/member/package.json`. Change that value when you want a new name shown in Play.

## 6. Add the fingerprints to Firebase (Google sign-in)

Google sign-in on Android checks the certificate that signed the app. Add each fingerprint once.

1. Open the Firebase console, choose the Poise and Dew project, click the gear icon, then **Project settings**.
2. Under **Your apps**, choose the Android app `ke.co.poiseanddew.app`.
3. Click **Add fingerprint** and paste the **SHA-1** from step 3. Add the **SHA-256** the same way.
4. After you upload to Play (step 7), Google re-signs the app with its own key. Open **Play Console**, then your app, **Test and release**, **App integrity** (older menus call it Setup, then App signing). Under **App signing key certificate**, copy the **SHA-1** and **SHA-256** and add them in Firebase too. Without these, Google sign-in fails for people who install from Play.
5. For the debug APK, the debug key changes with every CI machine, so Google sign-in may not work on debug builds. Test Google sign-in with the internal testing build from Play.
6. If you changed fingerprints, download the new `google-services.json`, then update `GOOGLE_SERVICES_JSON_BASE64` (step 2).

## 7. Upload the first AAB to internal testing (Play Console)

1. In Play Console, click **Create app**. Fill in:
   - App name: "Poise and Dew"
   - Language: English
   - App
   - Free
   Accept the declarations.
2. On the left, go to **Test and release**, then **Testing**, then **Internal testing**, then **Create new release**.
3. When asked about app signing, choose **Use Google-generated key** (Play App Signing). Your upload key from step 3 only proves the upload came from you.
4. Download the latest `poise-and-dew-release-...` artifact, unzip it, and drag `app-release.aab` into **App bundles**.
5. Release name: leave the suggested one. Release notes: one short line, for example "First internal build." Click **Next**, then **Save and publish**.
6. Open the **Testers** tab and create an email list with the testers' Google account emails. Save, then copy the **opt-in link**.
7. Each tester opens the opt-in link on their phone, accepts, then installs Poise and Dew from the Play Store.
8. Do step 6, part 4 (the Play App Signing fingerprints).

Play may ask you to complete the store listing, content rating, data safety and the privacy policy before it publishes even an internal release. The data safety answers are in docs/COMPLIANCE.md.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The app opens on a "not configured" screen | `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing. The run log shows a warning. Create the secrets and run again. |
| Push notifications do not arrive | Check that `GOOGLE_SERVICES_JSON_BASE64` exists. The log says "push notifications are off" when it does not. |
| Play says the version code is already used | Run **Android** again. Each run gets a higher number. |
| Play says the AAB is signed with the wrong key | You uploaded with a different keystore than the first time. Use the original backup, or ask Play support to reset the upload key. |
| `npm run check` fails in the run | The same failure shows locally with `npm run check`. Fix it, commit and push. |

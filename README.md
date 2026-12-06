# Memos for Android

A React Native (Expo) client for a self-hosted [Memos](https://github.com/usememos/memos) server, built for Android phones.
Targets **Memos 26.x** (tested against `neosmemo/memos:stable`, version 26.11.3), which speaks the new unversioned API
(`/memos.api.*` Connect procedures; the old `/api/v1` routes are gone).

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.png" width="200" alt="Memos timeline with a pinned grocery checklist, saved views and today's memos"><br>Timeline</td>
    <td align="center"><img src="docs/screenshots/memo.png" width="200" alt="A memo with a checklist, an attached file and a comment"><br>Memo and comments</td>
    <td align="center"><img src="docs/screenshots/compose.png" width="200" alt="Writing a new memo with a checklist and tag suggestions"><br>Writing</td>
    <td align="center"><img src="docs/screenshots/search.png" width="200" alt="Search filtered by the work tag, with property filters and all tags"><br>Search and tags</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/calendar.png" width="200" alt="Month calendar with dots on days that have memos"><br>Calendar</td>
    <td align="center"><img src="docs/screenshots/inbox.png" width="200" alt="Inbox with comment notifications and a space invitation"><br>Inbox</td>
    <td align="center"><img src="docs/screenshots/explore.png" width="200" alt="Explore feed of memos visible on the server, with reactions"><br>Explore</td>
    <td align="center"><img src="docs/screenshots/memo-dark.png" width="200" alt="A memo with reactions and a comment in the dark theme"><br>Dark theme</td>
  </tr>
</table>

Taken from the web build at phone size with the sample data from [dev/seed.mjs](dev/seed.mjs).

## Features

| Area | What you can do |
| --- | --- |
| Sign in | Connect to any server by address, sign in with username and password, sign up (when the server allows it), set up the first admin on a fresh server, or paste a personal access token |
| Memos | Timeline grouped by day with pinned memos on top, infinite scroll, pull to refresh |
| Writing | Markdown editor with task, tag, bold and code shortcuts; photo, camera and file attachments; location; links to other memos; visibility (Private, Workspace, Public, Space); placing a memo in a space |
| Reading | Markdown rendering (headings, lists, tasks, quotes, code, tables, images, links), tappable checkboxes that update the memo, tappable tags, image viewer, open or share any attachment |
| Actions | Edit, pin, copy text, copy a share link, archive or restore, delete |
| Social | Comments, emoji reactions, the Explore feed of everyone's visible memos |
| Organise | Search by text, tag and properties (open tasks, links, code, images, attachments, location, pinned); saved views (shortcuts) as chips on the home screen |
| Calendar | Activity heatmap and a month calendar that opens any day |
| Inbox | Comment and mention notifications, space invitations (join or decline), archive and delete |
| Spaces | List, create, view a space's timeline and members, invite by username, leave or delete |
| Library | Attachments library with filters and delete; archived memos |
| Settings | Light, dark or system theme; default visibility; profile (name, photo, bio, email); password; access tokens; webhooks; member management for admins; sign out |

Not included yet: instance-wide admin settings (storage, SSO providers, AI), the map view, and memo import. Use the web app for those.

### How authentication works

Memos access tokens are short-lived and refreshed through a browser cookie. On sign-in the app swaps the password
session for a **personal access token** named `Memos mobile (Android)` and keeps it in the Android Keystore
(`expo-secure-store`). Signing out revokes that token. You can see or revoke it in Settings > Access tokens.

## Design

The look is a fountain-pen notebook: blue-black ink on cool paper, with highlighter yellow reserved for tags and the
selected state. Memo text is set in **Literata**, a serif designed for long reading. The interface uses **Atkinson
Hyperlegible**. Touch targets are at least 48dp, every icon button has a spoken label, and all text meets WCAG 4.5:1
contrast in both light and dark themes.

The app icon is the Memos bird mark in the sage and pine of the Memos web icon, taken from
[usememos/memos](https://github.com/usememos/memos) (MIT License) and kept in [dev/brand/memos-mark.svg](dev/brand/memos-mark.svg).
Regenerate the icon set with `python3 dev/make-icons.py` (needs `rsvg-convert`).

## Run it on your phone

Requirements: Node 22.13+ (or 24.3+ / 26+), the Memos server reachable from your phone (same Wi-Fi), and either Expo Go
or an APK build.

```bash
npm install
```

### Quickest: Expo Go (development)

```bash
npx expo start
```

Install **Expo Go** from the Play Store and scan the QR code. In the app, enter your server as your computer's network
address, for example `http://192.168.1.20:5230` (not `localhost`, which means the phone itself).

### Install a real APK

Option 1: GitHub Actions. Download a signed APK from the repository's Releases page (see
[Publishing a release](#publishing-a-release)), or build a test APK of any branch: on GitHub, open **Actions > Android APK
> Run workflow** and pick the branch. The **Android APK** workflow
([.github/workflows/android-apk.yml](.github/workflows/android-apk.yml)) builds two APKs, which you can download from the run's
Artifacts and install on the phone:

- `memos-<version>-arm64.apk` (about 37 MB) is for 64-bit ARM phones, which is practically every phone from the last
  eight years. Pixel 7 and later only run 64-bit apps, so this is the one to use on them.
- `memos-<version>-universal.apk` (about 106 MB) also covers older 32-bit phones and x86 emulators.

Both are signed with the debug key, which is fine for testing on your own device. For APKs to share, use a
[release](#publishing-a-release): those are signed with your own key. The two keys differ, so a test build won't
install over a release build (or the other way round) without uninstalling first.

Option 2: Expo's cloud build service (needs a free Expo account):

```bash
npx eas-cli@latest build --platform android --profile preview
```

Option 3: build locally with JDK 17 and the Android SDK (platform 36, build tools 36, NDK 27). Point
`JAVA_HOME` and `ANDROID_HOME` at them, generate the native project, then build:

```bash
npx expo prebuild --platform android --clean --no-install
```

```bash
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The APK lands in `android/app/build/outputs/apk/release/app-release.apk`. Leaving out
`-PreactNativeArchitectures` builds a universal APK for every CPU type (about 106 MB instead of 37 MB). Release
builds are signed with Expo's template debug key, so each new build installs over the previous one.

The app allows plain `http://` connections (`usesCleartextTraffic`) so it can reach a Memos server on your home network
without TLS.

## Publishing a release

Pushing a tag such as `v1.1.0` runs the **Release** workflow ([.github/workflows/release.yml](.github/workflows/release.yml)).
It builds both APKs, signs them with your release key and publishes them on the repository's Releases page with
generated notes and a `SHA256SUMS.txt`.

### One-time setup: the signing key

Android identifies an app's updates by its signing key, and the key can never change: lose it and nobody can update
the app without uninstalling it first. Create it once, outside the project, with the JDK's `keytool` (an ECDSA P-256
key; `keytool` asks for a password and the name to put in the certificate, which is public):

```bash
mkdir -p ~/keys
```

```bash
keytool -genkeypair -v -keystore ~/keys/memos-release.jks -alias memos -keyalg EC -groupname secp256r1 -validity 10000
```

Back up `memos-release.jks` and its password (a password manager is a good place). Then add three repository secrets
in **Settings > Secrets and variables > Actions**:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The output of `base64 -w0 ~/keys/memos-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password |
| `ANDROID_KEY_ALIAS` | `memos` |

### Each release

1. In [app.json](app.json), raise `expo.version` (for example `1.0.0` to `1.1.0`). The Android `versionCode` is worked
   out from it in [app.config.ts](app.config.ts) (`1.2.3` becomes `10203`), so it always goes up with the version, which
   Android needs to install an update. Minor and patch numbers go up to 99.
2. Commit, push, then tag that commit with the same version and push the tag:

   ```bash
   git tag v1.1.0
   ```

   ```bash
   git push origin v1.1.0
   ```

The workflow stops with an error if the tag doesn't match `app.json` or a secret is missing. The release appears under
**Releases** when the build finishes (about 25 minutes).

## Local test server

[dev/docker-compose.yml](dev/docker-compose.yml) runs Memos in Docker, and [dev/seed.mjs](dev/seed.mjs) fills it with
two accounts and sample memos: checklists, tags, code, a photo, a file, a location, comments, reactions, saved views, a
space with an invitation, and an archived memo.

```bash
npm run dev:server
```

```bash
npm run dev:seed
```

Sign in as `demo` / `demo-pass-123` (admin). The second account is `alex` / `alex-pass-123`. These are local test
accounts only. To start over, run `docker compose -f dev/docker-compose.yml down -v` and repeat the two commands.

You can also run the app in a browser against the test server:

```bash
npx expo start --web
```

To retake the README screenshots after a UI change, run the web app, seed a freshly reset server, then run
[dev/screenshots.mjs](dev/screenshots.mjs). It drives headless Chromium at phone size and writes `docs/screenshots/`:

```bash
node dev/screenshots.mjs
```

## Project layout

```text
src/app/                 Screens (Expo Router, file-based)
  sign-in.tsx            Server address, sign in, sign up, first-run setup
  (app)/(tabs)/          Memos, Explore, Inbox, You
  (app)/memo/[id].tsx    Memo with comments
  (app)/compose.tsx      New and edit memo
  (app)/…                Search, calendar, archived, attachments, views, spaces, settings
src/components/          Markdown renderer, memo item, stream, attachments, heatmap, UI kit
src/lib/api.ts           Typed Memos API client (Connect JSON over fetch)
src/lib/auth.tsx         Session, sign-in, token storage
src/lib/theme.ts         Palette, type scale, spacing
dev/                     Docker Compose server, seed script, icon generator, screenshot script
docs/screenshots/        README screenshots
tests/                   Unit, component and API tests (see tests/README.md)
```

## Scripts

| Command | Does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run dev:server` | Start the local Memos server |
| `npm run dev:seed` | Add sample data to it |
| `npm test` | Unit and component tests (no server needed) |
| `npm run test:api` | API tests against the local Memos server |

See [tests/README.md](tests/README.md) for what each test folder covers and how to add tests.

## License

Copyright (c) 2026 Ilyes Yamoun.

This app is free software: you can redistribute it and/or modify it under the terms of the
[GNU General Public License](LICENSE) as published by the Free Software Foundation, either version 3 of the License,
or (at your option) any later version. It is distributed in the hope that it will be useful, but without any warranty;
see the license for details.

Parts with their own licenses:

- The app icon is the Memos bird mark from [usememos/memos](https://github.com/usememos/memos), under the MIT License
  (see [dev/brand/memos-mark.svg](dev/brand/memos-mark.svg)).
- The Literata and Atkinson Hyperlegible fonts are under the SIL Open Font License 1.1.

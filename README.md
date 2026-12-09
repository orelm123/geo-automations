# Geo Automations

An iPhone and Android app that runs automations when you arrive at or leave a place.

**Example: "Coming home"** (zone: Home, 150 m)
- On arrive, weekdays 17:00–21:00, once a day:
  1. Email your partner "Just got home" (sent automatically)
  2. WhatsApp Mom "Home safe" (a notification pops up; tap it, press Send)
  3. Reminder "Take the trash out"
  4. Open Spotify (tap the notification)
- On leave: reminder "Keys? Wallet? Lights off?"

The activity log then shows: `17:42 Arrived at Home: email sent, WhatsApp waiting for tap, reminder shown`.

## What runs automatically

| Action | Android | iPhone |
|---|---|---|
| Email (Gmail) | Automatic | Automatic |
| SMS | Automatic | One tap (Apple doesn't allow silent SMS) |
| WhatsApp | One tap (WhatsApp doesn't allow automatic sending) | One tap |
| Reminder | Automatic | Automatic |
| Open app | One tap (phones block apps opening other apps in the background) | One tap |

Message text can use `{name}` (the person's first name), `{zone}`, `{time}`, `{date}` and `{event}` ("arrived at" or "left"). The message editor has buttons that insert them.

All data (zones, rules, log) stays on the phone.

## Features

- **Places on a map:** tap the map or drag the pin, search an address, or use your location. Size from 100 m to 2 km. All your places are shown together on the home screen. The map is free OpenFreeMap (OpenStreetMap data) and needs no API key or account. If it can't load, it falls back to plain OpenStreetMap tiles.
- **Draw a place with your finger:** switch a place from Circle to Draw it and outline any shape on the map (a building, a park, a street). The phone watches a circle around the drawing, and while you're inside that circle the app checks GPS more often to catch the exact border.
- **Addresses, not coordinates:** each place shows its street address.
- **Arrive and leave triggers**, working in the background even when the app is closed.
- **Actions:** Gmail email, SMS, WhatsApp, reminder, open app (Android lists your installed apps).
- **Contacts:** choose several people from your contacts for the same message; `{name}` puts each person's first name in the text.
- **Conditions per trigger:** days of the week, hours (with a time picker, can cross midnight), at most once a day.
- **Templates** for new places (Coming home, Leaving home, Work, Gym) and place types with their own colors and icons.
- **Pause all** switch, **Test now** button, and an **Activity** screen where any waiting action can be finished with "Do it now".
- **Languages:** English, Hebrew, Arabic (right-to-left layout), Russian, Spanish. Picked automatically from the phone, changeable in Settings.
- **Dark mode:** follows the phone, or pick Light or Dark in Settings. The map turns dark too.
- **Terms of use, privacy policy, accessibility statement and open-source licenses:** the terms are shown on first launch and must be accepted; everything is readable any time from Settings, which also has **Delete all my data**. Fill in your details in `src/lib/legal.ts` before publishing (see `docs/compliance/LEGAL_AUDIT.md`).
- **Reliable by design:** duplicate arrive/leave reports within 90 seconds are ignored, the same place and direction won't send again within 10 minutes, the phone's first report after a place is saved never sends anything, saving new automatic recipients asks for confirmation, one failing action never stops the others, Gmail retries once on a weak signal, places are re-registered every time the app opens, and a friendly "Try again" screen replaces any crash.
- A short welcome setup: language, terms, then permissions, with an animated start screen.

---

## Run it on your phone

The app uses native features (background location, maps, direct SMS, Google sign-in), so it can't run in Expo Go. You build it once in the cloud with **Expo (EAS)**, which is free for this, and install it. You don't need Xcode or Android Studio.

### 1. One-time setup on your computer

1. Install [Node.js](https://nodejs.org) (LTS).
2. Get the code and install packages:
   ```bash
   git clone https://github.com/orelm123/geo-automations.git
   cd geo-automations
   npm install
   ```
3. Create a free account at [expo.dev](https://expo.dev/signup), then:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init      # links the project to your Expo account
   ```
4. Optional: copy `.env.example` to `.env` and fill it in for Gmail (see "Gmail setup"). Everything else works without it.

### 2a. Android

```bash
npx eas-cli@latest build --profile development --platform android
```
When it finishes (about 15 minutes), open the link it prints **on your phone**, download the APK and install it (allow "install unknown apps" if asked).

### 2b. iPhone

You need an [Apple Developer account](https://developer.apple.com/programs/) ($99/year). Apple doesn't allow installing your own apps on an iPhone without it, except through Xcode on a Mac.

```bash
npx eas-cli@latest device:create   # register your iPhone (open the link on the phone)
npx eas-cli@latest build --profile development --platform ios
```
On the iPhone, turn on **Settings → Privacy & Security → Developer Mode**, then open the build link and install.

### 2c. Start the app

The development build loads the app's code from your computer:
```bash
npx expo start
```
Open Geo Automations on the phone; it finds your computer on the same Wi‑Fi (or scan the QR code).

For an app that works on its own without your computer, build the `preview` profile instead of `development`:
```bash
npx eas-cli@latest build --profile preview --platform android   # or ios
```

## Test on your PC (Windows) without rebuilding

Build once, then every code change shows up in seconds. You only rebuild when native settings change (permissions, new native packages, API keys).

1. Install [Android Studio](https://developer.android.com/studio). Open it, then **More Actions → Virtual Device Manager → Create device** (pick a Pixel with a "Google Play" system image) and press ▶ to start it.
2. Build the development version once:
   ```
   set EAS_NO_VCS=1
   npx eas-cli@latest build --profile development --platform android
   ```
3. Download the `.apk` from the link it prints and **drag it onto the emulator window** to install.
4. In the project folder run `npx expo start`, then press **a**. The app opens in the emulator.
5. After that, saving any code file reloads the app instantly. Press **r** in the terminal to reload by hand.

**Fake a location:** in the emulator click **⋯ (Extended controls) → Location**, search a place or click the map, then **Set location**. Move it in and out of a zone to trigger arrive/leave (it can take up to a minute or two). The **Routes** tab can play a drive along a route.

**What a PC can't fully test:** real SMS (the emulator has no SIM), WhatsApp (not installed), and real-world GPS timing. Use the **▶ Test these actions now** button on a zone to try actions immediately, and do the final check on the phone.

The same development build also works on your phone: install it once, run `npx expo start`, and the phone loads your latest code over Wi‑Fi.

### 3. Inside the app (first run)

Open **Settings** in the app and:
1. **Location** → choose **Allow all the time** (Android) / **Always** with Precise Location on (iPhone). Zones don't work in the background without this.
2. **Notifications** → allow. Reminders and one-tap actions use them.
3. **SMS** (Android) → allow, for automatic texts.
4. **Battery** (Android) → set the app to *Unrestricted*. Samsung, Xiaomi and others otherwise stop it.
5. **Gmail** → Connect Google account.

Then go back, tap **+ Add zone**, and use **Test these actions now** to check your actions.

---

## Gmail setup (one time, about 10 minutes)

Sending email from your Gmail needs a Google Cloud project:

1. Go to [console.cloud.google.com](https://console.cloud.google.com), create a project.
2. **APIs & Services → Library** → enable **Gmail API**.
3. **OAuth consent screen**: External; add your own Gmail as a **Test user**; add the scope `https://www.googleapis.com/auth/gmail.send`.
4. **Credentials → Create OAuth client ID**, three times:
   - **Web application** → copy the client id to `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
   - **iOS** → bundle id `com.orelm.geoautomations` → copy to `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`
   - **Android** → package `com.orelm.geoautomations` and the SHA-1 from `npx eas-cli@latest credentials` (Android → development keystore)
5. Rebuild the app (step 2) so the new values are included.

Google shows an "unverified app" warning at sign-in: that's expected for a personal app in testing; tap *Continue*.

---

## Good to know

- **Accuracy:** zones of 150 m or more work best. The phone may take a minute or two to notice you crossed the border, longer when walking slowly or with Wi‑Fi off.
- **Limits:** an iPhone watches at most 20 zones at once; Android 100.
- **Changing language** switches the text right away. Switching between a left-to-right and a right-to-left language (for example English and Hebrew) also needs the app to be closed completely and opened again, which the app tells you.
- **Terms of use and privacy policy:** the texts in the app are a starting point, not legal advice. Have a lawyer review them before publishing the app to other people. The pre-launch legal and accessibility review is in `docs/compliance/LEGAL_AUDIT.md`.
- **Publishing to stores:** Google Play only allows the SMS permission for default SMS apps, so a Play Store version would use one-tap SMS like the iPhone. Installing the APK directly (as above) is fine.

## Project layout

```
index.ts                     entry: registers the background task, then the app
app.config.ts                app name, permissions, config plugins
src/app/                     screens (Expo Router): home, place editor, activity, settings, welcome, terms
src/components/              map (Leaflet + MapLibre), rule/action editors, contact picker, terms, UI kit
src/i18n/                    translations (en, he, ar, ru, es)
src/theme.ts                 light and dark colors, type styles
src/lib/backgroundTask.ts    runs when you cross a zone border
src/lib/engine.ts            checks conditions, runs actions, writes the log
src/lib/actions.ts           each action type
src/lib/gmail.ts             Google sign-in + Gmail API
src/lib/geofencing.ts        registers zones with the OS
modules/device-actions/      small Android module: direct SMS + installed apps list
```

Commands: `npm run typecheck`, `npx expo lint`, `npx expo start`. After updating Leaflet or MapLibre, run `node scripts/build-map-assets.js`.

# Pre-launch legal and compliance review (Israel)

**App:** Geo Automations 1.2 (iPhone and Android, built with Expo / React Native)
**Review date:** 9 December 2026
**Scope:** the code in this repository, checked file by file, plus current Israeli law and official guidance.

> This is a technical and practical review, not legal advice. It does not guarantee compliance with any law. Items marked "lawyer" need an Israeli lawyer; items marked "accessibility professional" need a qualified accessibility tester (מורשה נגישות שירות / מבדק נגישות).

---

## What the app actually is (verified in the code)

- **Type:** a mobile app only (iPhone and Android). No website, no backend, no server, no database run by the developer. There is no file in the repository that sends data to a server owned by the developer.
- **Accounts:** none with the developer. Optional Google sign-in is used only to send email from the user's own Gmail (`src/lib/gmail.ts`, scope `gmail.send`, which can send but not read mail).
- **Payments:** none. No in-app purchases, subscriptions, ads, analytics, crash reporting or tracking SDKs (checked `package.json` and all source files).
- **Where data is stored:** on the phone, in a local SQLite key-value store (`src/lib/storage.ts`): places (name, type, address, coordinates, hand-drawn outline), actions (message text, names and phone numbers or emails of chosen recipients), conditions, settings, and an activity log capped at 300 entries. The Google SDK keeps its own sign-in session on the phone.
- **Personal information the app processes:**

| Information | Why | Where it goes |
|---|---|---|
| Live location, also in the background | Detect arriving at or leaving a place (`src/lib/geofencing.ts`, `src/lib/backgroundTask.ts`) | Stays on the phone |
| Coordinates of saved places (for example the user's home) | The place itself | Phone; also sent to the phone's address service (Google on Android, Apple on iPhone) to show a street address (`src/lib/address.ts`) |
| Address search text | Find a place | Google (Android) or Apple (iPhone) geocoding |
| Map area being viewed and the user's IP address | Show the map | OpenFreeMap; fallback OpenStreetMap (`src/components/map/PlaceMap.tsx`) |
| Contact list | Let the user pick recipients (`src/components/ContactPicker.tsx`) | Read on the phone only; only chosen people are saved |
| Recipients' names, numbers, emails, message text (third parties' data) | Send messages | Phone; Gmail (Google), the mobile carrier (SMS), WhatsApp (Meta) |
| User's Gmail address | Shown in Settings | Phone and Google |
| List of installed apps (Android) | "Open app" picker (`modules/device-actions`) | Phone only |

- **Transfers outside Israel:** yes, indirectly, to Google, Apple, Meta and the map providers when those features are used. The developer itself receives nothing.
- **Sensitive information:** possibly, not automatically. *(Corrected in the second pass, see S-6.1.)* Amendment 13 does not make every location coordinate "information of special sensitivity". Its item 7 covers two things: location and traffic data created by a licensed communications provider, and location data about a person that can reveal other sensitive information, such as health or religious belief (for example, a saved place that is a clinic or a place of worship). The app's data is processed on the user's own phone.
- **Phone backups:** Android's default backup setting is on (Expo's default `allowBackup` is true and `app.config.ts` does not change it), and iPhone backs up app data to iCloud by default. So the app's data can end up in the user's own Google or Apple backup. The old privacy text said data stays "only on this phone". This is now stated correctly.

---

## A. Executive summary

**Honest assessment: the app is in reasonable technical shape for an Israeli launch, but it is not ready to publish yet, and nothing here proves legal compliance.**

What works in your favour:
- The design is very privacy-friendly. You run no servers, collect nothing yourself and have no analytics. If this stays true, many heavy obligations of the Privacy Protection Law (database registration or notification, the 2017 Data Security Regulations, a privacy officer) appear not to apply to you, because you do not hold a database. This is a lawyer's call, not a finding of compliance. The second pass (S-6.2) lists what can change it.
- There are no payments, so consumer protection rules on pricing, subscriptions and cancellation do not apply today.
- No secrets or keys are exposed in the code.

What must happen before launch:
1. **Fill in your details** (who provides the app and a contact email) in `src/lib/legal.ts`. Until then the app shows bracketed placeholders like `[OPERATOR NAME]` on purpose.
2. **Decide the accessibility question with a lawyer**: whether the accessibility regulations apply to you, and whether you are exempt (for example as an עוסק פטור or a very small business). Either way, get an accessibility professional to test the app with TalkBack and VoiceOver.
3. **Have a lawyer review** the terms of use and the privacy policy (they are drafts).
4. **Publish the privacy policy on a public web page.** Google Play, the App Store and Google sign-in all require a link, and Gmail sending needs Google's verification.
5. **Finish the LICENSE change** (see C-17). LICENSE is now "All rights reserved" with a name placeholder; the repository is still public.

---

## B. Compliance table

| Area | Current status | Risk level | Required action |
|---|---|---|---|
| Accessibility | Many screen-reader, contrast and state problems found and fixed in this review. Map and hand drawing are still not screen-reader accessible (there are alternatives). Never tested with real assistive technology. Accessibility statement drafted in the app, with placeholders. Whether the law applies to you is not yet determined. | **High** | Fill in the accessibility contact. Confirm applicability or exemption with a lawyer. Test with an accessibility professional on TalkBack and VoiceOver. |
| Privacy | You hold no data and there is no tracking. The old in-app privacy text was incomplete and partly inaccurate (backups, Google/Apple geocoding). It is now replaced by a full privacy policy in 5 languages, with "Delete all my data". Operator identity is missing. | **Medium** | Fill in the operator and email, have a lawyer review the policy, publish it on a web page, and fill in the store privacy forms (Google Play Data safety, App Store privacy labels). |
| Terms of use | They exist and are accepted on first launch. They now have an operator and contact section (placeholders). The liability limits may be challenged as unfair terms in a standard contract. There is no governing law or jurisdiction clause (left out on purpose: this needs a lawyer). | **Medium** | Lawyer review, especially of the liability section under the Standard Contracts Law. |
| Consumer protection | Not applicable today: no payments, subscriptions or ads. | **Low** | Re-check before adding anything paid. |
| Intellectual property | All code dependencies use permissive licenses (MIT, BSD, ISC). Map attribution is shown. An in-app open-source licenses screen was added. The repository's LICENSE file is Expo's template notice, not yours, and the repository is public. The origin of the icon and splash images is not documented. | **Medium** | Decide on the license (see C-17), confirm who made the images, and check the app name for trademark conflicts. |
| Security | There is no backend, so the attack surface is small. One low-risk injection in the map page was fixed, and `.env` is now ignored by git. There are 3 moderate `npm audit` findings, in build tools only. | **Low** | Keep dependencies updated. A short incident plan is enough. |

---

## C. Issues found

Status: **Fixed** = changed in this review. **Open** = needs you, a lawyer, a professional or a future change.

### Accessibility

**C-1. Icon-only buttons had no names for screen readers.**
- Where: `src/components/RuleEditor.tsx` (move up, move down, delete action), `src/components/ActionEditor.tsx` (remove person).
- Why it matters: TalkBack and VoiceOver read them as "button" with no meaning (WCAG 4.1.2 Name, Role, Value; 1.1.1).
- Fix: added translated labels in all 5 languages. **Fixed.**

**C-2. Switches had no names.**
- Where: `src/components/ui.tsx` (ToggleRow), `RuleEditor.tsx` (Arrive/Leave on-off), `src/app/index.tsx` (place on-off).
- Why: a screen reader said only "switch, on" (WCAG 4.1.2, 1.3.1).
- Fix: each switch now has a label. On iPhone, a switch inside a tappable card cannot be reached by VoiceOver, so the place card now also offers a "turn on or off" action. **Fixed.**

**C-3. Selected or checked state was not announced.**
- Where: chips (`ui.tsx`), day buttons (`RuleEditor.tsx`), language lists (`settings.tsx`, `welcome.tsx`), theme and shape options, template cards, contact list (`ContactPicker.tsx`), app list (`ActionEditor.tsx`).
- Why: blind users could not tell which option was chosen (WCAG 4.1.2).
- Fix: added roles (radio, checkbox, button) and states. **Fixed.**

**C-4. Colour contrast below 4.5:1.**
- Where: `src/theme.ts`. Examples measured: grey hint text on the background 4.05; white text on the orange "Add a place" button 3.47; in dark mode, white on green buttons 4.21 and white on the selected day buttons 2.24; warning text 3.19.
- Why: WCAG 1.4.3 (level AA), which Israeli Standard 5568 includes.
- Fix: small darkening or lightening of 7 colours, keeping the same look. Text on coloured backgrounds now automatically uses white or near-black, whichever reads better (`onColor()` in `theme.ts`). All main pairs were re-measured at 4.5:1 or higher. **Fixed.** A professional should still check every screen.

**C-5. Form errors were not announced.**
- Where: `ActionEditor.tsx`.
- Fix: the error box is a live alert, and the error is spoken on iPhone too. **Fixed.**

**C-6. Headings were not marked as headings.**
- Where: section labels and screen titles.
- Why: screen-reader users navigate by headings (WCAG 1.3.1).
- Fix: added header roles. **Fixed.**

**C-7. Text fields without labels.**
- Where: address search, contact search, manual phone/email field, `Field` component.
- Fix: added labels. **Fixed.**

**C-8. The map cannot be used with a screen reader, and drawing a place needs a finger path.** Open
- Where: `src/components/map/PlaceMap.tsx`.
- Why: WCAG 2.1.1 and 2.5.1-style concerns. Alternatives exist (address search, "My location", circle size slider).
- Fix: the map now has a spoken label pointing to those alternatives. The slider now has a name and value. The limitation is stated honestly in the accessibility statement. **Partly fixed.** A full fix (for example, choosing a place from a list of nearby addresses) is a larger change.

**C-9. Small touch targets.**
- Where: move and delete icons in `RuleEditor.tsx`.
- Fix: larger padding and touch area. **Fixed.** The day buttons are still 40 pt; a professional should check them.

**C-10. Large system text was not tested.** Open
- Text follows the phone's font size (the React Native default). Some rows cut text to one line, and the day buttons are fixed size (their text is now capped at 1.4x).
- Needs a real-device check at the largest font sizes. **Open.**

**C-11. No accessibility statement or contact.** Open
- Fix: added an in-app Accessibility statement (Settings) in 5 languages, describing only what was actually done and listing known limitations. **Fixed. Open:** fill in `[ACCESSIBILITY CONTACT NAME]` and `[CONTACT EMAIL]`.

### Privacy

**C-12. The privacy text was incomplete and partly inaccurate.**
- Where: the old `termsP5`.
- Problems: it said data is stored "only on this phone", but phone backups can include it. It did not say that the coordinates of saved places go to Google or Apple for addresses, did not name who receives what, did not mention transfers outside Israel, and gave no contact for privacy requests.
- Fix: a separate Privacy Policy screen in 5 languages (`src/app/privacy.tsx`), reachable before accepting the terms and from Settings. The terms now point to it. The consent checkbox now says "I agree to the terms of use and have read the privacy policy", so agreeing to terms and being informed about privacy are separate. Terms version raised to 2, so existing users see the updated terms once. **Fixed. Open:** operator name and email.

**C-13. No way to delete all data except uninstalling.**
- Fix: "Delete all my data" in Settings (`src/lib/deleteData.ts`). It removes places, actions, chosen people, the log and the run history, stops location monitoring, clears notifications and disconnects Gmail. Language, theme and terms acceptance are kept. **Fixed.**

**C-14. Permissions and consent.**
- Location, notifications, contacts and SMS are each asked separately through the phone's own prompts and can be skipped. They are not bundled with the terms. No change needed.

**C-15. Log retention.**
- The activity log keeps up to 300 entries with no time limit. It is on the phone only and can be cleared. This is acceptable, but a time limit is a product decision. **Open (optional).**

### Store and platform requirements (not Israeli law, but they block launch)

**C-16. Store and Google requirements.** Open
- Google Play and the App Store require a public privacy policy URL and the privacy forms (Data safety / privacy labels).
- Google Play restricts background location (it needs a declaration and a video) and SMS permission. The README already notes that a Play version must use one-tap SMS.
- The `gmail.send` scope is a **sensitive** scope: before the public can use Gmail sending, Google must verify the app, and verification needs a privacy policy on a domain you own.
- iPhone apps may need a privacy manifest.
- None of these can be done from code. **Open.**

### Intellectual property

**C-17. The LICENSE file was Expo's template notice ("Copyright 650 Industries"), and the repository is public.** Partly fixed
- Why it matters: it tells anyone the code is MIT-licensed by Expo, which is wrong about the owner and may grant more rights than you intend.
- Fix: LICENSE now says "Copyright (c) 2026 [OWNER FULL NAME]. All rights reserved." and package.json says `"license": "UNLICENSED"`. **Open:** put your full legal name (or company name) in LICENSE, and make the GitHub repository private, because a public repository can still be read and copied by anyone.

**C-18. Third-party licenses.**
- Every runtime dependency was checked in `node_modules`: React Native, React and Expo modules are MIT; Leaflet is BSD-2-Clause; MapLibre GL JS is BSD-3-Clause; maplibre-gl-leaflet is ISC; Ionicons is MIT; map data is ODbL (OpenStreetMap).
- The BSD licenses require their copyright notices in the app's documentation. Added an in-app "Open-source licenses" screen (`src/app/licenses.tsx`, list in `src/lib/legal.ts`). Map attribution is already shown on the map and in Settings.
- Nothing requires sharing your own source code. **Fixed.**

**C-19. Images and name.** Open
- The origin of the icon and splash images (`assets/`) is not documented. Confirm you created them or own the rights.
- Search "Geo Automations" in the Israel Patent Office trademark database before launch.
- The Google and WhatsApp logos used as icons describe the integrations; follow Google's sign-in branding rules if Google asks during verification. **Open.**

### Security

**C-20. Text in the map page could break out of its script tag.**
- Where: `PlaceMap.tsx`.
- A place name containing `</script>` could inject code into the map page. Only the user can type place names, so the risk is low.
- Fix: the data is now escaped. **Fixed.**

**C-21. `.env` was not ignored by git.**
- The values in it today are public client IDs, but a future secret could be committed by mistake.
- Fix: added `.env` to `.gitignore`. **Fixed.**

**C-22. Links inside the map page open inside the map view.**
- For example, the attribution link. Low risk: messages from the page are validated and can only move the pin.
- A change could open links in the browser instead. Not changed, to avoid breaking the map without a device test. **Open (low).**

**C-23. Dependency audit.**
- `npm audit --omit=dev`: 3 moderate findings in `minimatch` used by Expo's build tooling (`@expo/fingerprint`). This code does not ship inside the app on the phone. The suggested "fix" downgrades Expo, so it was not applied. **Open (low).** Update Expo normally.

**C-24. No secrets, no backend, no password storage, no admin functions, no SQL, no file uploads.**
- Gmail tokens are handled by Google's SDK. Gmail errors in the log keep at most 200 characters of Google's error text, which contains no tokens. No `console.log` in the app.
- No action needed.

---

## D. Changes made

| File | Change |
|---|---|
| `src/theme.ts` | 7 colours adjusted for 4.5:1 contrast. New `contrast()` and `onColor()` helpers. |
| `src/components/ui.tsx` | Button: label and disabled/busy state; text colour by contrast. Chip: role and selected state. Section headings marked as headers. Field: label and hint. Switch: label. Notice: live region. |
| `src/components/RuleEditor.tsx` | Names for move, delete and edit; switch label; day buttons as checkboxes; larger touch areas; headings. |
| `src/components/ActionEditor.tsx` | Remove-person label; insert-token labels; app list state; error is announced; headings and field labels. |
| `src/components/ContactPicker.tsx` | Contacts as checkboxes with name and number; search label. |
| `src/components/PermissionsPanel.tsx` | Each row reads its permission and status; Allow and battery buttons have roles. |
| `src/components/TimeField.tsx` | Time button reads "From: 08:00". |
| `src/components/Terms.tsx` | Reusable `LegalText`; terms now 9 sections; `PrivacyLink`. |
| `src/components/map/PlaceMap.tsx` | Script-safe data escaping; spoken label with alternatives. |
| `src/app/index.tsx` | Place card label, switch label, VoiceOver on/off action, header. |
| `src/app/zone/[id].tsx` | Labels and roles for Save, templates, search, results, shape choice, size slider. |
| `src/app/settings.tsx` | New "Privacy, accessibility and your data" section: Privacy policy, Terms, Accessibility statement, Open-source licenses, Delete all my data. Language list as radio options. |
| `src/app/welcome.tsx`, `src/app/terms.tsx` | Privacy policy link next to the terms; headings; language options as radios. |
| `src/app/log.tsx` | Roles for Clear and "Do it now"; headings; contrast. |
| `src/app/_layout.tsx` | Registers the 3 new screens. |
| `src/app/privacy.tsx`, `src/app/accessibility.tsx`, `src/app/licenses.tsx` | **New** screens. |
| `src/lib/legal.ts` | **New.** Operator, email and accessibility-contact placeholders, and the licenses list. |
| `src/lib/deleteData.ts` | **New.** "Delete all my data". |
| `src/lib/storage.ts` | `clearUserData()`; `TERMS_VERSION` 1 to 2. |
| `src/lib/geofencing.ts` | `clearZoneStates()`. |
| `src/i18n/en.ts`, `he.ts`, `ar.ts`, `ru.ts`, `es.ts` | 50 new texts and 5 updated texts, in all 5 languages (privacy policy, accessibility statement, contact section, delete data, accessibility labels). |
| `.gitignore` | Ignores `.env`. |
| `README.md` | Points to the legal texts and this review. |
| `docs/compliance/LEGAL_AUDIT.md` | This report. |
| `docs/compliance/legal-texts.md` | The privacy policy, accessibility statement and terms in Hebrew and English, ready for a web page. |

**Tests and results**

- `npm run typecheck`: passed, no errors.
- `npx expo lint`: passed, no warnings.
- `npx expo export --platform android`: the full app bundle builds.
- The project has no automated tests. **The changes were not tried on a real phone or with TalkBack or VoiceOver.** Please check on a phone: Settings > the new section, Delete all my data, the terms screen on first launch, and that the map still loads.

**Rebuild needed?** No native rebuild for the development build: all changes are JavaScript and text. Run `npx expo start` and the development app picks them up. A stand-alone (preview or store) build needs a new build to include them, as with any code change.

---

## E. Outstanding legal questions (cannot be answered from the code)

1. **Who is the operator?** You personally, an עוסק פטור, an עוסק מורשה, or a company? Name and contact email (and, for a business, its number).
2. **Is the app offered to the public, and is it free?** Will it ever have paid features?
3. **Accessibility applicability and exemption.** Your annual turnover and VAT status decide whether an exemption applies. The thresholds differ between sources (see section F sources). If you are exempt, keeping the accessibility work is still recommended.
4. **Who is the accessibility contact?** Under the regulations an accessibility coordinator is generally required only for employers of 25 or more, so for a solo developer this is most likely just a contact person. A lawyer should confirm.
5. **Do you agree that you hold no database?** If you ever add a server, analytics, crash reporting, accounts or support email logs, privacy obligations change. This includes the duty to inform, security regulations and possibly notification.
6. **Data retention.** Should the activity log delete old entries automatically after a set time?
7. **Governing law and courts** in the terms. Liability limits under the Standard Contracts Law, 1982.
8. **Third-party terms:** acceptance of Google API Services User Data Policy (for Gmail), OpenFreeMap's terms, and the store developer agreements. You don't need separate data-processing agreements with them as long as you yourself process no user data, but a lawyer should confirm.
9. **The repository license** (C-17) and ownership of the images (C-19).
10. **Messaging rules:** users send messages to their own contacts. Personal messages are not advertising, but the terms already forbid spam. A lawyer can confirm the wording against the Communications Law (section 30A, the "spam law").

---

## F. Pre-launch action plan

**You (no technical skills needed)**
1. [ ] Decide the operator details and contact email, then send them to a developer or fill in `src/lib/legal.ts` (3 lines).
2. [ ] Decide what the repository license should be, or make the repository private (C-17).
3. [ ] Confirm you made or own the icon and splash images. Search the app name in the trademark database.
4. [ ] Put the privacy policy (from `docs/compliance/legal-texts.md`) on a public web page.
5. [ ] Fill in the Google Play Data safety form and the App Store privacy labels to match the privacy policy table above.
6. [ ] Apply for Google OAuth verification for `gmail.send`, or launch without Gmail sending for the public.

**Developer**
1. [ ] Test this version on a real Android phone and iPhone: the new screens, Delete all my data, the map, and first launch.
2. [ ] Test with TalkBack and VoiceOver and at the largest font size. Fix anything cut off.
3. [ ] Optional: an accessible way to choose a place from a list instead of the map. Open map-page links in the browser (C-22). Auto-delete old log entries if you decide on a retention period.
4. [ ] Google Play: background location declaration and video. Use one-tap SMS in the Play version. iPhone: check the privacy manifest at build time.
5. [ ] Keep Expo and the libraries up to date.

**Israeli lawyer**
1. [ ] Review the terms of use and the privacy policy. Add governing law and jurisdiction.
2. [ ] Confirm the accessibility regulations' applicability and any exemption for your business.
3. [ ] Confirm that, with no server, you hold no "database" under the Privacy Protection Law after Amendment 13.

**Accessibility professional**
1. [ ] Test the app against Israeli Standard 5568 (WCAG 2.0 AA) on Android and iPhone. Update the accessibility statement with the results and the date.

---

## Sources (checked December 2026)

Legal requirements and how they relate to this app:

| Requirement | Source | Applies? | What the app needs |
|---|---|---|---|
| Accessibility of internet services, including apps: standard SI 5568 level AA, accessibility statement, exemptions | Equal Rights for Persons with Disabilities Law, 1998 ([Nevo](https://www.nevo.co.il/law_html/law01/p214m2_001.htm)); Accessibility of Service Regulations, 2013, reg. 35 and following ([Nevo](https://www.nevo.co.il/law_html/law01/500_865.htm)); Commission exemption service ([gov.il](https://www.gov.il/he/service/application_for_exemption_internet_people_with_disabilities)); SI 5568 publication ([gov.il](https://www.gov.il/BlobFolder/legalinfo/israeli_accessibility_standards_pdf/he/sitedocs_si-5568-2-september-2023.pdf)) | **Depends on circumstances**: an app offered to the public is generally covered, but exemptions exist for very small businesses (turnover up to 100,000 NIS or an עוסק פטור, per the regulation text; some guides cite other bands, for example [Kol Zchut](https://www.kolzchut.org.il/he/פטור_מחובת_הנגשה_לאתרי_אינטרנט_ואפליקציות)) | If not exempt: meet SI 5568 AA on two operating systems, publish an accessibility statement with contact details. Statutory damages without proof of harm exist (section 19NA of the law), which is why claims are common. |
| Privacy: definition of "database" (excludes a collection for personal, non-business use), sensitive information (item 7: provider location data, and location that reveals other sensitive information), duty to inform (s. 11), registration/notification (s. 8) | Privacy Protection Law, 1981, as amended by Amendment 13, in force 14 August 2025 ([Knesset text of the amendment](https://fs.knesset.gov.il/25/law/25_ls_bk_4326099.pdf)); Privacy Protection Authority services: [notification](https://www.gov.il/he/service/notice-obligation), [registration](https://www.gov.il/he/service/registration_in_the_database) | **Probably not to the developer**, who holds no database. Users' own use is personal. Second pass (S-6.2) lists what can change this; a lawyer must confirm. **Recommended anyway:** a clear privacy policy (also required by the stores). | Keep the no-server design, or re-review before adding any server or analytics. |
| Data security | Privacy Protection Regulations (Data Security), 2017 | Apply to database owners and holders. **Probably not applicable** while you hold no data. | None now. |
| Consumer protection | Consumer Protection Law, 1981 | **Not applicable**: no payments. | Re-check before charging money. |
| Unfair terms | Standard Contracts Law, 1982 | **Applies** to the terms of use, a standard contract | Lawyer review of the liability and jurisdiction clauses. |
| Gmail sending scope | Google: [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) (gmail.send is "sensitive"); [sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) | **Applies** if Gmail sending is offered to the public | Verification and a privacy policy on your own domain. |

Secondary sources used for orientation only (not official): Schwebel law firm summary of the accessibility regulations and exemptions; Or-Hof guide to Amendment 13; Kol Zchut pages on website and app accessibility. Where they differ from the regulation text, the regulation text should be followed, and a lawyer should confirm the current amounts.

---

# Second pass (9 December 2026)

This pass looks for risks the first pass missed. It does not repeat the first pass. Each item gives the evidence in the code, the severity, and what kind of requirement it is:

- **Law:** an Israeli legal requirement, or a likely one. A lawyer must confirm.
- **Platform:** a Google Play, App Store or Google OAuth requirement. Without it the app is rejected or a feature stops working.
- **Recommendation:** good practice.

**Status words**
- **Done:** changed in this pass, typecheck and lint pass. Not tried on a phone.
- **Open:** needs you, a lawyer, a professional, a store form, or a test on a real phone.

**How the native settings were checked:** `npx expo prebuild` was run on a scratch copy of the project, before and after the changes, and the generated `AndroidManifest.xml` and iOS `Info.plist` were read. The Android manifest that libraries add on top (the final "merged" manifest) only exists after a full Gradle build. That build was not run here. Instead, each library's own manifest was read (`node_modules/*/android/src/main/AndroidManifest.xml`). Check the merged manifest in the first real build.

## S-1. Background location

**S-1.1. Android permissions in the generated manifest.** Medium. Platform. **Done.**
- Evidence: the manifest asked for `ACCESS_BACKGROUND_LOCATION`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`, `READ_CONTACTS`, `SEND_SMS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE` and `INTERNET`.
- It also asked for three permissions the app never uses, all coming from the Expo template: `SYSTEM_ALERT_WINDOW` ("display over other apps"), `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`. Unused sensitive permissions draw reviewer questions and must be explained in Data safety.
- Fix: all three are blocked in `app.config.ts` (`android.blockedPermissions`). After the change, prebuild shows them as `tools:node="remove"`. The development build keeps "display over other apps" for its debug tools; store builds don't.
- **Needs a rebuild.**

**S-1.2. Purpose of each location permission.**
- Foreground location (`expo-location` geofencing and "My location") detects places and centres the map.
- Background location: geofences run while the app is closed (`src/lib/geofencing.ts`, `src/lib/backgroundTask.ts`).
- Foreground service of type `location` (declared by `expo-location`'s manifest): GPS tracking near a hand-drawn place (`SHAPE_WATCH_TASK`), with a visible notification.
- `RECEIVE_BOOT_COMPLETED` (from `expo-task-manager`'s `TaskBroadcastReceiver`): restores background tasks after a restart or app update.

**S-1.3. In-app disclosure before background location.** High. Platform (Google Play). **Done in code. Open: store listing and video.**
- Evidence: `src/components/PermissionsPanel.tsx` (around line 78) showed a short dialog, "On the next screen choose 'Allow all the time'…".
- Google Play's rule ([Google Play help 9799150](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en)) says the disclosure must:
  - be shown in normal use, before the permission prompt;
  - use the word "location";
  - say the app collects it "even when the app is closed or not in use";
  - say what it is used for.
- The old text did not say what is collected or why.
- Fix: new dialog text in all 5 languages. It says Geo Automations collects location data to notice arrivals and departures and run automations, even when the app is closed or not in use, and that location stays on the phone. A "Later" button was added. Nothing is requested unless the user taps Continue.
- Open:
  - Google also wants the same disclosure in the store description and on your website.
  - The Play Console "location permissions" declaration needs a video of about 30 seconds showing the disclosure, the permission prompt and the feature working in the background.
  - Google doesn't list geofencing apps as automatically approved. Each app is judged on its main feature, so approval is not guaranteed.

**S-1.4. Android 14 foreground service type.** Medium. Platform. **Open.**
- Evidence: `FOREGROUND_SERVICE_LOCATION` plus a `location`-type service from `expo-location`.
- Google Play asks apps that target Android 14 to declare each foreground service type in Play Console (App content), with a short description and often a video.

**S-1.5. iPhone settings.** Medium. Platform (App Review). **Done.**
- Evidence from the generated `Info.plist`:
  - `UIBackgroundModes` = `location`, `fetch`.
  - Location texts were good, except the older key `NSLocationAlwaysUsageDescription`, which showed the library's generic text "Allow $(PRODUCT_NAME) to access your location".
  - There were unused generic texts for motion (`NSMotionUsageDescription`, from `expo-location`) and Face ID (`NSFaceIDUsageDescription`, from `expo-secure-store`, which the app never uses).
  - All texts were English only.
- Apple reviewers reject vague or unused permission texts.
- Fix in `app.config.ts`:
  - `locationAlwaysPermission` now has a real purpose text.
  - `motionUsagePermission: false` removes the motion text.
  - `expo-secure-store` was removed from the project (not used anywhere), which removes the Face ID text.
  - Permission texts were added in Hebrew, Arabic, Russian and Spanish (`locales/*.json`, wired through `locales` in `app.config.ts`). Prebuild now creates `he.lproj`, `ar.lproj`, `ru.lproj` and `es.lproj`.
- Open: `fetch` background mode comes from a library and is probably unused. Leave it unless Apple asks.
- **Needs a rebuild.**

## S-2. Data and backups

**S-2.1. Full data map.**
- **On the phone** (SQLite key-value store from `expo-sqlite/kv-store`):
  - `zones.v1`: places and their actions, including recipients' names, phone numbers and emails, and message texts.
  - `log.v1`: the last 300 events, with place names, recipient labels and error text.
  - `lastRun.v1`, `recentEvents.v1`, `lastRunAt.v1`: run bookkeeping (place ids and times).
  - `regionState.v1`, `shapeState.v1`: inside or outside each place.
  - `settings.v1`, `language.v1`, `themePref.v1`.
  - The Google Sign-In SDK keeps its own session on the phone.
  - Notifications can show message text and recipient names on the lock screen.
- **Sent off the phone:** see the table at the start of this report. In addition:
  - Google receives the email itself through the Gmail API.
  - On Android, SMS sent directly by the app normally also appear in the phone's SMS app (the system stores them).
  - WhatsApp messages go through the WhatsApp app.

**S-2.2. Backups.** Medium. Recommendation (privacy by design). **Open: your decision.**
- Android: the generated manifest has `android:allowBackup="true"` with no exclusion rules (the backup rules that existed belonged to `expo-secure-store`, now removed). So Android Auto Backup can copy the whole SQLite store, including recipients' phone numbers, to the user's Google Drive, protected by their Google account.
- iPhone: app data is included in iCloud and computer backups by default.
- The privacy policy already says this.
- Options:
  - (a) Keep backups. Users keep their places when they move to a new phone.
  - (b) Set `android.allowBackup: false` in `app.config.ts` (needs a rebuild). Less data in cloud backups, but places are lost on a new phone. iPhone would need a native change.
- Recommendation: (a), with the disclosure already in place, unless your lawyer prefers (b).

**S-2.3. What "Delete all my data" removes (checked in `src/lib/deleteData.ts`, `src/lib/storage.ts`).** **Done (one gap fixed).**
- Removes:
  - places with their actions and recipients, the log, and run bookkeeping (`zones.v1`, `log.v1`, `lastRun.v1`, `recentEvents.v1`, `lastRunAt.v1`);
  - inside/outside state (`regionState.v1`, `shapeState.v1`).
- Stops geofencing and the drawn-place GPS watch (`syncGeofences()` with no places), and clears notifications on screen.
- If Gmail is connected, it calls Google to revoke the app's access, then signs out.
- Keeps language, theme, pause switch, "welcome done" and terms acceptance. None of these are personal information about other people.
- **Gap found and fixed:** `disconnectGmail()` ignored a failed revoke. With no internet, Google kept the access while the user was told everything was deleted.
  - Now `disconnectGmail()` reports whether the revoke reached Google.
  - Both "Disconnect" and "Delete all my data" tell the user when it didn't, and where to remove access in their Google Account (`gmailRevokeFailed`, 5 languages).
- Not removed (cannot be removed by the app):
  - copies in phone backups taken earlier;
  - emails in the Gmail "Sent" folder;
  - SMS in the phone's SMS app;
  - WhatsApp chats;
  - anything the recipients received;
  - Google's and Apple's own logs of address lookups, and the map providers' server logs.

**S-2.4. Log retention.** Low. Recommendation. **Open: your decision.**
- The log keeps the last 300 events with no time limit (`MAX_LOG` in `src/lib/storage.ts`).
- Suggested policy: also delete entries older than 90 days, and keep "Clear" and "Delete all my data".
- Not changed, because retention periods are a business decision.

## S-3. Message automation safety

**S-3.1. A message could be sent right after saving a place or opening the app.** High. Recommendation (safety). **Done.**
- Evidence: Android registers geofences with `INITIAL_TRIGGER_ENTER | INITIAL_TRIGGER_EXIT` (`node_modules/expo-location/.../GeofencingTaskConsumer.kt`, line 168). On iPhone `requestStateForRegion` is called (`EXGeofencingTaskConsumer.m`, line 94). So the phone reports "inside" or "outside" right after registration.
- The app ignores the report only if it already knows the state, and it only knows the state if a position was available when the place was saved (`syncGeofences`).
- With no position (GPS off, indoors), saving your Home place while at home could send the "arrived home" messages at once.
- Fix:
  - `src/lib/backgroundTask.ts`: a report for a place whose state is still unknown is recorded but sends nothing.
  - The same rule applies to the first GPS reading of a hand-drawn place.

**S-3.2. Repeated messages when standing near the border.** High. Recommendation (safety). **Done.**
- Evidence: duplicates were blocked only within 90 seconds (`DUPLICATE_WINDOW_MS`). GPS drift at a border can produce arrive, leave, arrive several minutes apart, and each one sent messages again.
- Fix: a 10-minute cooldown per place and direction (`COOLDOWN_MS`, `inCooldown` and `markRun` in `src/lib/storage.ts`, checked in `src/lib/engine.ts`, line 31). A skipped run is shown in Activity as "already ran less than 10 minutes ago" (5 languages).
- "Test now" is not affected.
- Side effect: if you leave and come back within 10 minutes, the second arrival sends nothing.

**S-3.3. Gmail retry could send the same email twice.** Medium. Recommendation. **Done (partly).**
- Evidence: `sendGmail` retried after any 5xx answer or any connection error. A 500 or 504 answer can come after Gmail already accepted the email.
- Fix (`src/lib/gmail.ts`): retry only when the request clearly didn't go through (no connection, 429 "too many requests", or 503 "unavailable").
- Small leftover risk: a connection that drops after Google received the email still causes one retry. The Gmail API has no way to prevent this completely.

**S-3.4. Late or out-of-order location events.** Medium. Recommendation. **Open.**
- Phones may deliver a crossing a few minutes late (the README already says so). Geofence events carry no time, so the app can't tell a late event from a fresh one.
- The state tracking ignores a repeated "inside" or "outside". The cooldown limits repeats.
- An "arrived" message can still go out after you have already left again. A full fix (checking the current position before sending) would cost battery. Consider it after testing on phones.

**S-3.5. Permissions revoked, no GPS, no internet, app closed.** Medium. **Behaviour checked in code. Open: phone test.**
- **Background location turned off:** `syncGeofences()` stops monitoring, and the home screen shows a warning (`homeLocationWarning`). Nothing is sent.
- **Notifications off:** reminders and one-tap actions fail and are logged as "Notifications are turned off" (`src/lib/notifications.ts`, line 48). The failure notice itself can't be shown.
- **SMS permission off (Android):** SMS falls back to a one-tap notification (`canSendSmsDirectly()`, `src/lib/actions.ts`, line 101).
- **No GPS:** geofences fall back to network location. Drawn places ignore GPS readings less accurate than 60 m (`MAX_ACCURACY`).
- **No internet:** Gmail fails after one retry, is logged as failed and the user gets a notification. There is no later re-send queue, which avoids late or duplicate emails.
- **App closed or killed by the system:** the background task still runs.
- **After a restart:** `expo-task-manager` re-registers on boot.
- **Force-stopped by the user:** Android removes the geofences until the app is opened. The app re-registers places every time it opens. iPhone behaviour after a swipe-away should be confirmed on a device.
- **None of this was tried on a phone.**

**S-3.6. Unwanted automatic messages.** High. Recommendation (safety, and it reduces legal exposure). **Done.**
- Already there:
  - "Test now" with a confirmation that warns messages really go out;
  - "Pause all automations" in Settings;
  - "At most once a day" per trigger;
  - recipients are required;
  - templates have no recipients.
- Added (`src/app/zone/[id].tsx`, `autoRecipients`): when saving a place adds people who will get a message with no tap (email, and SMS on Android), the app lists them and asks to confirm: "messages will be sent to … automatically, without asking you first. Make sure they agree to get them" (5 languages).

## S-4. Google Play and App Store

**S-4.1. SMS permission on Google Play.** High. Platform. **Open.**
- Google Play allows `SEND_SMS` for an app that isn't the default SMS app only through listed exceptions. **"Device automation"** is one of them: "apps that enable the user to automate repetitive actions across multiple areas of the OS" ([Google Play help 10208820](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en)).
- Geo Automations appears to match. But approval is "subject to Google Play review" and needs the Permissions Declaration Form, so it is not guaranteed.
- Fallback: a Play build without `SEND_SMS`. SMS then becomes one tap, as on iPhone, and the code already handles this.

**S-4.2. Google Play Data safety.** High. Platform. **Open.**
- The form must match the privacy policy. Google treats data the app sends off the phone as "collected" or "shared", with exceptions such as data the user explicitly chooses to send.
- Items to consider when filling it in:
  - **Location:** stays on the phone, except saved-place coordinates sent to the phone's geocoder (a system service) and the map area sent to OpenFreeMap.
  - **Contacts, and emails or phone numbers of recipients:** sent to Gmail when the user sets up email.
  - **Message content:** sent to Gmail.
  - **Email address:** from Google sign-in.
  - Encrypted in transit: yes (HTTPS).
  - Users can delete their data: yes, in the app.
- How each item is classified is a judgment call. Answer honestly and keep notes.

**S-4.3. Gmail (`gmail.send`) verification.** High. Platform. **Open.**
- `gmail.send` is a sensitive scope ([Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)). The README tells you to keep the Google project in "Testing" with yourself as a test user.
- In Testing, a user's authorization **expires 7 days after they agree** ([Google Cloud help 15549945](https://support.google.com/cloud/answer/15549945?hl=en)). Email automations then stop working until the user reconnects Gmail. The app shows "Google sign-in expired" in Activity.
- Unverified apps show a warning and are capped at 100 users in total.
- For a public launch you need:
  - sensitive-scope verification: privacy policy on your own domain, app home page, scope justification, demo video;
  - acceptance of the Google API Services User Data Policy.
- Otherwise, launch without Gmail sending.

**S-4.4. App Store privacy details and privacy manifest.** Medium. Platform. **Done in code. Open: App Store Connect.**
- Added `ios.privacyManifests` in `app.config.ts` with the reasons commonly needed by React Native and Expo:
  - UserDefaults CA92.1
  - file timestamps C617.1
  - system boot time 35F9.1
  - disk space E174.1
- Expo's guide says these may need to be declared by the app ([Expo: Apple privacy](https://docs.expo.dev/guides/apple-privacy/)). Prebuild now writes them into `PrivacyInfo.xcprivacy`.
- If Apple's email after upload asks for another reason, add it.
- App Store Connect "App Privacy" answers must match the privacy policy, as for Data safety.
- **Needs a rebuild.**

**S-4.5. Everything still needed for store submission.** **Open.**
- Privacy policy URL, and an accessibility statement on a web page.
- Data safety form, and App Privacy answers.
- Background location: declaration and video.
- Foreground service type declaration.
- SMS Permissions Declaration (or a build without SMS).
- Gmail OAuth verification (or no Gmail).
- Store descriptions that mention background location.
- Content rating questionnaire, target audience, and an ads declaration ("no ads").
- Support email.
- Real operator details in `src/lib/legal.ts`.
- A store build: the `production` profile in `eas.json`.

## S-5. Accessibility (second look)

**S-5.1. Map and drawing.** High. Law (if the regulations apply) and WCAG. **Open.**
- The map is a web page inside the app (`PlaceMap.tsx`).
- Not usable with VoiceOver or TalkBack:
  - dragging the pin;
  - tapping the map to place it;
  - freehand drawing (finger path; a screen reader takes over touch, so drawing is not possible);
  - tapping place labels on the home map.
- Usable alternatives: address search, "My location", the size slider (labelled in the first pass), and the place cards below the map.
- Drawn places cannot be created without the map. Circle places can.
- Recommended next step: a list of nearby addresses to choose from, and a note in the drawing hint that drawing needs touch.
- **Device test needed.**

**S-5.2. Other controls.** **Done.**
- A scan of every `Pressable`, `Switch`, `TextInput` and `Slider` in `src/` found one remaining control without a role (the `Card` component in `ui.tsx`). Fixed.
- Native pieces (system dialogs, time picker, modal sheets, permission prompts) come from the phone and are expected to be accessible. Not verified on a device.

**S-5.3. Large text.** Medium. **Open: device test.**
- No screen turns off text scaling. Only the day buttons cap growth at 1.4x.
- At the largest sizes, expect cut-off text in rows set to one line:
  - place name and address on cards;
  - conditions line;
  - log lines;
  - the 40-point day buttons.

**S-5.4. What can be checked automatically and what needs a phone.**
- **Checked automatically here:**
  - colour contrast of the main colour pairs (script);
  - that every interactive control has a role or name (code scan);
  - typecheck, lint and that the app bundle builds.
- **Needs a phone and a person:**
  - TalkBack and VoiceOver reading order and labels;
  - right-to-left reading in Hebrew and Arabic;
  - the largest font size and display zoom;
  - switch and keyboard access;
  - the map alternatives;
  - announcements of errors;
  - notifications.
- No physical accessibility testing has been done.

## S-6. Accuracy of the legal report

**S-6.1. Location as "information of special sensitivity" (corrected).** **Done in this report.**
- The first pass said location data is listed as specially sensitive. That was too broad.
- Item 7 of the definition in the consolidated text of Amendment 13 covers:
  1. "נתוני מיקום ונתוני תעבורה" as defined in the Criminal Procedure (Enforcement Powers – Communication Data) Law, 2008, that were **created by a licensed communications provider**;
  2. **"נתונים אודות מיקומו של אדם שיש בהם כדי ללמד על"** information in items (1)–(6) or (8)–(9), such as health, sexual life, religious beliefs or origin.
- The app's GPS readings are not provider data. A saved place could fall under the second part if it reveals such information, for example a clinic or a place of worship.
- Separately, location is an example of an identifier in the definition of "personal information".
- Source: [Knesset consolidated text](https://fs.knesset.gov.il/25/law/25_ls_bk_4326099.pdf). This is a consolidated working version. A lawyer should check the final wording published in Reshumot.

**S-6.2. "No developer server, so certain duties don't apply" (re-assessed).** Medium. Law. **Open: lawyer.**
- The reasoning still holds as far as the code shows: the developer never receives place, contact, message or location data. A collection kept "for personal use, not for business purposes" is excluded from "database", which covers users' own data on their phones.
- Things that can change the conclusion, and that a lawyer should weigh:
  1. Support and privacy requests sent to your email create a small collection that you hold. It is probably minor, but it is yours.
  2. Google Play Console and App Store Connect give you statistics and crash reports about users. These are mostly anonymous, but you do receive them.
  3. Whether a developer who designs the processing can be treated as the "controller" (בעל שליטה) even without receiving the data. Amendment 13 changed these definitions.
  4. Any future server, analytics, crash reporting or account system.
  5. General privacy-invasion rules (for example in section 2 of the law) apply to everyone, whether or not they hold a database.
- The report's wording was softened to "probably" and "a lawyer must confirm".

**S-6.3. Conclusions that need an Israeli lawyer.**
- Accessibility applicability and exemption.
- The "database" and "controller" questions (S-6.2).
- Whether specific saved places make location specially sensitive (S-6.1).
- Liability and jurisdiction clauses in the terms.
- Whether the backup default is acceptable (S-2.2).
- The wording of the privacy policy, terms and accessibility statement.

## S-7. Repository and intellectual property

**S-7.1. Secrets in Git history.** **Done: none found.**
- All commits on all branches were searched for:
  - Google API keys (`AIza…`), OAuth client secrets (`GOCSPX`, `client_secret`), private keys (`BEGIN … KEY`), AWS, Slack and GitHub tokens, and `password=`;
  - committed `.env`, keystore, `.p8`/`.p12`, `google-services.json` and `GoogleService-Info.plist` files.
- Only placeholders were found, for example `GOOGLE_MAPS_ANDROID_API_KEY=AIza...` in an old `.env.example`.
- The EAS project id and Google client ids are public identifiers, not secrets.
- `.env.example` still mentioned an "Android maps key" that no longer exists. Fixed.

**S-7.2. LICENSE and third-party assets.** **Open** (same as C-17 and C-19).
- `LICENSE` is still Expo's template MIT notice in a public repository.
- All runtime libraries have permissive licenses. Ionicons is MIT.
- The map data is ODbL, with attribution shown on the map and in Settings.
- The OpenFreeMap tiles are free to use with attribution, under their own terms.

**S-7.3. Branding and trademarks.** Low to medium. **Open.**
- The app uses Google's and WhatsApp's logos (Ionicons `logo-google`, `logo-whatsapp`) and their names to describe the integrations. This is generally accepted as describing what an app works with, but:
  - Google sign-in has branding guidelines that Google's verification may check;
  - the store listing must not suggest Google or Meta endorse the app.
- "Geo Automations" is a descriptive name. Search the Israel Patent Office and the stores for similar names before launch.

## Second pass: changes made

| File | Change |
|---|---|
| `src/lib/backgroundTask.ts` | A first state report for a place (or the first GPS reading of a drawn place) no longer sends messages |
| `src/lib/storage.ts`, `src/lib/engine.ts` | 10-minute cooldown per place and direction, cleared by "Delete all my data" |
| `src/lib/gmail.ts` | Retry only when the email clearly didn't go through. `disconnectGmail()` reports whether Google revoked access |
| `src/lib/deleteData.ts`, `src/app/settings.tsx` | The user is told when Google access could not be revoked |
| `src/app/zone/[id].tsx` | Confirmation before saving new automatic recipients |
| `src/components/PermissionsPanel.tsx` | Google Play-style background location disclosure, with "Later" |
| `src/components/ui.tsx` | Role for tappable cards |
| `src/i18n/*.ts` | 4 new texts and 2 rewritten texts, in all 5 languages |
| `app.config.ts` | Blocked 3 unused Android permissions; iPhone purpose texts fixed; motion text removed; privacy manifest reasons; iPhone permission texts in 4 more languages |
| `locales/he.json`, `ar.json`, `ru.json`, `es.json` | **New:** translated iPhone permission texts |
| `package.json`, `package-lock.json` | Removed the unused `expo-secure-store` |
| `.env.example` | Removed the stale "Android maps key" mention |
| `docs/compliance/LEGAL_AUDIT.md` | Corrected the location-data and "no server" statements; added this second pass |

**Checks:**
- `npm run typecheck`: passed.
- `npx expo lint`: passed.
- `npx expo export --platform android`: the bundle builds.
- `npx expo prebuild` on a scratch copy: the generated Android manifest and iOS `Info.plist` show the intended changes.
- No automated tests exist. Nothing was tried on a phone. No Google or Apple review has happened.

**Rebuild:**
- The `app.config.ts` changes (permissions, iPhone texts, privacy manifest) and removing `expo-secure-store` change native settings, so **a new build is needed**, including a new development build.
- The other changes are JavaScript and load with `npx expo start` on the current development build.

## Second pass: outstanding items

**You:** decide on backups (S-2.2) and log retention (S-2.4).

**Store forms:**
- Data safety and App Privacy (S-4.2, S-4.4).
- Background location declaration and video (S-1.3).
- Foreground service type (S-1.4).
- SMS declaration (S-4.1).
- Gmail verification (S-4.3).

**Developer:**
- Make a new build and test on Android and iPhone:
  - first launch;
  - the location disclosure;
  - saving a place while standing in it with GPS off;
  - the cooldown;
  - Delete all my data with and without internet;
  - reading the final merged Android manifest.
- Optional: accessible place picker (S-5.1), late-event check (S-3.4).

**Lawyer:** S-6.2 and S-6.3.

**Accessibility professional:** S-5.1, S-5.3, S-5.4.

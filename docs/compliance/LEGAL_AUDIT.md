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
- **Sensitive information:** yes. Location data is listed as "information of special sensitivity" under Amendment 13 of the Privacy Protection Law. It is processed on the user's own phone.
- **Phone backups:** Android's default backup setting is on (Expo's default `allowBackup` is true and `app.config.ts` does not change it), and iPhone backs up app data to iCloud by default. So the app's data can end up in the user's own Google or Apple backup. The old privacy text said data stays "only on this phone". This is now stated correctly.

---

## A. Executive summary

**Honest assessment: the app is in reasonable technical shape for an Israeli launch, but it is not ready to publish yet, and nothing here proves legal compliance.**

What works in your favour:
- The design is very privacy-friendly. You run no servers, collect nothing yourself and have no analytics. If this stays true, many heavy obligations of the Privacy Protection Law (database registration or notification, the 2017 Data Security Regulations, a privacy officer) appear not to apply to you, because you do not hold a database. A lawyer should confirm this.
- There are no payments, so consumer protection rules on pricing, subscriptions and cancellation do not apply today.
- No secrets or keys are exposed in the code.

What must happen before launch:
1. **Fill in your details** (who provides the app and a contact email) in `src/lib/legal.ts`. Until then the app shows bracketed placeholders like `[OPERATOR NAME]` on purpose.
2. **Decide the accessibility question with a lawyer**: whether the accessibility regulations apply to you, and whether you are exempt (for example as an עוסק פטור or a very small business). Either way, get an accessibility professional to test the app with TalkBack and VoiceOver.
3. **Have a lawyer review** the terms of use and the privacy policy (they are drafts).
4. **Publish the privacy policy on a public web page.** Google Play, the App Store and Google sign-in all require a link, and Gmail sending needs Google's verification.
5. **Fix the LICENSE file question** (see C-17). The repository is public and currently says it is MIT-licensed by Expo.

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

**C-17. The LICENSE file is Expo's template notice ("Copyright 650 Industries"), and the repository is public.** Open
- Why it matters: it tells anyone the code is MIT-licensed by Expo, which is wrong about the owner and may grant more rights than you intend.
- Fix: a business decision. Either replace it with your own license (open source with your name, or "all rights reserved") or make the repository private. Not changed in this review, so nothing is decided for you. **Open.**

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
| Privacy: definition of "database" (excludes a collection for personal, non-business use), sensitive information (includes location data), duty to inform (s. 11), registration/notification (s. 8) | Privacy Protection Law, 1981, as amended by Amendment 13, in force 14 August 2025 ([Knesset text of the amendment](https://fs.knesset.gov.il/25/law/25_ls_bk_4326099.pdf)); Privacy Protection Authority services: [notification](https://www.gov.il/he/service/notice-obligation), [registration](https://www.gov.il/he/service/registration_in_the_database) | **Probably not to the developer**, who holds no database. Users' own use is personal. **Recommended anyway:** a clear privacy policy (also required by the stores). | Keep the no-server design, or re-review before adding any server or analytics. |
| Data security | Privacy Protection Regulations (Data Security), 2017 | Apply to database owners and holders. **Probably not applicable** while you hold no data. | None now. |
| Consumer protection | Consumer Protection Law, 1981 | **Not applicable**: no payments. | Re-check before charging money. |
| Unfair terms | Standard Contracts Law, 1982 | **Applies** to the terms of use, a standard contract | Lawyer review of the liability and jurisdiction clauses. |
| Gmail sending scope | Google: [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) (gmail.send is "sensitive"); [sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) | **Applies** if Gmail sending is offered to the public | Verification and a privacy policy on your own domain. |

Secondary sources used for orientation only (not official): Schwebel law firm summary of the accessibility regulations and exemptions; Or-Hof guide to Amendment 13; Kol Zchut pages on website and app accessibility. Where they differ from the regulation text, the regulation text should be followed, and a lawyer should confirm the current amounts.

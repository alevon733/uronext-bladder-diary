# UroNext Bladder Diary

A progressive web app for urology patients. They log drinks, urinations, leaks, bedtime and waking time for a few days, then share a PDF with their doctor. It works in the browser and installed on the Home Screen, online and offline, in English, German, Spanish, French, Catalan and Russian.

**Diary entries never leave the device.** They are stored in the browser (IndexedDB) and the PDF is made there too. The [backend](https://github.com/alevon733/uronext-backend) is only used for push reminders and the doctor's name, and the app works without it.

## Run it

Needs Node 22.

```sh
npm install
npm run dev          # http://localhost:3000, without offline support
npm run build        # static site in out/, including the service worker
npm start            # serves out/ on http://localhost:3000
```

Copy `.env.example` to `.env.local` to connect a backend. The values are built into the app, so build again after changing them.

## Check it

```sh
npm run lint
npm run typecheck
npm test             # calculations, drinking plan, languages, reminders
npm run e2e          # the exported app in a real browser (run npm run build first)
```

## Put it online

Upload `out/` to any static host that serves HTTPS. Serve `/diary` from `diary.html`, and don't let the host cache `/sw.js`, or patients get updates late.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/theme.ts` | The brand colors, in one place. After a change, run `node scripts/make-icons.mjs` for the app icons |
| `src/app/globals.css` | Fonts and all styles |
| `src/i18n/` | One file per language. English is the source, and the compiler reports missing texts |
| `src/lib/days.ts` | Diary days, 24-hour and night totals, gaps, averages |
| `src/lib/plan.ts` | The drinking plan |
| `src/lib/report.ts` | The PDF |
| `src/lib/reminders.ts` | Reminder times, the test reminder and the calls to the backend |
| `src/components/install.tsx`, `src/lib/install.ts` | Install instructions for iPhone and Android, and which browser gets which |
| `scripts/sw.template.js` | The service worker: offline storage and notifications |

## How the numbers are calculated

A diary day runs from waking up to waking up again. The first urination after waking counts towards the night before it, so it is left out of its own day and included in the previous one. A missing amount is never treated as zero: totals show "at least", and shares and averages leave that day out. Without a logged waking time a new day begins at 05:00, and the values that depend on the waking time stay blank. `tests/days.test.ts` has a three-day diary worked out by hand.

## Releasing

Raise `version` and set `releaseDate` in `package.json` with every change to the app (and run `npm install` for the lock file). The checks on GitHub fail when the app changed and the version didn't go up.

- Last number: improvements, fixes and new features. This is the normal case.
- Second number: a major release of new features. Only when the owner says so.
- First number: a rewrite of the whole app. Only when the owner says so.

Patients see the version at the bottom of Settings, with the first 6 digits of the commit it was built from and the release date. The build takes the commit from `BUILD_COMMIT`, or else from the Git folder.

A new version is downloaded in the background when the app is opened, or comes back to the front, with a connection. It is used the next time the page is loaded, or at once when the patient taps Update in the notice above the navigation bar (`src/components/update.tsx`). The notice is left out of the entry forms, so nothing typed is lost.

## When the app is already installed

A page opened in the browser asks Chrome or Edge whether the app is installed (`related_applications` in the manifest) and, once in each tab, suggests opening it. A web page can't open the app itself. On Android, Chrome compares the address of the manifest, one per language, and reads three at most: after installing in one language and changing to another, the app may not be found. Safari and Firefox can't tell, so on iPhone everyone in the browser reads where to find the app.

## Pictures in the install dialog

Chrome on Android shows three pictures of the app when it asks to install it. They are made from the app itself with the sample diary: `npm run build && npx playwright test --config scripts/screenshots.config.ts`, then build again. Repeat it when Today, the urination form or Diary look different.

## Fonts and icons

Inter and Literata, both under the SIL Open Font License (`public/fonts/*-LICENSE.txt`).

The PDF uses static copies in `public/fonts/`, cut down to Latin and Cyrillic letters and the signs the report needs. `tests/report.test.ts` fails when a character is missing from them.

`src/app/fonts/literata-italic-by.woff2` holds only the letters b and y of Literata Italic, for "by Dr. …" beside the logo.

The language, check and arrow icons are from Lucide (`public/icons/lucide-LICENSE.txt`). The others were drawn for the app.

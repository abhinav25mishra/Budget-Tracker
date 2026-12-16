<p align="center">
  <img src="assets/images/icon.png" alt="Budget Tracker app icon" width="112" />
</p>

<h1 align="center">Budget Tracker</h1>

<p align="center">
  <strong>Track your money. Plan your spending. Stay in control.</strong><br />
  A simple, offline-first personal finance app for Android.
</p>

<p align="center">
  <strong>v1.0.1</strong> · Android · React Native · Expo · SQLite · MIT License
</p>

---

## Overview

Budget Tracker is a personal expense and budget management application designed to make everyday money management simple. Record income and expenses manually, monitor monthly spending, set budgets, work toward savings goals, and receive reminders before mobile recharge plans expire.

The app is designed for people who want to manage their finances without linking a bank account, creating an online account, or storing their financial information in the cloud. The standalone Android release works offline, and amounts are displayed in Indian rupees (₹).

## Features

| Feature | What it does |
| --- | --- |
| **Dashboard** | View total recorded balance, monthly income, expenses, net savings, recent transactions, and a six-month financial trend. |
| **Transaction management** | Manually add, edit, delete, search, and filter income and expense records. |
| **Monthly budgets** | Set overall and category-specific spending limits, monitor usage, and see budget warnings. |
| **Safe to spend today** | Estimate a daily spending allowance using remaining budget, days in the month, and recorded available funds. |
| **Spending statistics** | Review spending patterns and identify categories that account for the largest share of expenses. |
| **Categories** | Organize transactions with built-in and custom categories. |
| **Savings goals** | Set savings targets and manually track progress. |
| **Recharge reminders** | Record the recharge amount, purchase date, validity period, and expiry date, and schedule a local reminder before expiry. |
| **Appearance** | Switch between light, dark, and system themes, with the chosen preference saved locally. |

Recharge reminders do not automatically create transactions or deduct money. Budget and savings figures are based on the records you enter, not live bank balances. The daily spending allowance is an estimate, not a guarantee or financial recommendation.

## Privacy & data storage

Privacy is a core design decision, rather than an optional cloud setting.

- **Local storage:** Financial records are stored in an on-device SQLite database.
- **No bank integration:** Transactions are entered manually, with no bank login, account linking, or automatic bank-data collection.
- **No cloud sync or online sign-in:** The standalone application does not need an online service to manage your records.
- **Offline release:** The verified v1.0.1 APK does not request Android's `INTERNET` permission.
- **Local notifications:** Recharge reminders are scheduled on the device, without a remote notification server.
- **No export or restore feature:** CSV/PDF exports and in-app backup/restore are intentionally excluded.
- **Android backup disabled:** The Android configuration disables app-data backup and includes rules excluding the application's data from backup and transfer.

> **Data loss by design:** Uninstalling the app or clearing its storage is intended to remove your locally stored financial records. Reinstalling starts with a fresh database rather than restoring an earlier budget. There is no built-in recovery feature. Normal in-place updates should retain data when Android accepts the update and the application ID and signing certificate match.

The app relies on Android's app sandbox and device security. It does not provide a separate app-lock screen or claim application-level database encryption. Notification delivery can vary with Android permissions, battery optimization, and device settings.

## Android compatibility

| Property | Release v1.0.1 |
| --- | --- |
| Platform | Android |
| Version code | 2 |
| Minimum Android version | Android 7.0 (API 24) |
| CPU architectures | ARM64 (`arm64-v8a`) and ARM32 (`armeabi-v7a`) |
| Combined ARM APK size | Approximately 54 MB |
| Distribution | Signed APK, installed directly on the device |

The combined ARM release was tested successfully on a Redmi 8A Dual running Android 10. The minimum API level is a build requirement, not a guarantee that every Android device has been tested. This ARM build does not include x86 or x86_64 emulator binaries.

## Install on Android

1. Check the [GitHub Releases](https://github.com/abhinav25mishra/Budget-Tracker/releases) page for a maintainer-published, signed APK. If no APK is available there, the repository currently provides source code only; build one locally using the instructions below.
2. Transfer the trusted APK to your Android phone and open it.
3. If Android asks, allow installation from that trusted file source. Keep general device security protections enabled.
4. Launch Budget Tracker and add your income, expenses, and budgets.
5. Allow notifications if you want recharge-expiry reminders.

For an in-place update, use an APK signed with the same signing certificate as the installed version. Do not uninstall merely to update: uninstalling intentionally removes the stored records.

## Tech stack

| Technology | Purpose |
| --- | --- |
| React Native | Native mobile UI |
| Expo (SDK 58) | Mobile tooling and native module integration |
| TypeScript | Typed application code |
| Expo Router | File-based navigation |
| Expo SQLite | Local relational database |
| Zustand | Application and theme state management |
| Expo Notifications | Local recharge reminders |
| ESLint | Static code-quality checks |
| Android Gradle Plugin | Local Android APK builds |

## Project structure

```text
Budget-Tracker/
├── assets/                  # App icons and other visual assets
├── plugins/                 # Expo native configuration plugins
├── src/
│   ├── app/                 # Expo Router screens and tab navigation
│   ├── components/          # Reusable UI and finance components
│   ├── database/            # SQLite configuration and initialization
│   │   ├── migrations/      # Versioned schema changes
│   │   └── repositories/    # Database access and repository tests
│   ├── hooks/               # Shared React hooks
│   ├── services/            # Finance, settings, and reminder logic
│   ├── store/               # Zustand state management
│   ├── theme/               # Shared themes and design tokens
│   ├── types/               # TypeScript data models
│   └── utils/               # Calculations and formatting utilities
├── app.json                 # Expo app and Android configuration
├── package.json             # Dependencies and project scripts
└── README.md
```

## Getting started with development

### Prerequisites

- Node.js and npm (Node.js 22 was used during development)
- Git
- For native Android builds: a compatible JDK, Android SDK, Build Tools, and correctly configured `JAVA_HOME` / `ANDROID_HOME`
- An Android device or compatible emulator for testing

### Clone and install dependencies

```bash
git clone https://github.com/abhinav25mishra/Budget-Tracker.git
cd Budget-Tracker
npm ci
```

### Start the development server

```bash
npx expo start
```

Use a compatible Expo Go version for supported features, or an Android development build when native notification or configuration behavior needs testing. The development server may require a network connection; this is separate from the offline standalone release. Always verify native permissions, notifications, and install/uninstall behavior using the final APK.

### Run static checks

```bash
npx expo install --check
npx tsc --noEmit
npm run lint
git diff --check
npm audit --omit=dev
```

## Build a standalone Android APK locally

On a fresh checkout with a working Android build environment:

```bash
npx expo prebuild --platform android
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
```

Inspect the APK output under:

```text
android/app/build/outputs/apk/release/
```

Before distributing an APK:

1. Configure your own release signing key. Never use someone else's private key or expose signing credentials in Git, and do not distribute a debug-signed APK as the official release.
2. If signing an unsigned APK manually, align it with `zipalign` **before** signing with `apksigner`. See the [Android signing documentation](https://developer.android.com/tools/apksigner) and [zipalign documentation](https://developer.android.com/tools/zipalign).
3. Verify the resulting signature using `apksigner verify --verbose` and check APK alignment.
4. Confirm the final manifest excludes unnecessary permissions, including `INTERNET` for the offline release, and that backup rules remain in place.
5. Test installation, an in-place update, offline operation, local reminders, dark mode, and a fresh install after uninstalling, using non-personal test records.

The generated native Android directory and private signing files are not intended for version control. Do not regenerate an existing native directory without preserving any local signing or build configuration you need. For more information on native setup, see [Expo local production builds](https://docs.expo.dev/guides/local-app-production/).

## Quality & testing

The application has been validated during development with database migration and integrity checks, repository tests, TypeScript compilation, ESLint, dependency audits, and manual Android testing. Category and transaction repository tests each passed 17 cases during development. Release APK signing and alignment were verified, and the combined ARM release opened successfully on Android 10.

Use synthetic test records when testing or reporting a bug. Never include an actual financial database, personal transaction history, email address, notification details, or a signing credential in screenshots, sample data, logs, issues, or pull requests.

## Contributions & feedback

Feedback, bug reports, and improvement ideas are welcome through [GitHub Issues](https://github.com/abhinav25mishra/Budget-Tracker/issues).

When proposing changes:

- Keep the app focused on practical, manually managed personal finance features.
- Preserve offline functionality and avoid unnecessary permissions.
- Run the static checks and test the affected behavior.
- Never commit private records, credentials, databases, signing keys, or local backup files.
- Review the staged changes before opening a pull request.

## License

This project is licensed under the **MIT License**. See the license file in the repository for the full terms.

## Maintainer

Maintained by [Abhinav Mishra](https://github.com/abhinav25mishra).

If Budget Tracker is useful to you, consider starring the repository.

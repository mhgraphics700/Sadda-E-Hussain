# Sadda-e-Hussain


## Upgrade 1.2 (December 2026)

- Reworked the Ibadat & Islamic Guidance hub so its main cards and marja choices no longer open external websites. They now open in-app screens or the app's existing local reading modules.
- The Quran tile opens the locally bundled Surah Ya-Sin reader (83 Arabic ayahs with the included Urdu translation). The package does not contain the complete Quran, so the hub states this limitation.
- The Islamic reading tile opens only bundled material: Surah Ya-Sin, Hadith-e-Kisa, existing duas/ziyarat, and mojzaat/virtues.
- Added an in-app Qibla bearing calculator using GPS or a manually selected Pakistani city, with compass-sensor support where the device exposes an absolute heading.
- Added offline prayer-time estimates using device date/time zone and selectable Jafari or Karachi University calculation settings. Displayed times should be checked against the user's marja and local mosque timetable.
- Added Android coarse/fine location permissions and the WebView geolocation permission callback.
- Marja selection remains local and saved in-app. This package still does not include a complete, verified marja-specific fiqh database; it will not invent or mix rulings.
- Kept the daily ibadat checklist and its local per-day storage.

## Verification status

JavaScript syntax and source archive integrity are checked when packaging. An Android APK build is not certified unless Gradle completes successfully on a machine with the required Android SDK and dependencies.

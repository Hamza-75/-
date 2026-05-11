# Dream Tracker — Android APK

A minimal native Android wrapper that loads the Dream Tracker web app
from bundled assets. The APK ships the HTML/CSS/JS from the repo root
so there is **one source of truth** — edit `../app.js`, rebuild, done.

## What you get
- **~3 MB debug APK** (AppCompat + AndroidX WebKit + your web files)
- **Installs on Android 7.0+** (minSdk 24)
- **Fully offline** — data lives in WebView localStorage
- **Service worker works** — WebView loads from `https://appassets.androidplatform.net`
  via `WebViewAssetLoader`, satisfying the secure-context requirement
- **Adaptive launcher icon** (flame on dark background)

## How the APK is built

### Option A — GitHub Actions (recommended, zero setup)
Every push to `master` / `main` / `feature/**` triggers
`.github/workflows/build-apk.yml`. The workflow:

1. Installs JDK 17 and Android SDK (API 34 + build-tools 34.0.0)
2. Runs `gradle assembleDebug`
3. Uploads **`DreamTracker-debug.apk`** as a workflow artifact

**To download your APK:**
1. Go to the repo → **Actions** tab
2. Click the latest successful "Build Android APK" run
3. Scroll to **Artifacts** → download `DreamTracker-APK`
4. Unzip → transfer the `.apk` to your phone
5. On your phone, enable "Install unknown apps" for your file manager → tap the APK → install

**For a tagged release** (e.g. `v1.0.0`), the workflow also attaches the APK to a GitHub Release automatically:
```bash
git tag v1.0.0
git push origin v1.0.0
```

### Option B — Build locally
Requirements: JDK 17, Android SDK with API 34 + build-tools 34.0.0, Gradle 8.9+.

```bash
cd android
gradle assembleDebug
# APK is at app/build/outputs/apk/debug/app-debug.apk
```

Or with Android Studio: **File → Open → select `android/` folder → Run**.

## Updating the web app
Just edit the files in the repo root (`index.html`, `app.js`, `styles.css`,
`sw.js`, `manifest.webmanifest`). The Gradle `copyWebAssets` task copies
them into the APK on every build.

## File layout
```
android/
├── build.gradle              # AGP 8.5.2
├── settings.gradle
├── gradle.properties
└── app/
    ├── build.gradle          # minSdk 24, target 34, pulls web assets
    └── src/main/
        ├── AndroidManifest.xml
        ├── java/com/hamza/dreamtracker/MainActivity.java
        └── res/
            ├── values/{strings,colors,themes}.xml
            ├── drawable/ic_launcher_{background,foreground}.xml
            └── mipmap-anydpi[-v26]/ic_launcher[_round].xml
```

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.3] - 2026-12-08

### Changed
- Bumped release version to `1.3.3` (`versionCode 10`).
- Suppressed all shrink progress, background-service, and completion notifications in `ShrinkBackgroundPlugin` / `ShrinkForegroundService` while the user is on the application screen (`Lifecycle.State.RESUMED`). Notifications and the foreground service now activate only when the user leaves the app (`handleOnPause`) and are cleared upon returning (`handleOnResume`).

## [1.3.2] - 2026-12-07

### Added
- Background processing notice on the shrink progress screen when **Work in background** is enabled, indicating whether notifications are active and offering an **Enable notifications** action when notifications are off.
- Non-prompting `checkNotificationPermission` method in `ShrinkBackgroundPlugin` so the app can verify Android `POST_NOTIFICATIONS` status without triggering a dialog.

### Changed
- Bumped release version to `1.3.2` (`versionCode 9`).
- Enforced Android `POST_NOTIFICATIONS` permission synchronization for **Shrink notifications** on app load, focus/resume, settings reset, and toggle—preventing the setting from remaining enabled without granted permission and re-requesting permission when toggled on.

## [1.3.1] - 2026-12-06

### Changed
- Bumped release version to `1.3.1` (`versionCode 8`).

### Fixed
- Fixed incomplete multi-character sanitization (`js/incomplete-multi-character-sanitization`) in `minifyMarkup` (`src/packages/core/src/text_shrink.ts`) by stripping HTML comments in a fixed-point loop so nested or overlapping comment markers cannot leave behind `<!--`.

## [1.3.0] - 2026-12-06

### Added
- Background shrinking support on Android via a dedicated foreground service (`ShrinkForegroundService` / `ShrinkBackgroundPlugin`) with partial wake lock so compression continues when switching apps or locking the screen.
- Live shrinking progress notification displaying the file name, percentage, status message, and progress bar, followed by a completion notification once the shrunk file is ready.
- **Work in background** and **Shrink notifications** toggles in Settings (both enabled by default), with the notification toggle automatically hidden when background working is disabled.

### Changed
- Bumped release version to `1.3.0` (`versionCode 7`).

## [1.2.0] - 2026-11-27

### Added
- Offline built-in PDF viewer powered by `pdfjs-dist` with lazy page canvas rendering, page indicator (`currentPage / totalPages`), document title display, and zoom controls (`−`, reset `%`, `+`) localized in English and Turkish.

### Changed
- Bumped release version to `1.2.0` (`versionCode 6`).

### Fixed
- Fixed the PDF viewer showing a blank white screen on Android WebView, mobile browsers, and extension-disabled desktop windows by rendering PDFs directly to `<canvas>` instead of relying on `<iframe src="blob:...">`.
- Fixed mobile touch swipe dragging canceling after a few frames and snapping back to the starting page by handling single-touch horizontal drags with non-passive `touchmove` listeners, symmetric axis locking, and a 30% distance commit threshold.

## [1.1.1-pre.1] - 2026-11-27

### Changed
- Changed the Android app launcher icon background from dark `#051810` to `#FFFFFF` across adaptive icons, legacy square/round mipmaps, and the 512×512 store icon while keeping the launch splash screen background matched to `#18191C`.

## [1.1.0] - 2026-11-27

### Added
- Support for shrinking text, markup, data, and source-code files (`.txt`, `.py`, `.json`, `.xml`, `.svg`, `.html`, `.css`, `.js`, `.ts`, `.csv`, `.md`, `.yaml`, `.sql`, and more) with either format-preserving minification or `.gz` compression (`100 KB`, `500 KB`, `1 MB`, or custom presets).
- Live pre-shrink estimated output size and savings percentage before compressing, plus automatic detection and a disabled-button tooltip when a file cannot be shrunk further with current settings or at all.
- Expanded **More options** controls across categories: `WebP` photo output, **Original (100%)** no-resize mode for photos, videos, and PDFs, quality presets, black-and-white photo toggle, video FPS and sound controls (`Normal`, `Low`, `Off`), and PDF image size/quality controls.
- Editable recent-files history limit (`1–50`, default `10`) in Settings alongside `Keep recent files`.
- Global drag-and-drop, clipboard image/file paste, photo thumbnails in Shrink and Recent files, and direct handoff between **View** and **Shrink**.
- Startup update notification on Android powered by Google Play's In-App Updates API (`com.google.android.play:app-update`) with **Not now** and **Update** actions opening the Google Play listing.

### Changed
- Redesigned the interface into a cleaner, streamlined layout with a neutral **Dark** (`#18191c`) default theme (5 themes total), hairline dividers, and collapsed **More options** progressive disclosure.
- Replaced instant tab transitions with a continuous 3-pane horizontal swipe pager featuring smooth ease-out settle and hold-to-stop velocity decay.
- Made Save Location options platform-accurate (hiding unsupported directory pickers and save prompts where browsers/Android WebView do not support them).
- Updated [Privacy Policy](PRIVACY_POLICY.md), [Terms of Use](TERMS_OF_USE.md), [Security Policy](SECURITY.md), and documentation for `1.1.0`.
- Bumped release version to `1.1.0` (`versionCode 5`).

### Fixed
- Implemented RFC-4180 CSV parsing for quoted fields, commas, and newlines in the built-in viewer's table view.
- Prevented unprobable video containers (such as `.mkv`) from remaining stuck on `Checking size…`.
- Localized progress status messages in English (`en_us`) and Turkish (`tr_tr`).
- Synced the Settings footer version string directly with `package.json`.

## [1.0.3] - 2026-11-10

### Fixed
- Fixed mobile UI sizing issue on Android phones where a hardcoded max-width constraint caused pillarbox black borders and restricted content width on devices wider than 430px.
- Set base viewport background to the theme shell color on mobile and native Capacitor platforms, eliminating dark border artifacts on high-resolution displays.
- Added horizontal safe-area insets (`safe-area-inset-left`, `safe-area-inset-right`) across header, content scroll view, and bottom navigation bar.
- Added bottom scroll padding to prevent content crowding above the bottom scene navigation bar.
- Balanced settings theme selection grid layout so lone trailing options span full width.
- Fixed file size inflation bug where files smaller than a chosen preset (e.g. an 894 KB video under a 10 MB limit) were re-encoded at high bitrates, causing output files to expand instead of shrink.
- Added strict size-reduction guarantees across video and image encoders: target bitrates and byte budgets are automatically capped below the source file's size and bitrate, and compressors will never return an output larger than the input file.
- Enhanced target picker to default to a sub-source target when all standard presets exceed the input file size, and added "Already fits" indicators on presets larger than the file.
- Corrected savings receipt to prevent false-positive green checkmarks and `-0%` savings when an output matches or cannot be reduced below the source size.

### Changed
- Bumped Android release to `1.0.3` (`versionCode 4`) for Google Play rollout.

## [1.0.2] - 2026-11-09

### Changed
- Bumped Android release to `1.0.2` (`versionCode 3`) for Google Play Console rollout.
- Updated repository ignore rules for local Play Store graphic assets.

## [1.0.1] - 2026-11-09

### Changed
- Replaced legacy Android raster splash drawables with the AndroidX `SplashScreen` API (`core-splashscreen`) and enabled R8 code minification and resource shrinking (`shrinkResources`) for smaller `.aab` release bundles.
- Updated CodeQL workflow to analyze Java sources in build-less mode (`build-mode: none`).

### Security
- Hardened browser download and preview object URLs in `saveFile.ts` and `FileViewer.tsx` against DOM XSS (`js/xss-through-dom`).

## [1.0.0] - 2026-11-08

First stable production release for Google Play and web.

### Added
- Google Play Android release build (`.aab`) via Capacitor (`com.reveltechnologies.filesizeminimizer`, targetSdk 36, portrait-locked, AndroidX `SplashScreen` API, adaptive launcher icons, native file saving and sharing).
- Bundled `@ffmpeg/core` (`ffmpeg-core.js` and `ffmpeg-core.wasm`) locally so video compression works 100% offline without external CDN requests.
- Dedicated [Privacy Policy](PRIVACY_POLICY.md) (`PRIVACY_POLICY.md`) linked in Settings alongside Security Policy, Terms of Use, and GPL-3.0 License.
- Portrait mobile UI with `logo.png` header, full-screen horizontal swipe navigation, and bottom slide/tap bar across **View**, **Shrink**, and **Settings**.
- On-device **View** scene for `.txt`, `.log`, `.json`, `.csv`, code/config files, HEIC photos, PDFs, audio/video, and binary hex/text inspection.
- Multi-language support (`en_us` and `tr_tr`) with automatic device language detection on first launch.
- **Settings** scene with 5 themes (Dark Green default), output folder mode, custom file prefix/suffix, and default compression options.
- Local IndexedDB history for the last 10 viewed and last 10 shrunk files with re-view, re-download, and clear/disable controls.
- `run.py` launcher for running the app locally in a standalone portrait window.

### Changed
- Moved workspace packages (`apps/`, `packages/`, `package.json`) into `src/`.
- Simplified UI copy, codebase comments, and repository documentation.

## [0.5.0-beta.1] - 2026-11-08

### Added
- Pre-release mobile UI, local file viewer, themes, i18n (`en_us`, `tr_tr`), and local file history.

## [0.4.2-beta.1] - 2026-11-05

### Added
- Unit tests for file picking, target calculation, and progress smoothing in `apps/web`.

### Changed
- Updated Vitest to 5.1.0.

## [0.4.1-beta.1] - 2026-11-05

### Added
- GitHub Actions workflow (`tests.yml`) running unit tests, type checks, lint, and build.

## [0.4.0-beta.1] - 2026-10-29

### Added
- PNG output option for PNG and WebP images to preserve transparency.

### Fixed
- Preserved transparency instead of forcing JPG conversion on transparent PNGs.

## [0.3.0-beta.1] - 2026-10-29

### Added
- Low-bitrate video warning with an option to shrink anyway.
- Receipt notice when a file cannot be reduced below the target size.

### Security
- Fixed polynomial regex in ffmpeg stream parsing.

## [0.2.0-alpha.1] - 2026-10-27

### Added
- Combine multiple photos into a single A4 PDF under a target size.

## [0.1.0-alpha.1] - 2026-10-26

### Added
- Initial web app and `@revel/core` package for local video, photo, and PDF compression.

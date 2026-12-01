# TimeLedger v1.7.1 Release Notes

**TimeLedger v1.7.1** fixes the macOS downloads. The app itself is unchanged from v1.7.0.

## 🐛 Bug Fixes

- **macOS**: The app bundle now has a valid ad-hoc signature. In v1.7.0 the signature was incomplete, so macOS could refuse to open the downloaded app and report it as damaged

## ⬆️ Upgrading

- Replace the installed app with the new version — your data is kept

## 📦 Installation

### macOS
- **TimeLedger-1.7.1-universal.dmg** — Universal Binary for Intel and Apple Silicon Macs
- **TimeLedger-1.7.1-arm64.dmg** — Apple Silicon Macs only

TimeLedger is not notarized by Apple, so macOS blocks the first launch after a download:

1. Move TimeLedger to the Applications folder and open it once, then dismiss the warning
2. Open **System Settings → Privacy & Security** and click **Open Anyway** next to the message about TimeLedger (macOS 12 and earlier: **System Preferences → Security & Privacy → General**)
3. Confirm that you want to open the app

### Windows
- **TimeLedger.Setup.1.7.1.exe** — Standard installer
- **TimeLedger.1.7.1.exe** — Portable version (no installation required)

### Linux
- **TimeLedger-1.7.1.AppImage** — Linux binary (x64)

## 🙏 Thank You

Thank you for using TimeLedger! If you encounter any issues or have feature requests, please [open an issue on GitHub](https://github.com/carstenlucke/TimeLedger/issues).

---

**Full Changelog**: https://github.com/carstenlucke/TimeLedger/compare/v1.7.0...v1.7.1

# TimeLedger v1.7.0 Release Notes

**TimeLedger v1.7.0** makes it faster to record time and more flexible to report on it. You can now pick projects through search, favorites and recently used projects, and build reports from any combination of quarters, months and calendar weeks.

## ⏱️ Time Entries

- **Searchable project picker**: Find a project by its name or customer instead of scrolling through a long dropdown
- **Quick select**: When creating an entry, your favorites and up to five recently used projects are available with a single click
- **Smart preselection**: New entries start with the project of the most recently created entry
- **Full keyboard control**: Type to search, use the arrow keys to move and Enter to select
- Paused and completed projects are labeled in the picker

## ⭐ Favorite Projects

- **Mark projects as favorites** with the star on the Projects page or in the project picker
- **Sort by favorites**: Click the star column on the Projects page to list your favorites first
- **Cmd/Ctrl + D**: Toggle the favorite status of the highlighted project in the open picker

## 📊 Reports

### Flexible Periods
- Choose between **No Restriction**, **Quarter**, **Month**, **Calendar week** and **Exact dates**
- **Select several periods** at once, with gaps and across years — the report shows one combined total
- **Shift + click** selects everything in between; clicking a quarter or month heading selects the whole group
- Jump to the current or previous quarter, month or week with one click
- Your selection is **carried over** when you switch between modes, adjusted to fit the new one: a coarser mode selects the surrounding periods, weeks are assigned by their Thursday, and **Exact dates** spans from the first to the last selected day, including any gaps
- Calendar weeks follow **ISO 8601** (Monday to Sunday)

### Reliable Exports
- If you change a filter after generating a report, the export is disabled until you generate it again, so an exported file always matches the selected filters

## 📁 Projects

- **Remove a customer** from a project using the new option in the customer field, or by clearing the field
- **Remove the hourly rate** from a project by clearing the field
- An hourly rate of 0 is now shown in the project form

## 🧭 App

- **Version display**: The installed version is now shown at the top of the sidebar, below the app name

## 🐛 Bug Fixes

- New time entries and invoices now default to **today's local date**; depending on the time zone and time of day, a neighboring day could be suggested before
- **Weekly chart**: Sundays are no longer counted in two weeks, the empty week at the beginning is gone, and weeks around the turn of the year are assigned to the correct year
- **Dates** are no longer shown one day too early in time zones west of UTC
- **Cmd/Ctrl + N** on the Time Entries page now always uses current projects and entries

## ⬆️ Upgrading

- Your existing database is upgraded automatically when you first start v1.7.0 — no manual steps are required

## 📦 Installation

### macOS
- **TimeLedger-1.7.0-universal.dmg** — Universal Binary for Intel and Apple Silicon Macs
- **TimeLedger-1.7.0-arm64.dmg** — Apple Silicon Macs only

### Windows
- **TimeLedger.Setup.1.7.0.exe** — Standard installer
- **TimeLedger.1.7.0.exe** — Portable version (no installation required)

### Linux
- **TimeLedger-1.7.0.AppImage** — Linux binary (x64)

## 🙏 Thank You

Thank you for using TimeLedger! If you encounter any issues or have feature requests, please [open an issue on GitHub](https://github.com/carstenlucke/TimeLedger/issues).

---

**Full Changelog**: https://github.com/carstenlucke/TimeLedger/compare/v1.6.0...v1.7.0

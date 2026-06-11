# 5-Set Forge — Desktop Edition

Standalone, fully-offline strength tracker. **No accounts, no servers, no recurring costs.** All your data lives on your computer.

This is an [Electron](https://www.electronjs.org/) wrapper around the same React UI you've been using on the web, with the cloud backend replaced by an in-browser IndexedDB store (via [Dexie](https://dexie.org/)).

---

## 1. What's inside

```
/app/desktop/
├── electron/             ← Electron main process + preload
│   ├── main.js
│   └── preload.js
├── src/                  ← React UI (identical to the web version)
│   ├── pages/, components/, lib/
│   └── lib/api.js        ← IndexedDB-backed (Dexie) — same exports as the web API client
├── public/               ← HTML shell, icons
├── seed/data.json        ← Your existing workout data exported from the cloud version
├── build-resources/icon.png  ← Installer icon
└── package.json          ← electron-builder config + scripts
```

When the app launches for the very first time, it reads `seed/data.json` and copies your 6 sessions, 7 achievements, and all your settings (current targets, theme, cycle) into the local database. After that, the seed file is ignored — the local DB is the source of truth.

---

## 2. Quick start (one-time setup on your Windows machine)

You need **Node.js 18+** installed: <https://nodejs.org/> (LTS is fine). After installing Node, open **PowerShell** (or Command Prompt) and run:

```powershell
# 1. Install Yarn (Node's installer ships with corepack which provides yarn)
corepack enable

# 2. Move into the project folder
cd path\to\desktop

# 3. Install dependencies (takes ~3–5 minutes the first time)
yarn install

# 4. (Optional) Run the app live in dev mode to sanity-check before building
yarn dev
```

Dev mode opens an Electron window pointing at the React dev server. Close it when satisfied.

---

## 3. Build the Windows installer

From the same `desktop/` folder:

```powershell
yarn make
```

This runs `react-scripts build` then `electron-builder --win --x64`. It produces two files in `desktop\dist\`:

| File | Use |
|---|---|
| `5-Set-Forge-Setup-1.0.0.exe` | Standard installer — double-click, choose install location, creates Start-menu & desktop shortcuts |
| `5-Set-Forge-1.0.0.exe` *(portable)* | No install required — copy anywhere (USB stick, sync folder…) and run |

Pick whichever you prefer. Both bundle Electron + the React build + your seed data; nothing else is required on the target machine.

> First build takes ~5–10 minutes because `electron-builder` downloads the Electron binary (~120 MB) and caches it. Subsequent builds are much faster.

---

## 4. Mac / Linux builds (optional)

```bash
yarn package:mac     # .dmg — must run on a Mac
yarn package:linux   # .AppImage + .deb — runs on any Linux
```

Cross-OS builds technically work but signing / notarising is OS-specific, so we recommend building each OS on a matching machine.

---

## 5. Where does my data live?

On Windows, Electron stores IndexedDB under:

```
%APPDATA%\5-Set Forge\IndexedDB\
```

You can back this folder up directly, OR use **Settings → Backup & Restore** inside the app to download a single `.json` file containing everything. Restoring is one click.

---

## 6. Updating the app later — manual or **automatic**

The desktop app now ships with **auto-update via GitHub Releases**. Two paths exist:

### Manual (simple) — replace the installer yourself
1. Re-run `yarn make`, install the new `.exe` over the old one.
2. Your IndexedDB data is preserved (stored under `%APPDATA%`, not inside the app folder).

### Automatic (recommended) — push a release, every installed copy updates itself
This is set up but needs you to do a small one-time configuration.

**One-time setup:**

1. Push this project to a **public** GitHub repo, e.g. `vondehnvisuals/5-set-forge`.
2. Open `desktop/package.json`, find `"build" → "publish"`, and confirm the `owner` and `repo` match your GitHub repo (defaults to `vondehnvisuals/5-set-forge`):
   ```json
   "publish": [{
     "provider": "github",
     "owner": "vondehnvisuals",
     "repo": "5-set-forge",
     "releaseType": "release"
   }]
   ```
3. Create a GitHub **personal access token** with `public_repo` scope: <https://github.com/settings/tokens/new>. Copy it.

**To release a new version** (whenever you have a new build to ship):

```powershell
# 1. Bump the version in package.json (e.g. 1.0.0 → 1.0.1)
# 2. Set the GitHub token for this shell session
$env:GH_TOKEN = "ghp_yourTokenHere"

# 3. Build + upload the installer to a GitHub Release in one shot
yarn publish:win
```

That creates a draft release on GitHub with `5-Set-Forge-Setup-1.0.1.exe` and a `latest.yml` manifest attached. **Edit the release on GitHub and click "Publish"** — the moment you do, every installed copy will, within ~5 seconds of next launch, see the update banner, download silently, and prompt to restart.

**On the user side (you on your desktop)**: nothing to do — the auto-updater runs ~5 seconds after launch, downloads in the background, and shows the "Update Ready · Restart Now" banner in the bottom-right when it's safe to install. There's also a manual **Check for Updates** button in Settings → Updates.

> Privacy note: the updater only contacts `https://github.com` to read public release metadata. No tracking, no telemetry.

---

## 7. Known parity differences vs. the cloud version

- **PWA install prompt** is removed (you're already in an installed app).
- **Service worker / manifest** are unused inside Electron but left in `public/` for reference.
- **CSV export** writes a file directly via the browser download API instead of fetching from a server endpoint.
- **Backup & Restore** is new — replaces the old "deploy and sync" workflow.
- **Auto-update banner** appears in the bottom-right when a new GitHub release is available.

All other features (live session, rest timer, achievements, charts, heatmap, theme toggle, edit session, log past workout) work identically.

---

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `yarn` not recognised | Run `corepack enable` in an elevated PowerShell, restart shell |
| `electron-builder` fails on Windows code-signing | You don't need signing for personal use — the install just shows a SmartScreen warning, click "More info → Run anyway" |
| Blank window on launch | Open DevTools (Ctrl+Shift+I) and check console; usually a path issue in `electron/main.js` |
| Seed data didn't load | Delete `%APPDATA%\5-Set Forge\IndexedDB` and relaunch — it re-seeds on first run |

---

## 9. Cost summary

| Item | Cost |
|---|---|
| Running this app | **$0 forever** |
| Hosting | none — local only |
| Account | none |
| Recurring fees | none |

You now truly own this app.

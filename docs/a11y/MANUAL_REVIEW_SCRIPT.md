# Manual accessibility review (owner action 15)

About 45 to 60 minutes. It covers what automated checks cannot: how a screen reader reads the app, and how it works on a real phone. Fill in the **Result** column with Pass, Fail, or N/A (not available), and write anything odd in **Note**, even if it is not strictly a failure.

## Before you start: open the release candidate (10 minutes)

Run these in PowerShell, from the repository folder. The release folder is wherever you keep `2026-12-agri-fs-climate-18`; the example assumes `agrinexus-releases` in your home folder.

```powershell
npm run build
```

```powershell
New-Item -ItemType Directory -Force dist/data | Out-Null; Copy-Item -Recurse "$HOME/agrinexus-releases/2026-12-agri-fs-climate-18", "$HOME/agrinexus-releases/current.json" dist/data/
```

```powershell
npx vite preview --port 4173 --strictPort
```

On this computer, open `http://localhost:4173/`. The Overview should name release `2026-12-agri-fs-climate-18`. Press Ctrl+C in the terminal to stop the server.

### For the phone (same Wi-Fi)

The app checks every data file, which browsers only allow over HTTPS or on `localhost`. So the phone needs HTTPS, with a certificate you make yourself. It stays in your temporary folder.

```powershell
$dir = Join-Path $env:TEMP 'agrinexus-review'; New-Item -ItemType Directory -Force $dir | Out-Null; $openssl = Join-Path (Split-Path (Split-Path (Get-Command git).Source)) 'mingw64\bin\openssl.exe'; & $openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj '/CN=agrinexus-review' -keyout "$dir\key.pem" -out "$dir\cert.pem"
```

```powershell
$env:AGRINEXUS_REVIEW_CERT_DIR = Join-Path $env:TEMP 'agrinexus-review'; npx vite preview --config vite.review.config.mjs --host --port 4174 --strictPort
```

The terminal prints a **Network** address, such as `https://192.168.x.x:4174/`. Type it into the phone. The phone warns that the certificate is not trusted: choose **Advanced**, then **Proceed** (Android), or **Show Details**, then **visit this website** (iPhone). If Windows asks about the firewall, allow private networks only. Stop the server when you have finished, and delete the folder:

```powershell
Remove-Item -Recurse -Force (Join-Path $env:TEMP 'agrinexus-review')
```

## A. NVDA with Firefox on Windows (25 to 30 minutes)

NVDA is free: <https://www.nvaccess.org/download/>. Use Firefox and `http://localhost:4173/`.

| Keys | Action |
|---|---|
| NVDA key | Insert (or Caps Lock, if you chose that) |
| Ctrl | Stop speaking |
| H / Shift+H | Next / previous heading |
| D | Next landmark |
| T | Next table; then Ctrl+Alt+arrows move between cells |
| NVDA+Space | Switch between browse mode (reading) and focus mode (using a control) |
| NVDA+F7 | List of headings, links, and landmarks |
| NVDA+Q | Quit NVDA |

Keep the **Speech viewer** open (NVDA menu, Tools) if you prefer to read what is said.

| # | Do this | Listen for | Result | Note |
|---|---|---|---|---|
| A1 | Open the home page. Press D a few times, then NVDA+F7 | "banner", "Modules navigation", "main", "content information"; one level 1 heading; headings in a sensible order | | |
| A2 | Press Tab once, then Enter on "Skip to main content" | Reading continues at the page heading | | |
| A3 | Follow the "Agriculture" link with Enter | The new page heading "Agriculture" is announced on its own | | |
| A4 | Press T to reach "Values by area" and move with Ctrl+Alt+arrows | The table caption with indicator, unit, and year; column names as you move across; country names as you move down | | |
| A5 | Tab to "Simple map", press Enter, then Tab to the map. Press NVDA+Space if arrows do not move areas. Use Page Down, Enter, and Escape | Each area's name and value; Enter selects it and a chart heading for it appears; Escape leaves the area | | |
| A6 | Tab to the **Period** slider and use Left and Right arrows | The year, not a bare position number; the table caption changes to match | | |
| A7 | Tab to "Previous period" and "Play periods"; play, then pause | The period is announced once per step; nothing plays until you ask; Pause works at once | | |
| A8 | Open "Compare". Add Burkina Faso, Mali, and Niger | Each control has a name; you can tell which areas are chosen; a way to remove each one | | |
| A9 | On Compare, find the chart's table with T | The chart itself is silent; the table gives every value with its status | | |
| A10 | Open "Country profile" and choose Burkina Faso | Sections and cards are headings; each value says its period, unit, and status | | |
| A11 | Press the "Français" button, then read a few paragraphs | NVDA **switches to a French voice** (NVDA settings, Speech, "Automatic language switching" on); French reads as French | | |
| A12 | Open "Data catalogue", type `zzzz` in the filter's Search box | The number of matching indicators is announced (0) | | |
| A13 | Error state: with the server running, rename `dist/data/2026-12-agri-fs-climate-18/catalogue/domains.json` to `domains.off`, then reload `#/catalogue` with Ctrl+F5 | An alert is announced, with a "Retry" button | | |
| A14 | Rename the file back, then press "Retry" | The catalogue appears; you are not lost | | |

## B. VoiceOver on an iPhone or a Mac (10 minutes, only if you have one)

Otherwise write "not available" in the first row. iPhone: Settings, Accessibility, VoiceOver (triple-click the side button once set as the shortcut). Use the HTTPS address above. Mac: Cmd+F5, and open `http://localhost:4173/` on the Mac itself after running the same commands there.

| # | Do this | Listen for | Result | Note |
|---|---|---|---|---|
| B1 | Swipe right through the home page and Agriculture | Names for every button and link; no unlabelled items | | |
| B2 | Rotor, Headings, then Rotor, Landmarks | The same structure as A1 | | |
| B3 | Adjust the Period slider by swiping up and down | The year is spoken | | |
| B4 | Read three rows of "Values by area" | Area, period, value, and status in order | | |

## C. A real phone at 200% text (10 to 15 minutes)

Use a phone about 360 px wide, if you have one. Set system text to the largest size near 200% (Android: Settings, Display, Font size; iPhone: Settings, Display & Brightness, Text Size, or in Safari the "aA" button, 200%). Use the HTTPS address above.

| # | Do this | Look for | Result | Note |
|---|---|---|---|---|
| C1 | Open each module from the navigation | Nothing cut off or overlapping; no sideways scrolling of the whole page | | |
| C2 | On Agriculture, choose "Simple map" and tap a country | The map fits; the tap selects; the chart for that country appears | | |
| C3 | Use the Period slider and the "Previous period" button with one finger | Both work without dragging, using the button | | |
| C4 | Scroll the "Values by area" table sideways | Only the table scrolls, not the page; text stays readable | | |
| C5 | Tap "This period (CSV)" | A file downloads or opens | | |
| C6 | Try the zoom buttons on the interactive map, then pinch | Both work; you can get back to the whole map | | |

## How to report

Write the results in the "Manual results" section of [`docs/ACCESSIBILITY_REVIEW.md`](../ACCESSIBILITY_REVIEW.md), or send this file back with the columns filled in. For each part, note:

- the device and its operating system version;
- the browser and its version;
- the screen reader and its version (NVDA menu, Help, About);
- anything confusing, even if it is not a failure.

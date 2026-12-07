# Installation

PinNPad has two parts:

- **PinNPad Studio**: a desktop program. A small server runs on your computer only and answers
  nothing but Studio's own window (a browser pointed at http://127.0.0.1:8765 gets a notice, not Studio).
- **PinNPad Loader** (optional): a script window inside Altium Designer.

## Windows installer (recommended)

1. Download **`PinNPad-Setup-1.0.0.exe`** from the GitHub **Releases** page.
2. Run it. No administrator rights are needed; PinNPad installs for your Windows user only.
   Windows may show *"Windows protected your PC"* because the installer is not code-signed:
   click **More info › Run anyway**.
3. The installer asks for:

   | Page | |
   |---|---|
   | Library folder | where your parts, KiCad libraries and the Altium queue are saved |
   | Altium libraries | **PinNPad default libraries** (`PinNPad.SchLib` / `PinNPad.PcbLib`, copied into the library folder; an existing file is never overwritten) or **your own** `.SchLib` / `.PcbLib` |
   | Altium Loader | the folder for the loader script; put it next to your other Altium scripts if you like |
   | AI assistant (optional) | install **Claude Code** and/or **Codex CLI** and sign in with your own Claude or ChatGPT account. Each opens a window that installs the tool (official installer, or for Codex the official Windows release from github.com/openai/codex), then the sign-in page of Anthropic or OpenAI. No Node.js, npm or PowerShell 7 needed. Skip it if you want; Studio has the same buttons under *Settings › AI connections* |

4. Start **PinNPad Studio** from the Start menu (or the desktop shortcut). It opens in its own window.
   Closing the window stops it.
5. In Altium Designer, *File › Open* `PinNPad_Loader.PrjScr` from the Altium Loader folder once, then
   run `PinNPadLoader.vbs` (see [altium.md](altium.md)). The loader's **Open PinNPad Studio** button
   starts the installed Studio.

Everything the installer asked is saved in `PinNPad_config.ini` in the install folder
(`%LOCALAPPDATA%\Programs\PinNPad`). Edit it with Notepad, or run the installer again to change it.

**Update:** run the new installer. Your answers are remembered, your libraries are not touched.
**Uninstall:** *Windows Settings › Apps › PinNPad*. Your library folder and libraries are kept.
Claude Code and Codex stay installed (they are separate programs); remove them as described in
[troubleshooting.md](troubleshooting.md) if you want.

**Licences:** PinNPad is MIT licensed. The installed folder contains `LICENSE.txt`,
`THIRD_PARTY_NOTICES.md` and `THIRD_PARTY_LICENSES.txt` (also shown in Studio under
*Settings › About & licences*). See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Install from source (developers, macOS / Linux)

### Requirements

| | |
|---|---|
| Operating system | Windows 10/11 (Studio also runs on macOS/Linux with `python -m pinnpad`; the Altium Loader is Windows only) |
| Python | 3.12 or 3.13, 64-bit ([python.org](https://www.python.org/downloads/)); tick *Add python.exe to PATH* |
| Internet | Once, for the first start (Python packages). Afterwards only for online AI options |
| Altium Designer | Optional. AD 26.1.1 or newer recommended |
| KiCad | Optional. KiCad 7 or newer |

### Install

1. Download the repository (green **Code** button > *Download ZIP*) or clone it:
   ```
   git clone https://github.com/abusakib/PinNPad.git
   ```
2. Put the folder where it should stay, for example `D:\PCB\PinNPad`.
   Avoid moving it later: the Python environment inside `.venv` breaks when moved
   (delete `.venv` after a move and start Studio again).
3. On Windows, double-click `scripts\start_studio.bat`. On macOS or Linux, run these commands from the repository root:

   ```sh
   python3 -m venv .venv
   .venv/bin/python -m pip install -e .
   .venv/bin/python -m pinnpad
   ```

The Windows launcher creates `.venv` on first start. The development install uses the dependencies in `pyproject.toml`:

| Package | Used for |
|---|---|
| `flask` | the local server |
| `pdfplumber` | reading datasheet text and tables |
| `pypdfium2` | page images of the datasheet |
| `pywebview` | desktop window |
| `cascadio`, `numpy` | optional: real 3D preview of imported STEP files (OpenCASCADE) |

If `cascadio` cannot be installed, everything still works; imported STEP files are then shown
as an outline box. You can install it later with the **Install STEP viewer** button in the
3D MODEL panel, or:

```
.venv\Scripts\python.exe -m pip install cascadio numpy
```

## Optional: AI tools

You only need one of these, and none are required. See [extraction.md](extraction.md).

The easiest way: Studio › *Settings › AI connections* › **Install** / **Sign in**. It runs
PinNPad's setup scripts (`src/pinnpad/resources/ai_setup/install-claude.ps1`, `install-codex.ps1`) in a PowerShell
window. They work in the Windows PowerShell 5.1 every Windows 10/11 PC has. Codex's official
`install.ps1` needs PowerShell 7, so without it the script downloads the official Windows release
from github.com/openai/codex into `%LOCALAPPDATA%\Programs\Codex`. Or install them yourself:

**Claude Code** (uses a Claude Pro or Max plan):
```
irm https://claude.ai/install.ps1 | iex
claude          # sign in once in the browser, then type /exit
```

**Codex CLI** (uses a ChatGPT plan):
```
irm https://chatgpt.com/codex/install.ps1 | iex
codex login     # sign in with ChatGPT in the browser
```

Neither needs Node.js. (npm also works: `npm.cmd install -g @openai/codex`.)

### Update

Download the new version and update the checkout or extract the new source archive into a fresh folder. Keep your own
`PinNPad_config.ini`. Your libraries are not inside the program folder and are not touched.

### Uninstall

Delete the PinNPad folder. Settings for private options are stored in
`%USERPROFILE%\.pinpad_studio.json`; temporary files in `%TEMP%\pinpad_studio`.

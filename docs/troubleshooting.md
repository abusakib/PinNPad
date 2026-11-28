# Troubleshooting

## Log files

| Program | Log |
|---|---|
| PinNPad Studio | `%TEMP%\pinpad_studio\studio.log` |
| PinNPad Loader (Altium) | `%TEMP%\PinNPad_Loader.log` |

Paste `%TEMP%` into the Explorer address bar to open the folder. Attach the log when you open an
issue.

## Installing

| Problem | Fix |
|---|---|
| *Windows protected your PC* | The installer is not code-signed. Click **More info › Run anyway** |
| The installer says PinNPad is running | Close Studio (*Settings › Quit Studio*) and click Retry |
| Want to change the library folder, libraries or loader folder | Run the installer again (it remembers your answers), or edit `PinNPad_config.ini` in the install folder |

## PinNPad Studio

| Problem | Fix |
|---|---|
| Red bar: *Studio was updated, but the old Studio program is still running* | *Settings › Quit Studio* (or end **PinNPad Studio.exe** in Task Manager), then start Studio again |
| The page looks old after an update | Press **Ctrl+F5** in the Studio tab |
| *Extraction failed: lost the connection* | Studio stopped. Start it again from the Start menu (or **Open PinNPad Studio** in the loader) and look at `studio.log` |
| *Could not read this PDF* | The PDF is damaged or protected. Open and *Print to PDF* it, then use the new file. If it says *DLL load failed*, reinstall the latest release |
| Footprint empty after extraction | A required value was not found: see **Checks** and fill in the highlighted fields |
| BGA lands empty or a warning about the ball diameter | Enter the ball diameter **b** from the package drawing |
| Round pads where the datasheet has square ones (or the other way) | **SMD pad shape** in the PACKAGE panel: *All rectangular* / *All round*, or run Extract again |
| Pads stick out of a module body | Set **Body centre X/Y** (datasheet land pattern), see [footprints.md](footprints.md) |
| A long datasheet gives poor results | Type the exact **Part** and **Package**, then Extract again; Studio shows which pages it used |

## AI connections

| Problem | Fix |
|---|---|
| *Claude Code is not installed* / *Codex CLI is not installed* | *Settings › AI connections › Install* |
| *not signed in* | *Settings › AI connections › Sign in*, and sign in with your Claude / ChatGPT account |
| Installed, but Studio still says *not found* | Wait a few seconds with *AI connections* open (it checks by itself); if it stays, *Settings › Quit Studio* and start it again |
| The Codex window shows red text about `OSArchitecture` | That is OpenAI's installer in old PowerShell. Use **Install** in Studio: PinNPad's script uses the official GitHub release instead |
| Install fails behind a company proxy or firewall | Ask IT to allow `claude.ai`, `github.com`, `chatgpt.com`; or use **Copy prompt** with claude.ai / chatgpt.com in the browser |
| Claude Code asks for *git-bash* | Older Claude Code version: **Install** again to update, or install [Git for Windows](https://git-scm.com/downloads/win) |
| Usage limit reached | The extraction uses your own plan's limits; wait, or use another mode |

## 3D

| Problem | Fix |
|---|---|
| Imported STEP shown as a blue box | The STEP viewer did not load. Installed version: reinstall the latest release. From source: **Install STEP viewer** in the 3D MODEL panel |
| *DLL load failed* for the STEP viewer | Install the Microsoft Visual C++ Redistributable 2015–2022 (x64) |
| Model stands on its side / upside down | Rotate X (or Y) by 90 / 180, then **Auto-align** |

## Altium Loader

| Problem | Fix |
|---|---|
| List stays empty | In Studio set Output to Altium and **Save to library**; the loader message shows the folder it watches |
| *Library not found* | Check `altium_schlib` / `altium_pcblib` in `PinNPad_config.ini` (or the fields at the bottom of the loader) |
| **Open PinNPad Studio** does nothing | Start Studio from the Start menu; check `PINPAD_DIR` at the top of `PinNPadLoader.vbs` points to the install folder |
| Symbol pins point into the box | Set `LOCATION_IS_HOT_END = True` at the top of `PinNPadLoader.vbs` |
| *The 3D model could not be added* | The message names the step that failed; open an issue with the text and your Altium version |
| Part already exists | Tick **Replace parts that are already in the libraries** to update it |
| *Altium did not accept their copper shapes* | Ring, arc or polygon pads need copper regions; your Altium version refused them. The pin pad is placed; draw the copper in the PcbLib and open an issue with your Altium version and `PinNPad_Loader.log` |

## Removing Claude Code or Codex

They are separate programs and stay installed when you uninstall PinNPad. In PowerShell:

```powershell
where.exe claude codex                                   # shows where they are
Remove-Item "$HOME\.local\bin\claude.exe", "$HOME\.local\share\claude" -Recurse -Force
Remove-Item "$env:LOCALAPPDATA\Programs\Codex" -Recurse -Force
npm.cmd uninstall -g @anthropic-ai/claude-code @openai/codex   # only if installed with npm
Remove-Item "$HOME\.claude", "$HOME\.claude.json", "$HOME\.codex" -Recurse -Force   # also signs out
```

If `where.exe` shows another folder (some PCs set a `HOME` variable elsewhere), delete the file there.

## Running from source

| Problem | Fix |
|---|---|
| `python` not found | Install Python 3.12 or 3.13 (64-bit) with *Add python.exe to PATH* |
| Studio stopped working after moving the folder | Delete `Studio\.venv` and start Studio again |
| *No module named 'numpy'* | `Studio\.venv\Scripts\python.exe -m pip install numpy` |

When reporting a problem, include the error text, the log file, your Windows, Altium/KiCad and
PinNPad versions and, if possible, a link to the datasheet.

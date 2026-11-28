<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-wordmark-dark.svg">
    <img src="docs/images/logo-wordmark-light.svg" alt="PinNPad Studio" width="420">
  </picture>
</p>

# PinNPad

**Turn a component datasheet into a ready-to-use PCB library part:** schematic symbol,
IPC-7351B footprint and 3D model, for **KiCad**, **Altium Designer** and **Allegro / OrCAD PCB**
(footprints).

Open the datasheet PDF, let an AI assistant you already use (Claude or ChatGPT) read the
pinout and package drawing, check the result in a live preview, and save it into your library.
In Altium, a loader window adds the part to your libraries and places it on the schematic,
similar to the SamacSys Library Loader.

![PinNPad Studio: footprint with antenna keep-out, symbol and 3D model of an ESP32-WROOM-32E module](docs/images/studio.png)

## See it in action

**Video tutorials** (about 2 minutes each): datasheet → Extract → check → into your EDA tool.

| [KiCad import](docs/tutorials/kicad.md#video) | [Altium import](docs/tutorials/altium.md#video) |
|---|---|
| [![KiCad video tutorial](docs/tutorials/images/kicad-video.png)](docs/videos/PinNPad_KiCad.mp4) | [![Altium video tutorial](docs/tutorials/images/altium-video.png)](docs/videos/PinNPad_Altium.mp4) |

*Datasheet → Extract → check → Save to library → ADD TO DESIGN in Altium.*

![Footprint view](docs/images/footprint.png)

| Symbol | 3D model |
|---|---|
| ![Symbol](docs/images/symbol.png) | ![3D](docs/images/3d.png) |
| **Pin headers and test pads** | **Library** |
| ![Headers and test pads](docs/images/headers-testpads.png) | ![Library](docs/images/library.png) |

## Features

- **Datasheet in, library part out.** Finds the pin table, package drawing, land pattern and
  block diagram pages automatically.
- **AI extraction with the account you already have**: Claude Code (Claude Pro or Max),
  Codex (ChatGPT plan), copy/paste into claude.ai or chatgpt.com, an API key, or fully offline
  text-table parsing. No AI is required, and no extra cost beyond your plan.
- **IPC-7351B footprints**: land pattern equations with RMS tolerances, density levels A/B/C,
  IPC names such as `SOIC127P600X175-8N` or `QFN50P300X300X100-17T168X168N`, silkscreen that
  stays clear of pads, pin-1 marker, fab outline and courtyard.
- **Packages**: chip R/C/L/ferrite/LED with a size picker (01005 to 2512), molded diodes,
  tantalum, polymer and electrolytic capacitors, SOIC/TSSOP/MSOP/SOT, QFP, QFN/DFN with exposed
  pad, BGA (including sparse ball maps), and datasheet land patterns (modules, LGA, power
  packages, through-hole connectors with plated holes, non-plated holes and slots).
- **No datasheet needed** for pin headers, terminal blocks and test pads / test points
  (SMD or through-hole, no paste, larger mask opening, test loops, fixture rows).
- **Symbols that look like the datasheet**: pins placed as in the pinout drawing or block
  diagram, grouped by function, large parts split into several parts (units).
- **Component parameters**: Manufacturer, MPN, Value, Description, Datasheet URL, Package, and a
  **Category** (Resistors, Capacitors, MOSFET N-Channel, MCU, ...) for filtering and BOMs.
- **3D models**: **Generic 3D** built from the package dimensions, or **Import 3D model** from the
  manufacturer (STEP, OBJ, IGES, Parasolid) with rotation and offset, shown in a live 3D preview.
- **Find datasheet**: type a part number, Studio finds the datasheet, downloads it and extracts the part
  (the PDF is deleted again after saving).
- **Own window**: Studio runs as a desktop program, no web browser needed.
- **Library browser**: search the parts you saved, reopen one to change it, send it to Altium again.
- **Altium Designer**: loader window inside Altium that adds footprint, 3D model and symbol
  to your libraries, places the part on the open schematic, and can replace (update) parts
  that are already in the libraries.
- **KiCad**: `.kicad_mod`, `.kicad_sym` (merged into your library) and linked STEP models. **Send to KiCad**
  adds the library to KiCad for you; **Export KiCad package** makes a Plugin and Content Manager .zip.
- **Cadence Allegro / OrCAD**: with Allegro installed, **Send to Allegro** makes the finished `.pad`, `.dra`
  and `.psm` files with your own Padstack Editor and PCB Editor (otherwise you get the scripts), plus the
  **OrCAD Capture symbol** as Library XML (in Capture: *File › Import › Library XML*) with the PCB Footprint already set. See [docs/allegro.md](docs/allegro.md).
- **Checks** on every change: missing values, min > max, inch/mm mix-ups, pad gaps,
  symbol pins without pads.
- **Windows installer**: one `PinNPad-Setup.exe`, no Python or Node.js. AI setup (Claude Code,
  Codex) built in, with each user's own account.
- **Long datasheets** (hundreds of pages): the package, pin and land-pattern pages are found and
  given to the AI as images, even when the drawing is on the last page.
- Works in a small window too: the side panels turn into drawers.
- Runs locally. Your datasheets only leave your computer if you choose an online AI option.

## Quick start (Windows)

1. **Install.** Download **`PinNPad-Setup-1.0.0.exe`** from [Releases](../../releases) and run it.
   No Python, no Node.js, no administrator rights. The installer asks for:
   - your **library folder**,
   - your **Altium libraries**, or PinNPad's empty default `PinNPad.SchLib` / `PinNPad.PcbLib`,
   - the **Altium Loader folder**,
   - optionally: install **Claude Code** and/or **Codex** and sign in with *your own* Claude or
     ChatGPT account (skip it if you like; you can do it later in Studio).
2. **Make a part.** Start **PinNPad Studio** from the Start menu. Open a datasheet PDF, press
   **Extract**, check the footprint, symbol and 3D model against the datasheet page shown next to
   it, then **Save to library**.
3. **Altium.** Open `PinNPad_Loader.PrjScr` from the Altium Loader folder once
   ([details](docs/altium.md)), run the loader, select the part, **ADD TO DESIGN**.
   **KiCad:** press **Send to KiCad** (adds the library to KiCad once; [details](docs/kicad.md)).

Windows may say *"Windows protected your PC"* because the installer is not code-signed:
**More info › Run anyway**. Running from source instead: [docs/installation.md](docs/installation.md#install-from-source-developers-macos--linux).

## Documentation

| Topic | |
|---|---|
| [**User Manual**](docs/user-manual.md) | Start here: from installation to a finished part, step by step |
| [Tutorials](docs/tutorials/README.md) | KiCad and Altium videos; KiCad, Altium and Allegro step by step |
| [Installation](docs/installation.md) | Installer, AI setup, update, uninstall, running from source |
| [Using PinNPad Studio](docs/studio.md) | The workflow, every panel, saving |
| [AI extraction](docs/extraction.md) | Claude Code, Codex CLI, copy/paste, offline; privacy and cost |
| [Footprints](docs/footprints.md) | IPC-7351B, naming, density, datasheet land patterns |
| [Symbols](docs/symbols.md) | Pin list format, layouts, multi-part symbols |
| [3D models](docs/3d-models.md) | Generic 3D and imported STEP files |
| [Altium Designer](docs/altium.md) | Loader setup and use |
| [KiCad](docs/kicad.md) | Send to KiCad, library tables, PCM package, 3D paths |
| [Allegro / OrCAD PCB](docs/allegro.md) | Padstacks, package symbol, 3D mapping (untested) |
| [Configuration and file formats](docs/file-formats.md) | `PinNPad_config.ini`, `.ppart`, spec JSON |
| [Architecture](docs/architecture.md) | How the pieces fit together |
| [Troubleshooting](docs/troubleshooting.md) | Common problems, log files |
| [Notices and licences](THIRD_PARTY_NOTICES.md) | Third-party software, OpenCASCADE, AI tools, trademarks |
| [Contributing](CONTRIBUTING.md) | Building the exe and installer, tests, pull requests |

## Repository layout

```
PinNPad/
├─ LICENSE, THIRD_PARTY_NOTICES.md
├─ PinNPad_config.ini          settings shared by Studio and the Altium Loader
├─ Studio/                    local web app (Python + Flask, plain JavaScript UI, no build step)
│   ├─ Start PinNPad Studio.bat   run from source
│   ├─ PinNPad_Studio.pyw, requirements.txt
│   └─ app/
│       ├─ server.py          PDF reading, AI tools, STEP preview, file writing, library
│       ├─ tools/             AI setup scripts (Claude Code, Codex)
│       └─ static/
│           ├─ index.html     page layout
│           ├─ css/studio.css
│           └─ js/            one file per area (see docs/architecture.md)
├─ Altium Loader/             VBScript loader window for Altium Designer
│   └─ PinNPad_Loader.PrjScr, PinNPadLoader.vbs, PinNPadLoader.dfm
├─ installer/                 Windows .exe and installer (PyInstaller + Inno Setup)
│   ├─ build_exe.bat, PinNPad.iss, PinNPad_Studio.spec, collect_licenses.py
│   ├─ default-libs/          PinNPad.SchLib / PinNPad.PcbLib installed for new users
│   └─ test/                  end-to-end test of the built exe
├─ docs/                      user and developer documentation, screenshots
└─ .github/                   issue templates, build-and-release workflow
```

## Always check before you order boards

PinNPad does the tedious part, but datasheets are inconsistent and AI extraction can be wrong.
**Compare every generated part with the datasheet** (pad positions, pin numbers, pin 1,
package height) before using it in a design. The app shows which pages the values came from.

## Status

**Early public release (beta)**, open source from the start. Version 1.0.0. Used on Windows 10/11 with Altium Designer 26 and KiCad. The Altium scripts use
the API calls that work in AD 26.1.1 and later; reports from other Altium versions are welcome.
The Allegro / OrCAD PCB output is new and has not been run in Allegro yet; reports are very welcome.
Codex extraction is newer and less tested than Claude Code. Every release is built and tested
automatically by GitHub Actions (PDF reading, page images, STEP preview, saving, export).

## Contributing

Bug reports, datasheets that fail, and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Author and credits

PinNPad is made by **Md. Abu Sakib Mozumder** (embedded systems designer, Hamburg).
Contact: [GitHub](https://github.com/abusakib) · [LinkedIn](https://www.linkedin.com/in/this-is-sakib/). For bugs and feature requests, please use
[GitHub Issues](https://github.com/abusakib/PinNPad/issues).

**Testing:** Mahedhi Hassan Fahim ([LinkedIn](https://www.linkedin.com/in/mahedhi-hassan-fahim-eee/)).

## License

PinNPad is open source under the **[MIT License](LICENSE)**: use it, change it and share it,
also commercially. **The parts you make with it are yours.**

The Windows build includes third-party open-source software (Python, Flask, pdfplumber, PDFium,
OpenCASCADE via cascadio, …) under their own licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
and `THIRD_PARTY_LICENSES.txt` in each release (also in Studio: *Settings › About & licences*).
Claude Code and Codex are not included; each user installs them and signs in with their own account.

Claude is a trademark of Anthropic; ChatGPT and Codex are trademarks of OpenAI; Altium Designer
is a trademark of Altium; KiCad is a trademark of the KiCad project; Allegro and OrCAD are
trademarks of Cadence Design Systems. PinNPad is independent and
not affiliated with any of them.

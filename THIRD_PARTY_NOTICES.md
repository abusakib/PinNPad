# Notices

PinNPad is open source under the [MIT License](LICENSE).
Copyright (c) 2026 Md. Abu Sakib Mozumder.

This file lists the third-party software PinNPad uses, what it does *not* include, and other
notices. It is not legal advice.

## Your parts are yours

Symbols, footprints, 3D models, `.ppart`/spec files and libraries that you make with PinNPad are
**your own work**. The MIT License covers PinNPad's source code, not the parts it produces. Use
them in open or closed designs, commercially or not. The default libraries
(`packaging/windows/default-libs/PinNPad.SchLib`, `PinNPad.PcbLib`) are empty starter libraries,
MIT licensed like the rest of the project.

## Software included in PinNPad Studio.exe

The Windows build (`PinNPad Studio.exe` and `PinNPad-Setup-<version>.exe`) contains the packages
below. The exact versions and the **full licence texts** are in `THIRD_PARTY_LICENSES.txt` next to
the installed exe, in each GitHub release, and in Studio under *Settings › About & licences*.
That file is generated during every build by `scripts/collect_licenses.py`.

| Component | Used for | Licence |
|---|---|---|
| Python | runtime | PSF-2.0 |
| Flask, Werkzeug, Jinja2, MarkupSafe, itsdangerous, click | local web server | BSD-3-Clause |
| blinker | Flask signals | MIT |
| pdfplumber, pdfminer.six | datasheet text and tables | MIT |
| pypdfium2 + PDFium | datasheet page images | BSD-3-Clause / Apache-2.0; PDFium's own dependencies (FreeType, ICU, libjpeg-turbo, OpenJPEG, Little CMS, zlib, Abseil, …) under their licences, all included in `THIRD_PARTY_LICENSES.txt` |
| Pillow | images | MIT-CMU |
| cryptography | encrypted PDFs (via pdfminer) | Apache-2.0 OR BSD-3-Clause |
| cffi, pycparser | cryptography | MIT-0, BSD-3-Clause |
| charset-normalizer | text decoding | MIT |
| numpy | STEP preview | BSD-3-Clause and others (see its licence file) |
| cascadio | STEP preview (STEP → mesh) | MIT |
| **Open CASCADE Technology** (inside cascadio) | STEP preview | **LGPL-2.1-only WITH OCCT-exception-1.0** (see below) |
| pywebview | Studio's own window | BSD-3-Clause |
| pythonnet, clr_loader, proxy_tools, bottle, typing_extensions | pywebview on Windows | MIT / MIT / MIT / MIT / PSF-2.0 |
| Microsoft WebView2 SDK files (inside pywebview) | Studio's window on Windows; the WebView2 runtime itself is part of Windows 10/11 and not included | Microsoft's licence for the WebView2 SDK (see `THIRD_PARTY_LICENSES.txt`) |
| PyInstaller bootloader | starts the exe | GPL-2.0 with the bootloader exception (allows distribution under any licence) |

Running from source (`scripts\start_studio.bat`) installs the same packages from PyPI
under their own licences; nothing is redistributed by PinNPad in that case.

### Open CASCADE Technology

PinNPad Studio uses **Open CASCADE Technology** (OCCT) through the `cascadio` package to display
imported STEP models. Open CASCADE Technology is a trademark of OPEN CASCADE SAS.
OCCT is licensed under the GNU Lesser General Public License version 2.1 with the Open CASCADE
Exception 1.0: <https://dev.opencascade.org/resources/licensing>.

- OCCT source: <https://github.com/Open-Cascade-SAS/OCCT>
- cascadio (which builds OCCT into its wheel): <https://github.com/mikedh/cascadio>
- PinNPad's complete source and build scripts are in this repository, so you can rebuild the exe
  with a modified OCCT or cascadio (`scripts/build_windows.bat`).
- **Source offer:** on request, the maintainer provides the exact OCCT and cascadio source used
  for a release, for at least three years after that release. Open an issue to ask.

The STEP preview is optional: Studio works without cascadio and then shows imported models as
a box.

## Not included: AI tools and their accounts

PinNPad does **not** contain or redistribute Claude Code, Codex CLI or any AI model.

- *Settings › AI connections* and the installer run setup scripts
  (`src/pinnpad/resources/ai_setup/install-claude.ps1`, `install-codex.ps1`) that download the tools from their
  official sources (claude.ai, chatgpt.com, github.com/openai/codex) onto the user's computer.
- Each user signs in with **their own** Claude or ChatGPT account on Anthropic's or OpenAI's page.
  PinNPad never sees passwords or tokens.
- Use of those tools and accounts is governed by Anthropic's and OpenAI's terms, and counts against
  the user's own plan. Datasheets are sent to the chosen AI provider only when the user chooses
  an online extraction mode.

## Installer

The installer is made with [Inno Setup](https://jrsoftware.org/isinfo.php). Inno Setup's own
licence governs the use of the compiler (check its terms if you build installers commercially);
the installers it produces may be distributed.

## Allegro padstack scripts

The Padstack Editor script commands written by `src/pinnpad/static/js/exporters/allegro.js` follow the
recorded-script approach of
[KiCad-to-Allegro-Footprint-Converter](https://github.com/Kononenko-K/kicad-to-allegro-footprint-converter)
by Kirill Kononenko, MIT License, Copyright (c) 2026 Kirill Kononenko. PinNPad's code is its own
JavaScript; the command sequence is used with thanks. No Cadence software is included.

## Standards, datasheets and trademarks

- Footprints are calculated with the land-pattern method of **IPC-7351B**. PinNPad implements the
  calculations and naming convention; it contains no text from the IPC standard and is not
  affiliated with or endorsed by IPC.
- Datasheets you open stay on your computer (except for online extraction, see above) and remain
  the property of their publishers. PinNPad does not ship any datasheet.
- Altium Designer is a trademark of Altium. KiCad is a trademark of the KiCad project.
  Claude and Claude Code are trademarks of Anthropic. ChatGPT and Codex are trademarks of OpenAI.
  SnapEDA and SamacSys are trademarks of their owners. PinNPad is an independent project and is
  not affiliated with, endorsed by or sponsored by any of them.

## No warranty

PinNPad is provided "as is", without warranty of any kind (see [LICENSE](LICENSE)). Generated
parts can be wrong. **Check every part against its datasheet before you order boards.**

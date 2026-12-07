# Contributing

Thanks for helping. The most useful contributions:

1. **Datasheets that fail.** Open an issue with the link, part number and package, and what is
   wrong. Real-world datasheets are how the page detection and prompts get better.
2. **Reports from other Altium / KiCad versions**, especially script errors with line numbers.
3. **Pull requests** for package families, fixes and documentation.

## Development setup

From the repository root on Windows:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe -m pinnpad
```

See [architecture](docs/architecture.md) and [repository instructions](AGENTS.md). Test loader changes in Altium through *File > Run Script*.

## Building the Windows installer

On Windows, double-click `scripts\build_windows.bat`. It needs Python 3.12 or 3.13 (64-bit) and, for the installer
step, [Inno Setup 6](https://jrsoftware.org/isdl.php) (free). Results:

- `packaging\windows\dist\PinNPad Studio\PinNPad Studio.exe` (the app, folder build)
- `packaging\windows\Output\PinNPad-Setup-1.0.0.exe` (the installer)

The first build takes longest (Python packages, full PyInstaller analysis). Later builds skip `pip` when
`pyproject.toml` is unchanged and let PyInstaller reuse its analysis. Options (from a command prompt in
`installer`, combinable):

| Command | What it does |
|---|---|
| `build_windows.bat` | fast build (default): quick installer compression, setup file a bit bigger |
| `build_windows.bat release` | release build: smallest setup file, slower compression |
| `build_windows.bat noinstaller` | only `dist\PinNPad Studio\`, no installer: run the exe from there |
| `build_windows.bat clean` | rebuild everything from scratch, including the Python packages |

For trying changes, `build_windows.bat noinstaller` is quickest; use `build_windows.bat release` for the setup you publish.

Put `PinNPad.SchLib` and `PinNPad.PcbLib` into `packaging\windows\default-libs\` first to bundle the
default Altium libraries. GitHub Actions (`.github/workflows/release.yml`) builds the same
installer for every push; pushing a tag such as `v1.0.0` publishes it as a GitHub Release.

When you change a `server.py` route or a file the page loads, bump `BUILD` in `src/pinnpad/__init__.py` and
`STUDIO_BUILD` in `src/pinnpad/static/js/main.js` together.

## Guidelines

- Footprints must follow IPC-7351B. Cite the table or equation in the pull request when you
  change land pattern rules.
- Keep the app working offline; online AI must stay optional.
- Do not commit datasheets, generated libraries or `.venv`.
- Describe how you tested (package, datasheet, Altium/KiCad version).

## Tests

- From the repository root, run `python -m unittest discover -s tests/unit` for CAD and symbol helpers, `python -m unittest discover -s tests/integration` for HTTP behavior, and `node --test tests/geometry/footprints.test.cjs` for JavaScript geometry.

- `tests/e2e/smoke_test.py` checks a running Studio end to end: PDF text and page images,
  STEP preview, save to library, .zip export, library list. Run it against the dev server:
  `python tests/e2e/smoke_test.py` (Studio on port 8765).
- `tests/e2e/test_exe.ps1` starts the built exe on a spare port with a throwaway user folder
  and runs the smoke test. `build_windows.bat` runs it before building the installer; GitHub Actions
  runs it on every push, plus the Codex setup script in Windows PowerShell 5.1.

## Licensing of contributions

PinNPad is MIT licensed. By opening a pull request you agree that your contribution is licensed
under the MIT License as part of the project, and that you have the right to submit it.

- New source files start with `SPDX-License-Identifier: MIT` in a comment.
- Do not add code copied from projects with a different licence, text from the IPC standard, or
  datasheets/drawings you may not share. Link to datasheets instead of adding them.
- A new Python package bundled into the exe must have a licence compatible with distributing the
  exe (MIT, BSD, Apache-2.0, PSF, LGPL used as a separate library, …). Add it to
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); its full licence text is collected
  automatically by `scripts/collect_licenses.py`.


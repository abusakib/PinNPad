# PinNPad repository instructions

## Code ownership

- Keep application code under `src/pinnpad/`. Flask routes handle HTTP. Services handle application operations. Integrations own calls to external tools and APIs.
- Keep the browser UI in `src/pinnpad/static/`. Pass explicit inputs to geometry calculations. Preserve the script load order in `index.html` when moving classic scripts.
- Keep the Altium script project in `integrations/altium/`, Windows build definitions in `packaging/windows/`, developer entry points in `scripts/`, and test fixtures in `tests/fixtures/`.
- Keep shared runtime assets in `src/pinnpad/resources/`. Verify the Python wheel and Windows packaging when moving a resource they both use.

## Changes and compatibility

- Preserve offline workflows and keep external AI optional. Never commit credentials, private settings, user datasheets, generated libraries, or build outputs.
- Preserve library formats, units, pin numbering, and configuration discovery unless a change explicitly requires migration. Cite the applicable IPC equation or table when changing land calculations.
- Keep files in UTF-8 and follow `.gitattributes` for Windows and Altium line endings. Use `SPDX-License-Identifier: MIT` in new source files.
- Keep `BUILD` in `src/pinnpad/__init__.py` and `STUDIO_BUILD` in `src/pinnpad/static/js/main.js` in sync when changing routes or frontend assets.

## Verification

- Install for development with `python -m pip install -e .` and launch with `python -m pinnpad`. On Windows, `scripts/start_studio.bat` handles local setup.
- Run `python -m unittest discover -s tests/unit` for isolated Python tests, `python -m unittest discover -s tests/integration` for HTTP behavior, and `node --test tests/geometry/footprints.test.cjs` for geometry.
- For packaging changes, build with `scripts/build_windows.bat noinstaller` and run the executable smoke test. Use isolated settings and library directories for tests. Record which EDA tools were used for any manual import checks.
- Update this file in the same change whenever repository boundaries, setup or build commands, verification steps, or compatibility rules change. Update the matching contributor or user documentation as needed.

@echo off
rem SPDX-License-Identifier: MIT
cd /d "%~dp0"
if not exist .venv (
  echo First start: setting up PinNPad Studio...
  py -3 -m venv .venv || python -m venv .venv
  .venv\Scripts\python -m pip install -q -r requirements.txt
)
rem Optional: real 3D preview of imported STEP files (OpenCASCADE). Installed once, skipped if it fails.
.venv\Scripts\python -c "import cascadio, numpy" 2>nul || (
  echo Installing the STEP 3D viewer ^(one time^)...
  .venv\Scripts\python -m pip install -q --retries 1 --timeout 20 cascadio numpy || echo STEP viewer not installed: imported STEP files are shown as an outline.
)
.venv\Scripts\python -m app
rem keep the window open only if Studio stopped with an error
if not "%errorlevel%"=="0" pause

@echo off
rem SPDX-License-Identifier: MIT
setlocal
cd /d "%~dp0.."
if not exist ".venv\Scripts\python.exe" (
  py -3 -m venv .venv || python -m venv .venv || goto :fail
)
".venv\Scripts\python.exe" -c "import pinnpad, flask, pdfplumber, pypdfium2, webview" 2>nul || (
  ".venv\Scripts\python.exe" -m pip install -e . || goto :fail
)
".venv\Scripts\python.exe" -c "import cascadio, numpy" 2>nul || (
  ".venv\Scripts\python.exe" -m pip install --retries 1 --timeout 20 -e ".[step]" || echo STEP viewer unavailable: imported STEP files are shown as an outline.
)
".venv\Scripts\python.exe" -m pinnpad %* || goto :fail
exit /b 0

:fail
echo PinNPad Studio could not start.
pause
exit /b 1

@echo off
rem SPDX-License-Identifier: MIT
rem Build "PinNPad Studio.exe" and the installer "PinNPad-Setup-1.0.0.exe" on Windows.
rem Needs: Python 3.10+ (64-bit). For the installer also Inno Setup 6 (free): https://jrsoftware.org/isdl.php
rem Optional: put PinNPad.SchLib and PinNPad.PcbLib into packaging\windows\default-libs\ before building.
rem
rem   build_windows.bat              fast build (default): only what changed is rebuilt, quick installer compression
rem   build_windows.bat release      release build: installer with the smallest file (slower)
rem   build_windows.bat noinstaller  only the exe folder (dist\PinNPad Studio\), no installer
rem   build_windows.bat clean        rebuild everything from scratch (also the Python packages)
rem   Options can be combined:   build_windows.bat release clean
setlocal
cd /d "%~dp0..\packaging\windows"
set FAST=1& set CLEAN=& set NOSETUP=
for %%A in (%*) do (
  if /i "%%~A"=="fast" set FAST=1
  if /i "%%~A"=="release" set FAST=
  if /i "%%~A"=="clean" set CLEAN=1
  if /i "%%~A"=="noinstaller" set NOSETUP=1
)

rem Python 3.12 or 3.13 is safest for PyInstaller and the PDF packages; use the newest of them that is installed
set PY=
for %%V in (3.13 3.12 3.11) do if not defined PY py -%%V --version >nul 2>&1 && set "PY=py -%%V"
if not defined PY set "PY=py -3"
%PY% --version >nul 2>&1 || set "PY=python"
echo Using:
%PY% --version

echo === 1/3 Build environment (packaging\windows\.build-venv) ===
if defined CLEAN if exist ".build-venv" rmdir /s /q ".build-venv"
if not exist ".build-venv\Scripts\python.exe" %PY% -m venv .build-venv || goto :fail
rem a build environment from an earlier, different Python: delete .build-venv to rebuild it
set VPY=.build-venv\Scripts\python.exe
rem packages: installed once, then again only when pyproject.toml changes (saves the slow pip run)
set "REQSTAMP=.build-venv\pinnpad_requirements.txt"
fc /b "..\..\pyproject.toml" "%REQSTAMP%" >nul 2>&1
if errorlevel 1 (
  %VPY% -m pip install --upgrade pip >nul
  %VPY% -m pip install "..\..[build]" || goto :fail
  rem STEP preview inside the exe (optional; the build still works without it)
  %VPY% -m pip install cascadio numpy
  copy /y "..\..\pyproject.toml" "%REQSTAMP%" >nul
) else (
  echo Python packages are up to date ^(skipped pip^)
)
set STEPFLAG=
%VPY% -c "import cascadio, numpy" >nul 2>&1 && set STEPFLAG=-RequireStep
if not defined STEPFLAG echo (STEP 3D preview not included: cascadio could not be installed for this Python)

echo === 2/3 PinNPad Studio.exe (PyInstaller) ===
rem without "clean", PyInstaller reuses its analysis of the Python packages (build\): much faster
set PICLEAN=
if defined CLEAN set PICLEAN=--clean
%VPY% -m PyInstaller --noconfirm %PICLEAN% PinNPad_Studio.spec || goto :fail
echo Built: %CD%\dist\PinNPad Studio\PinNPad Studio.exe
%VPY% ..\..\scripts\collect_licenses.py "dist\PinNPad Studio\THIRD_PARTY_LICENSES.txt" || goto :fail
copy /y ..\..\THIRD_PARTY_NOTICES.md "dist\PinNPad Studio\" >nul

echo === Test: the exe reads a PDF, makes page images, shows a STEP model, saves and exports ===
powershell -NoProfile -ExecutionPolicy Bypass -File ..\..\tests\e2e\test_exe.ps1 -Exe "dist\PinNPad Studio\PinNPad Studio.exe" -Python "%VPY%" %STEPFLAG%
if errorlevel 1 (
  echo.
  echo The exe failed the test above, so no installer was built. Send the FAIL lines to get it fixed.
  goto :fail
)

if defined NOSETUP (
  echo Installer skipped ^(noinstaller^). Run: dist\PinNPad Studio\PinNPad Studio.exe
  goto :done
)
echo === 3/3 Installer (Inno Setup) ===
rem find ISCC.exe: any "Inno Setup ..." version, per-machine or per-user install, or on PATH
set ISCC=
for /f "delims=" %%I in ('where ISCC.exe 2^>nul') do if not defined ISCC set "ISCC=%%I"
for %%D in ("%ProgramFiles(x86)%" "%ProgramFiles%" "%LocalAppData%\Programs") do (
  for /d %%S in ("%%~D\Inno Setup*") do if not defined ISCC if exist "%%~S\ISCC.exe" set "ISCC=%%~S\ISCC.exe"
)
if defined ISCC echo Using %ISCC%
if not defined ISCC (
  echo Inno Setup 6 not found. Install it from https://jrsoftware.org/isdl.php to build the installer.
  echo The exe folder is ready anyway: dist\PinNPad Studio\
  goto :done
)
if not exist "default-libs\PinNPad.SchLib" echo Note: default-libs\PinNPad.SchLib not found - the installer will not include default libraries.
set ISSOPT=
if defined FAST set ISSOPT=/DCompress=lzma2/fast /DSolid=no
"%ISCC%" %ISSOPT% PinNPad.iss || goto :fail
echo Built: %CD%\Output\PinNPad-Setup-1.0.0.exe

:done
echo.
echo Done.
pause
exit /b 0

:fail
echo.
echo Build failed. See the messages above.
pause
exit /b 1

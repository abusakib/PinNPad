; SPDX-License-Identifier: MIT
; PinNPad Windows installer (Inno Setup 6, free: https://jrsoftware.org/isinfo.php)
; Build:  first run PyInstaller (see scripts\build_windows.bat), then:  ISCC.exe PinNPad.iss
; Output:  packaging\windows\Output\PinNPad-Setup-<version>.exe
;
; The installer asks for:
;   1. the library folder (parts, KiCad libraries, Altium queue)
;   2. the Altium libraries: PinNPad's default PinNPad.SchLib / PinNPad.PcbLib (copied into the library
;      folder), or the user's own existing libraries
;   3. the folder for the Altium Loader
;   4. optional: install Claude Code and/or Codex CLI and sign in (can be skipped)

#define AppName "PinNPad"
#define AppVersion "1.0.0"
#define AppExe "PinNPad Studio.exe"

[Setup]
AppId={{6B7B3E2C-5F1A-4C7E-9E1D-2A9C3B8F4D10}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=PinNPad (open source)
AppPublisherURL=https://github.com/abusakib/PinNPad
AppSupportURL=https://github.com/abusakib/PinNPad/issues
AppUpdatesURL=https://github.com/abusakib/PinNPad/releases
DefaultDirName={autopf}\PinNPad
DefaultGroupName=PinNPad
; per-user install: no administrator rights, and Studio can write PinNPad_config.ini next to the exe
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputBaseFilename=PinNPad-Setup-{#AppVersion}
SetupIconFile=..\..\src\pinnpad\resources\PinNPad.ico
UninstallDisplayIcon={app}\{#AppExe}
LicenseFile=..\..\LICENSE
WizardStyle=modern
; scripts\build_windows.bat fast: quick compression for test builds (bigger setup file); release builds: smallest file
#ifndef Compress
  #define Compress "lzma2/max"
#endif
#ifndef Solid
  #define Solid "yes"
#endif
Compression={#Compress}
SolidCompression={#Solid}
DisableProgramGroupPage=yes
CloseApplications=yes
; tells Windows to refresh its icons at the end, so shortcuts show the new PinNPad icon after an update
ChangesAssociations=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut for PinNPad Studio"; GroupDescription: "Shortcuts:"

[InstallDelete]
; files of earlier builds that were renamed (PinPad / pinpad -> PinNPad): remove them so nothing is doubled
Type: files; Name: "{app}\PinPad Studio.exe"
Type: files; Name: "{code:GetLoaderDir}\PinPadLoader.vbs"
Type: files; Name: "{code:GetLoaderDir}\PinPadLoader.dfm"
Type: files; Name: "{code:GetLoaderDir}\PinPad_Loader.PrjScr"
Type: files; Name: "{code:GetLoaderDir}\pinpad_loader.PrjScr"

[Files]
; Studio (PyInstaller folder build)
Source: "dist\PinNPad Studio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; Altium Loader, into the folder chosen in the wizard
Source: "..\..\integrations\altium\*"; DestDir: "{code:GetLoaderDir}"; Flags: ignoreversion
; PinNPad default Altium libraries: never overwrite a library the user already has
Source: "default-libs\PinNPad.SchLib"; DestDir: "{code:GetLibDir}"; Flags: onlyifdoesntexist uninsneveruninstall skipifsourcedoesntexist; Check: UseDefaultLibs
Source: "default-libs\PinNPad.PcbLib"; DestDir: "{code:GetLibDir}"; Flags: onlyifdoesntexist uninsneveruninstall skipifsourcedoesntexist; Check: UseDefaultLibs
Source: "..\..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\LICENSE"; DestDir: "{app}"; DestName: "LICENSE.txt"; Flags: ignoreversion
Source: "..\..\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\docs\*"; DestDir: "{app}\docs"; Flags: ignoreversion recursesubdirs createallsubdirs

[Dirs]
Name: "{code:GetLibDir}"; Flags: uninsneveruninstall

[Icons]
; AppUserModelID: the same id Studio gives its window, so the taskbar shows this shortcut's icon and pins work
Name: "{autoprograms}\PinNPad Studio"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\{#AppExe}"; AppUserModelID: "PinNPad.Studio"
Name: "{autoprograms}\PinNPad Altium Loader folder"; Filename: "{code:GetLoaderDir}"
Name: "{autoprograms}\PinNPad library folder"; Filename: "{code:GetLibDir}"
Name: "{autodesktop}\PinNPad Studio"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon; AppUserModelID: "PinNPad.Studio"

[Run]
; Optional AI tools: PinNPad's setup scripts (bundled in the exe folder). They work in Windows PowerShell 5.1,
; so no Node.js, npm or PowerShell 7 is needed. Each window installs the tool, then opens the sign-in in the browser.
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -NoExit -File ""{app}\_internal\pinnpad\resources\ai_setup\install-claude.ps1"""; WorkingDir: {%USERPROFILE}; Flags: nowait runasoriginaluser; Check: WantClaude; StatusMsg: "Opening the Claude Code setup..."
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -NoExit -File ""{app}\_internal\pinnpad\resources\ai_setup\install-codex.ps1"""; WorkingDir: {%USERPROFILE}; Flags: nowait runasoriginaluser; Check: WantCodex; StatusMsg: "Opening the Codex setup..."
; clear Windows' icon cache, so an updated icon shows at once (no restart, no re-pinning)
Filename: "{sys}\ie4uinit.exe"; Parameters: "-show"; Flags: runhidden skipifdoesntexist; StatusMsg: "Updating icons..."
Filename: "{app}\{#AppExe}"; Description: "Start PinNPad Studio"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/f /im ""{#AppExe}"""; Flags: runhidden; RunOnceId: "StopStudio"

[UninstallDelete]
Type: files; Name: "{app}\PinNPad_config.ini"
Type: files; Name: "{app}\pinpad_config.ini"

[Code]
var
  LibPage: TInputDirWizardPage;
  AltiumPage: TInputOptionWizardPage;
  OwnLibPage: TInputFileWizardPage;
  LoaderPage: TInputDirWizardPage;
  AIPage: TInputOptionWizardPage;

function GetLibDir(Param: String): String;
begin
  Result := LibPage.Values[0];
end;

function GetLoaderDir(Param: String): String;
begin
  Result := LoaderPage.Values[0];
end;

function UseDefaultLibs: Boolean;
begin
  Result := AltiumPage.Values[0];
end;

function WantClaude: Boolean;
begin
  Result := AIPage.Values[0];
end;

function WantCodex: Boolean;
begin
  Result := AIPage.Values[1];
end;

procedure InitializeWizard;
begin
  LibPage := CreateInputDirPage(wpSelectDir,
    'Library folder', 'Where should PinNPad save your parts?',
    'Footprints, symbols, 3D models, the KiCad libraries and the parts waiting for Altium are stored here. ' +
    'Choose a folder you back up, for example on your PCB drive.',
    False, '');
  LibPage.Add('Library folder:');
  LibPage.Values[0] := GetPreviousData('LibDir', ExpandConstant('{userdocs}\PinNPad Library'));

  AltiumPage := CreateInputOptionPage(LibPage.ID,
    'Altium libraries', 'Which Altium libraries should the loader add parts to?',
    'You can change this later in PinNPad_config.ini.',
    True, False);
  AltiumPage.Add('PinNPad default libraries (PinNPad.SchLib and PinNPad.PcbLib, copied into the library folder)');
  AltiumPage.Add('My own existing .SchLib and .PcbLib');
  if GetPreviousData('AltiumLibs', 'default') = 'own' then
    AltiumPage.Values[1] := True
  else
    AltiumPage.Values[0] := True;

  OwnLibPage := CreateInputFilePage(AltiumPage.ID,
    'Your Altium libraries', 'Choose the schematic and PCB library',
    'New parts are added to these libraries. Existing parts in them are not changed.');
  OwnLibPage.Add('Schematic library (.SchLib):', 'Altium schematic library|*.SchLib|All files|*.*', '.SchLib');
  OwnLibPage.Add('PCB library (.PcbLib):', 'Altium PCB library|*.PcbLib|All files|*.*', '.PcbLib');
  OwnLibPage.Values[0] := GetPreviousData('SchLib', '');
  OwnLibPage.Values[1] := GetPreviousData('PcbLib', '');

  LoaderPage := CreateInputDirPage(OwnLibPage.ID,
    'Altium Loader', 'Where should the PinNPad Loader for Altium go?',
    'In Altium Designer, open PinNPad_Loader.PrjScr from this folder once (File > Open), then run PinNPadLoader.vbs. ' +
    'You can put it next to your other Altium scripts.',
    False, '');
  LoaderPage.Add('Altium Loader folder:');
  LoaderPage.Values[0] := GetPreviousData('LoaderDir', ExpandConstant('{userdocs}\PinNPad Altium Loader'));

  AIPage := CreateInputOptionPage(LoaderPage.ID,
    'AI assistant (optional)', 'Read datasheets with the AI you already use',
    'PinNPad can use Claude Code (Claude Pro or Max) or Codex CLI (ChatGPT plan) to read datasheets. ' +
    'Each choice opens a window with the official installer, then you sign in on Anthropic''s or OpenAI''s own page: ' +
    'PinNPad never sees your password. You can skip this and set it up later in Studio (Settings > AI connections). ' +
    'Without an AI you can still copy the prompt into claude.ai or chatgpt.com, use offline mode, or make parts without a datasheet.',
    False, False);
  AIPage.Add('Install Claude Code and sign in (Claude Pro or Max)');
  AIPage.Add('Install Codex CLI and sign in (ChatGPT plan)');
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = OwnLibPage.ID) and AltiumPage.Values[0];
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (CurPageID = OwnLibPage.ID) and AltiumPage.Values[1] then
  begin
    if (OwnLibPage.Values[0] = '') or (OwnLibPage.Values[1] = '') then
    begin
      MsgBox('Choose both libraries, or go back and pick the PinNPad default libraries.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

procedure RegisterPreviousData(PreviousDataKey: Integer);
begin
  SetPreviousData(PreviousDataKey, 'LibDir', LibPage.Values[0]);
  if AltiumPage.Values[1] then
    SetPreviousData(PreviousDataKey, 'AltiumLibs', 'own')
  else
    SetPreviousData(PreviousDataKey, 'AltiumLibs', 'default');
  SetPreviousData(PreviousDataKey, 'SchLib', OwnLibPage.Values[0]);
  SetPreviousData(PreviousDataKey, 'PcbLib', OwnLibPage.Values[1]);
  SetPreviousData(PreviousDataKey, 'LoaderDir', LoaderPage.Values[0]);
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo, MemoComponentsInfo,
  MemoGroupInfo, MemoTasksInfo: String): String;
var
  Libs, AI: String;
begin
  if AltiumPage.Values[0] then
    Libs := 'PinNPad.SchLib / PinNPad.PcbLib in the library folder'
  else
    Libs := OwnLibPage.Values[0] + NewLine + Space + OwnLibPage.Values[1];
  AI := '';
  if WantClaude then AI := AI + 'Claude Code  ';
  if WantCodex then AI := AI + 'Codex CLI';
  if AI = '' then AI := 'none (set up later in Studio)';
  Result := MemoDirInfo + NewLine + NewLine +
    'Library folder:' + NewLine + Space + LibPage.Values[0] + NewLine + NewLine +
    'Altium libraries:' + NewLine + Space + Libs + NewLine + NewLine +
    'Altium Loader folder:' + NewLine + Space + LoaderPage.Values[0] + NewLine + NewLine +
    'AI assistant:' + NewLine + Space + AI;
  if MemoTasksInfo <> '' then
    Result := Result + NewLine + NewLine + MemoTasksInfo;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
begin
  { an update: stop a running Studio so its files can be replaced }
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/f /im "{#AppExe}"', '', SW_HIDE, ewWaitUntilTerminated, Code);
  { the program's earlier file name }
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/f /im "PinPad Studio.exe"', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Result := '';
end;

procedure WriteConfig;
var
  Ini, Name, Place, SchLib, PcbLib, S: String;
begin
  Ini := ExpandConstant('{app}\PinNPad_config.ini');
  { earlier builds called the file pinpad_config.ini / PinPad_config.ini: take it over }
  if (not FileExists(Ini)) and FileExists(ExpandConstant('{app}\pinpad_config.ini')) then
    RenameFile(ExpandConstant('{app}\pinpad_config.ini'), Ini);
  { keep the user's own choices from an earlier install }
  Name := GetIniString('library', 'name', 'PinNPad', Ini);
  Place := GetIniString('library', 'place_on_schematic', 'true', Ini);
  if AltiumPage.Values[0] then
  begin
    SchLib := AddBackslash(LibPage.Values[0]) + 'PinNPad.SchLib';
    PcbLib := AddBackslash(LibPage.Values[0]) + 'PinNPad.PcbLib';
    { default libraries not bundled in this build: the loader creates <folder>\<name>.SchLib / .PcbLib }
    if not FileExists(SchLib) then SchLib := '';
    if not FileExists(PcbLib) then PcbLib := '';
  end
  else
  begin
    SchLib := OwnLibPage.Values[0];
    PcbLib := OwnLibPage.Values[1];
  end;
  S := '; PinNPad configuration - shared by PinNPad Studio and the PinNPad Loader for Altium.' + #13#10 +
       '; Edit with any text editor, then restart PinNPad Studio / reopen the loader.' + #13#10 + #13#10 +
       '[library]' + #13#10 +
       '; Library folder: footprints, symbols, 3D models and the Altium queue are stored here' + #13#10 +
       'folder = ' + LibPage.Values[0] + #13#10 +
       '; Library name: <folder>\<name>.pretty / .kicad_sym / .SchLib / .PcbLib' + #13#10 +
       'name = ' + Name + #13#10 +
       '; Optional: existing Altium libraries to add parts to (empty = <folder>\<name>.SchLib/.PcbLib)' + #13#10 +
       'altium_schlib = ' + SchLib + #13#10 +
       'altium_pcblib = ' + PcbLib + #13#10 +
       '; Place the part on the open schematic after adding it (true/false)' + #13#10 +
       'place_on_schematic = ' + Place + #13#10 + #13#10 +
       '[altium]' + #13#10 +
       '; Folder with the PinNPad Loader for Altium (PinNPad_Loader.PrjScr). Empty = "Altium Loader" next to this file' + #13#10 +
       'altium_loader = ' + LoaderPage.Values[0] + #13#10;
  SaveStringToFile(Ini, S, False);
end;

procedure PointLoaderAtApp;
var
  Vbs: String;
  Lines: TArrayOfString;
  I: Integer;
begin
  { the loader finds PinNPad_config.ini and PinNPad Studio.exe through PINPAD_DIR }
  Vbs := AddBackslash(LoaderPage.Values[0]) + 'PinNPadLoader.vbs';
  if LoadStringsFromFile(Vbs, Lines) then
  begin
    for I := 0 to GetArrayLength(Lines) - 1 do
      if Pos('Const PINPAD_DIR = ', Lines[I]) = 1 then
        Lines[I] := 'Const PINPAD_DIR = "' + ExpandConstant('{app}') + '"';
    SaveStringsToFile(Vbs, Lines, False);
  end;
end;

procedure MarkAISetupDone;
var
  Cfg: String;
begin
  { the AI question was answered here (or skipped): Studio does not ask again on its first start }
  Cfg := ExpandConstant('{%USERPROFILE}\.pinpad_studio.json');
  if not FileExists(Cfg) then
    SaveStringToFile(Cfg, '{"setup_done": true}', False);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    ForceDirectories(LibPage.Values[0]);
    WriteConfig;
    PointLoaderAtApp;
    MarkAISetupDone;
  end;
end;

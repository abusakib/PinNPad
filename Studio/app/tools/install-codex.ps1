# SPDX-License-Identifier: MIT
# PinNPad: install Codex CLI and sign in with ChatGPT.
# Works in the Windows PowerShell 5.1 that every Windows 10/11 PC has: no Node.js, npm or PowerShell 7 needed.
#   1. PowerShell 7 present  -> OpenAI's official installer (chatgpt.com/codex/install.ps1)
#   2. otherwise             -> the official Codex release for Windows from github.com/openai/codex
# Then "codex login" opens the ChatGPT sign-in page. PinNPad never sees the password.
# -NoLogin and -ForceGitHub are for the automatic test in GitHub Actions.
param([switch]$LoginOnly, [switch]$NoLogin, [switch]$ForceGitHub)

$Host.UI.RawUI.WindowTitle = 'PinNPad - Codex'
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'          # downloads are much faster in PowerShell 5.1 without the progress bar
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Dir = Join-Path $env:LOCALAPPDATA 'Programs\Codex'

function Say([string]$Text, [string]$Color = 'Cyan') { Write-Host $Text -ForegroundColor $Color }

function Update-SessionPath {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' +
                [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + $Dir
}

function Find-Codex {
    Update-SessionPath
    $c = Get-Command codex -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { return $c.Source }
    $p = Join-Path $Dir 'codex.exe'
    if (Test-Path $p) { return $p }
    return $null
}

function Install-FromGitHub {
    $arch = 'x86_64'
    if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { $arch = 'aarch64' }
    $base = 'https://github.com/openai/codex/releases/latest/download'
    New-Item -ItemType Directory -Force -Path $Dir | Out-Null
    $tmp = Join-Path $env:TEMP ('pinpad-codex-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $tmp | Out-Null
    try {
        $tar = Get-Command tar.exe -ErrorAction SilentlyContinue
        if ($tar) {
            # full Windows package (codex.exe and its Windows helpers); tar.exe is built into Windows 10 1803+ and 11
            $pkg = Join-Path $tmp 'codex.tar.gz'
            Say "Downloading Codex ($arch) from github.com/openai/codex ..."
            Invoke-WebRequest -UseBasicParsing -Uri "$base/codex-package-$arch-pc-windows-msvc.tar.gz" -OutFile $pkg
            & $tar.Source -xzf $pkg -C $tmp
            if ($LASTEXITCODE -ne 0) { throw 'Could not unpack the Codex package.' }
        } else {
            $zip = Join-Path $tmp 'codex.zip'
            Say "Downloading Codex ($arch) from github.com/openai/codex ..."
            Invoke-WebRequest -UseBasicParsing -Uri "$base/codex-$arch-pc-windows-msvc.exe.zip" -OutFile $zip
            Expand-Archive -Path $zip -DestinationPath $tmp -Force
        }
        $exes = Get-ChildItem -Path $tmp -Recurse -Filter '*.exe'
        $main = $exes | Where-Object { $_.Name -match '^codex(-(x86_64|aarch64)-pc-windows-msvc)?\.exe$' } | Select-Object -First 1
        if (-not $main) { throw 'codex.exe was not found in the download.' }
        # keep the helpers next to codex.exe, under their plain names (codex-command-runner.exe ...)
        foreach ($e in $exes) {
            $name = $e.Name -replace "-$arch-pc-windows-msvc", ''
            Copy-Item -Path $e.FullName -Destination (Join-Path $Dir $name) -Force
        }
        Get-ChildItem -Path $main.DirectoryName -File | Where-Object { $_.Extension -ne '.exe' } |
            ForEach-Object { Copy-Item -Path $_.FullName -Destination (Join-Path $Dir $_.Name) -Force }
    } finally {
        Remove-Item -Recurse -Force -Path $tmp -ErrorAction SilentlyContinue
    }
    # put the Codex folder on the user's PATH (no administrator rights needed)
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not $userPath) { $userPath = '' }
    if (($userPath -split ';') -notcontains $Dir) {
        [Environment]::SetEnvironmentVariable('Path', ($userPath.TrimEnd(';') + ';' + $Dir).TrimStart(';'), 'User')
    }
}

try {
    $codex = $null
    if (-not $ForceGitHub) { $codex = Find-Codex }
    if (-not $LoginOnly -and -not $codex) {
        Say 'Installing Codex CLI ...'
        if (-not $ForceGitHub -and (Get-Command pwsh -ErrorAction SilentlyContinue)) {
            Say 'Using the official installer from chatgpt.com (PowerShell 7).'
            pwsh -NoProfile -ExecutionPolicy Bypass -Command 'irm https://chatgpt.com/codex/install.ps1 | iex'
            $codex = Find-Codex
        }
        if (-not $codex) {
            Install-FromGitHub
            $codex = Find-Codex
        }
    }
    if (-not $codex) { throw 'Codex is not installed.' }
    Say "Codex: $codex" 'Green'
    & $codex --version
} catch {
    Say ('Codex could not be installed: ' + $_.Exception.Message) 'Red'
    Say 'Check the internet connection (or a company proxy) and try again with Install in PinNPad Studio.' 'Yellow'
    Say 'You can use PinNPad without it: choose "Copy prompt" and paste it into chatgpt.com or claude.ai.' 'Yellow'
    if ($NoLogin) { exit 1 }
    return
}
if ($NoLogin) { exit 0 }

Write-Host ''
Say 'Now sign in with your ChatGPT account in the browser.' 'Yellow'
& $codex login
Write-Host ''
Say 'Done. Close this window. PinNPad Studio finds Codex within a few seconds.' 'Green'

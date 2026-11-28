# SPDX-License-Identifier: MIT
# PinNPad: install Claude Code and sign in with a Claude account (Pro or Max plan).
# Uses Anthropic's official native installer (claude.ai/install.ps1). It works in the Windows PowerShell 5.1
# that every Windows 10/11 PC has: no Node.js or npm needed. PinNPad never sees the password.
param([switch]$LoginOnly)

$Host.UI.RawUI.WindowTitle = 'PinNPad - Claude Code'
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

function Say([string]$Text, [string]$Color = 'Cyan') { Write-Host $Text -ForegroundColor $Color }

function Find-Claude {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' +
                [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + (Join-Path $HOME '.local\bin')
    if ($env:HOME) { $env:Path += ';' + (Join-Path $env:HOME '.local\bin') }   # some PCs set HOME elsewhere
    $c = Get-Command claude -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { return $c.Source }
    foreach ($h in @($HOME, $env:HOME)) {
        if ($h) { $p = Join-Path $h '.local\bin\claude.exe'; if (Test-Path $p) { return $p } }
    }
    return $null
}

try {
    $claude = Find-Claude
    if (-not $LoginOnly -and -not $claude) {
        Say 'Installing Claude Code with the official installer from claude.ai ...'
        Invoke-RestMethod -UseBasicParsing https://claude.ai/install.ps1 | Invoke-Expression
        $claude = Find-Claude
    }
    if (-not $claude) { throw 'Claude Code is not installed.' }
    Say "Claude Code: $claude" 'Green'
} catch {
    Say ('Claude Code could not be installed: ' + $_.Exception.Message) 'Red'
    Say 'Check the internet connection (or a company proxy) and try again with Install in PinNPad Studio.' 'Yellow'
    Say 'You can use PinNPad without it: choose "Copy prompt" and paste it into claude.ai or chatgpt.com.' 'Yellow'
    return
}

Write-Host ''
Say 'Now sign in with your Claude account (Pro or Max) in the browser.' 'Yellow'
Say 'When the Claude prompt appears, type /exit and close this window.' 'Yellow'
& $claude

# SPDX-License-Identifier: MIT
# Start the built "PinNPad Studio.exe" on a spare port with a throwaway user folder, run smoke_test.py against it,
# stop it again. Your own Studio, settings and libraries are not touched.
#   powershell -ExecutionPolicy Bypass -File tests\e2e\test_exe.ps1 -Exe "dist\PinNPad Studio\PinNPad Studio.exe" -Python python [-RequireStep]
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [string]$Python = 'python',
    [switch]$RequireStep,
    [int]$Port = 8799
)
$ErrorActionPreference = 'Stop'
$Exe = (Resolve-Path $Exe).Path
$ini = Join-Path (Split-Path $Exe) 'PinNPad_config.ini'
if (Test-Path -LiteralPath $ini) { throw 'Use a fresh build directory so the test cannot change an existing library configuration.' }
$testTempRoot = (Resolve-Path -LiteralPath $env:TEMP).Path
$tmpHome = Join-Path $testTempRoot ('pinpad-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmpHome | Out-Null

# the exe inherits these: separate settings file and port
$env:USERPROFILE = $tmpHome
$env:PINPAD_PORT = "$Port"

$p = Start-Process -FilePath $Exe -ArgumentList '--no-browser' -WindowStyle Hidden -PassThru
$rc = 1
try {
    $up = $false
    for ($i = 0; $i -lt 45 -and -not $up; $i++) {
        Start-Sleep -Seconds 2
        if ($p.HasExited) { break }
        # Studio answers only with its key (smoke_test.py reads it): here just check that the port is open
        try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $Port); $c.Close(); $up = $true } catch {}
    }
    if (-not $up) {
        Write-Host 'PinNPad Studio.exe did not start. Its log:' -ForegroundColor Red
        Get-Content (Join-Path $env:TEMP 'pinpad_studio\studio.log') -Tail 40 -ErrorAction SilentlyContinue
    } else {
        $testArgs = @((Join-Path $PSScriptRoot 'smoke_test.py'), '--url', "http://127.0.0.1:$Port")
        if ($RequireStep) { $testArgs += '--require-step' }
        & $Python @testArgs
        $rc = $LASTEXITCODE
    }
} finally {
    if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force }
    Start-Sleep -Seconds 1
    # the exe writes a default PinNPad_config.ini next to itself; the installer writes the real one
    Remove-Item -LiteralPath $ini -Force -ErrorAction SilentlyContinue
    $resolvedProfile = (Resolve-Path -LiteralPath $tmpHome).Path
    if ((Split-Path $resolvedProfile) -eq $testTempRoot -and (Split-Path $resolvedProfile -Leaf) -like 'pinpad-test-*') {
        Remove-Item -LiteralPath $resolvedProfile -Recurse -Force -ErrorAction SilentlyContinue
    }
}
exit $rc

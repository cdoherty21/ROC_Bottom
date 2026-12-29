# Free local Windows setup. Python 3.12 and Blender are installed by Connor.
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
$Venv = Join-Path $Root "mocap\.venv"
if (-not (Test-Path (Join-Path $Venv "Scripts\python.exe"))) {
    py -3.12 -m venv $Venv
    if ($LASTEXITCODE -ne 0) { throw "Python 3.12 is required. Install it from python.org, then rerun setup." }
}
$Python = Join-Path $Venv "Scripts\python.exe"
& $Python -m pip install --disable-pip-version-check -r "tools\mocap\requirements.txt"
if ($LASTEXITCODE -ne 0) { throw "Package installation failed. No paid service was contacted." }
Write-Host "Free mocap environment ready. Use tools\mocap\run.ps1 with your rig paths."

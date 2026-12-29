$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$python = Get-Command py -ErrorAction SilentlyContinue
if ($python) { & py -3 -c "import sys; assert sys.version_info >= (3,10), 'Python 3.10+ required'"; if ($LASTEXITCODE -ne 0) { throw 'Install Python 3.10+ from python.org.' } }
else {
    $python = Get-Command python -ErrorAction SilentlyContinue
    if (-not $python) { throw 'Install Python 3.10+ from python.org and reopen PowerShell.' }
    & python -c "import sys; assert sys.version_info >= (3,10), 'Python 3.10+ required'"
    if ($LASTEXITCODE -ne 0) { throw 'Install Python 3.10+ from python.org.' }
}
if (Get-Command py -ErrorAction SilentlyContinue) { & py -3 -m pip install -r requirements-world.txt } else { & python -m pip install -r requirements-world.txt }
if ($LASTEXITCODE -ne 0) { throw "World processing dependencies failed to install." }
if (Get-Command py -ErrorAction SilentlyContinue) { & py -3 tools/vendor_rapier.py } else { & python tools/vendor_rapier.py }
if ($LASTEXITCODE -ne 0) { throw "Rapier physics installation failed." }
New-Item -ItemType Directory -Force -Path data | Out-Null
if (Get-Command py -ErrorAction SilentlyContinue) { & py -3 -m unittest discover -s tests -v } else { & python -m unittest discover -s tests -v }
if ($LASTEXITCODE -ne 0) { throw 'Self-tests failed. See output above.' }
Write-Host 'Ready. Double-click START-ROCBOTTOM.cmd.' -ForegroundColor Green


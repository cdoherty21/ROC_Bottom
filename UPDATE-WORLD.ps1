$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Get-Command py -ErrorAction SilentlyContinue) { & py -3 world_acquire.py }
else { & python world_acquire.py }
if ($LASTEXITCODE -ne 0) { throw 'World update failed. The previous active snapshot is preserved.' }

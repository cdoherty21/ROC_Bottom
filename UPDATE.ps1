$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
git pull --ff-only
if ($LASTEXITCODE -ne 0) { throw 'Update stopped. Existing local changes were not overwritten.' }
Write-Host 'Updated. Restart ROC Studio.' -ForegroundColor Green

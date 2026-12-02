# Build or update the Monroe County world without opening ROC Studio.
# Progress is saved continuously; rerunning this script (or opening Studio) resumes an interrupted job.
param([ValidateSet('', 'geofabrik-new-york', 'osmfr-new-york', 'osmfr-finger-lakes')][string]$Source = '')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$arguments = @('world_acquire.py')
if ($Source) { $arguments += @('--source', $Source) }
if (Get-Command py -ErrorAction SilentlyContinue) { & py -3 @arguments } else { & python @arguments }
if ($LASTEXITCODE -eq 3) { Write-Host 'A world job is already running (for example in ROC Studio). Nothing to do.' -ForegroundColor Yellow; exit 0 }
if ($LASTEXITCODE -ne 0) { throw 'World update stopped. The previous active snapshot is preserved; run this script again to resume.' }

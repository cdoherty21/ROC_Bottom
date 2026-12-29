param(
    [string]$QuaterniusRig,
    [string]$MannyRig,
    [string]$Blender,
    [string]$InputDir,
    [string]$ExistingBvh,
    [ValidateSet("cpu","gpu")][string]$Delegate = "cpu",
    [ValidateSet("auto","on","off")][string]$FootLock = "auto",
    [switch]$InPlace,
    [switch]$Offline,
    [switch]$ExtractOnly
)
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
$Python = Join-Path $Root "mocap\.venv\Scripts\python.exe"
if (-not (Test-Path $Python)) { throw "Run tools\mocap\setup.ps1 first." }
$ArgsList = @("tools\mocap\run_pipeline.py", "--delegate", $Delegate, "--foot-lock", $FootLock)
if ($QuaterniusRig) { $ArgsList += @("--quaternius-rig", $QuaterniusRig) }
if ($MannyRig) { $ArgsList += @("--manny-rig", $MannyRig) }
if ($Blender) { $ArgsList += @("--blender", $Blender) }
if ($InputDir) { $ArgsList += @("--input", $InputDir) }
if ($ExistingBvh) { $ArgsList += @("--existing-bvh", $ExistingBvh) }
if ($InPlace) { $ArgsList += "--in-place" }
if ($Offline) { $ArgsList += "--offline" }
if ($ExtractOnly) { $ArgsList += "--extract-only" }
& $Python @ArgsList
exit $LASTEXITCODE

[CmdletBinding()]
param(
    [ValidateSet("portal", "admin", "both")]
    [string]$Target = "portal",

    [switch]$Push
)

$ErrorActionPreference = "Stop"
$PortalRoot = Split-Path -Parent $PSScriptRoot
$AdminRoot = Join-Path $PortalRoot "..\myIU-admin"

function Invoke-Step([string]$Name, [scriptblock]$Step) {
    Write-Host "`n== $Name ==" -ForegroundColor Cyan
    & $Step
    if ($LASTEXITCODE -ne 0) { throw "$Name failed." }
}

function Assert-ReleaseState([string]$Root, [string]$Branch) {
    Set-Location $Root
    $currentBranch = git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $currentBranch -ne $Branch) {
        throw "Expected branch $Branch in $Root before pushing."
    }
    $changes = git status --porcelain
    if ($LASTEXITCODE -ne 0) { throw "Cannot inspect git status in $Root." }
    if ($changes) { throw "Commit or otherwise resolve all changes in $Root before validating a push." }
}

function Test-Portal {
    Set-Location (Join-Path $PortalRoot "frontend")
    Invoke-Step "Portal frontend dependencies" { npm ci }
    Invoke-Step "Portal frontend lint" { npm run lint }
    Invoke-Step "Portal frontend tests" { npm test }
    Invoke-Step "Portal frontend type-check/build" { npm run build }

    Set-Location (Join-Path $PortalRoot "backend")
    Invoke-Step "Portal backend tests" { ./mvnw.cmd test --no-transfer-progress }

    Set-Location $PortalRoot
    Invoke-Step "Portal Docker backend build" { docker build -t myiu-portal-backend:release backend }
    Invoke-Step "Portal Docker frontend build" { docker build --build-arg VITE_API_URL=http://localhost:8080 -t myiu-portal-frontend:release frontend }
}

function Test-Admin {
    Set-Location (Join-Path $AdminRoot "frontend")
    Invoke-Step "Admin frontend dependencies" { npm ci }
    Invoke-Step "Admin frontend build" { npm run build }

    Set-Location (Join-Path $AdminRoot "backend")
    Invoke-Step "Admin backend build" { ./mvnw.cmd package --no-transfer-progress }

    Set-Location $AdminRoot
    Invoke-Step "Admin Docker backend build" { docker build -t myiu-admin-backend:release backend }
    Invoke-Step "Admin Docker frontend build" { docker build --build-arg VITE_API_URL=http://localhost:8081 -t myiu-admin-frontend:release frontend }
}

if ($Push) {
    if ($Target -in @("portal", "both")) { Assert-ReleaseState $PortalRoot "main" }
    if ($Target -in @("admin", "both")) { Assert-ReleaseState $AdminRoot "master" }
}

& $env:ComSpec /d /c 'docker version >nul 2>nul'
if ($LASTEXITCODE -ne 0) { throw "Docker Engine is not running." }

if ($Target -in @("portal", "both")) { Test-Portal }
if ($Target -in @("admin", "both")) { Test-Admin }

Write-Host "`nRelease gates passed." -ForegroundColor Green

if ($Push) {
    if ($Target -in @("portal", "both")) {
        Set-Location $PortalRoot
        Assert-ReleaseState $PortalRoot "main"
        Invoke-Step "Push Portal commits" { git push origin HEAD:main }
    }
    if ($Target -in @("admin", "both")) {
        Set-Location $AdminRoot
        Assert-ReleaseState $AdminRoot "master"
        Invoke-Step "Push Admin commits" { git push origin HEAD:master }
    }
} else {
    Write-Host "Push was not requested. Commits remain local until you run with -Push."
}

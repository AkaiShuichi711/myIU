[CmdletBinding()]
param(
    [ValidateSet("up", "down", "restart", "logs", "status", "reset")]
    [string]$Action = "up"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$ComposeFile = Join-Path $RepoRoot "docker-compose.local.yml"
$PortalEnvFile = Join-Path $RepoRoot "backend\.env"
$FrontendEnvFile = Join-Path $RepoRoot "frontend\.env"

Set-Location $RepoRoot

function Get-EnvValue([string]$Path, [string]$Name) {
    if (-not (Test-Path $Path)) {
        throw "Required configuration file is missing: $Path. This script does not create or modify env files."
    }

    foreach ($line in Get-Content $Path) {
        if ($line -match ("^\s*" + [regex]::Escape($Name) + "\s*=\s*(.*?)\s*$")) {
            return $matches[1].Trim().Trim('"').Trim("'")
        }
    }

    throw "Required setting $Name is missing from $Path."
}

function Assert-LocalOAuthConfiguration {
    $env:AZURE_CLIENT_ID = Get-EnvValue $PortalEnvFile "AZURE_CLIENT_ID"
    $env:AZURE_CLIENT_SECRET = Get-EnvValue $PortalEnvFile "AZURE_CLIENT_SECRET"
    $env:AZURE_TENANT_ID = Get-EnvValue $PortalEnvFile "AZURE_TENANT_ID"
    $env:VITE_AD_TENANT_ID = Get-EnvValue $FrontendEnvFile "VITE_AD_TENANT_ID"

    foreach ($name in @("AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET", "AZURE_TENANT_ID", "VITE_AD_TENANT_ID")) {
        $value = [Environment]::GetEnvironmentVariable($name, "Process")
        if (-not $value -or $value -match "[<>]|local-not-configured" -or $value -eq "common") {
            throw "The setting $name in the existing local env files is empty or a placeholder."
        }
    }

    if ($env:AZURE_TENANT_ID -ne $env:VITE_AD_TENANT_ID) {
        throw "Portal backend and frontend OAuth settings must refer to the same Entra tenant."
    }
}

function Assert-Docker {
    & $env:ComSpec /d /c 'docker version >nul 2>nul'
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Engine is not running. Open Docker Desktop and wait until it reports Engine running."
    }

    & $env:ComSpec /d /c 'docker compose version >nul 2>nul'
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose v2 is unavailable."
    }
}

Assert-LocalOAuthConfiguration
Assert-Docker

switch ($Action) {
    "up" {
        docker compose -f $ComposeFile up --build -d
        if ($LASTEXITCODE -ne 0) { throw "Local stack failed to start." }

        Write-Host ""
        Write-Host "Local stack started:"
        Write-Host "  Portal:       http://localhost:5173"
        Write-Host "  Portal API:   http://localhost:8080"
        Write-Host "  Admin:        http://localhost:3000"
        Write-Host "  Admin API:    http://localhost:8081"
        Write-Host "  PostgreSQL:   localhost:5432/myiu_local"
        Write-Host ""
        docker compose -f $ComposeFile ps
    }
    "down" {
        docker compose -f $ComposeFile down
    }
    "restart" {
        docker compose -f $ComposeFile restart
    }
    "logs" {
        docker compose -f $ComposeFile logs --tail=200 -f
    }
    "status" {
        docker compose -f $ComposeFile ps
    }
    "reset" {
        Write-Host "Reset removes the local database and uploaded-file volume only."
        $answer = Read-Host "Type RESET to continue"
        if ($answer -ne "RESET") {
            Write-Host "Cancelled."
            exit 0
        }
        docker compose -f $ComposeFile down -v
        if ($LASTEXITCODE -ne 0) { throw "Failed to reset the local stack." }
        docker compose -f $ComposeFile up --build -d
        if ($LASTEXITCODE -ne 0) { throw "Failed to recreate the local stack." }
    }
}

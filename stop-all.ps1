#requires -Version 5.1
<#
.SYNOPSIS
    Stops the services started by start-all.ps1.

.DESCRIPTION
    Kills only the background processes recorded in .run/*.pid (including their
    child processes). Services that were already running before start-all.ps1
    was executed are left untouched.

.PARAMETER Docker
    Also stop the Docker dependencies (the MS SQL Server container and the
    assistant PostgreSQL container).

.PARAMETER SqlContainer
    Name of the MS SQL Server Docker container. Default: practical_banzai.

.EXAMPLE
    .\stop-all.ps1
    .\stop-all.ps1 -Docker
#>
[CmdletBinding()]
param(
    [switch]$Docker,
    [string]$SqlContainer = "practical_banzai"
)

$ErrorActionPreference = "Continue"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$RunDir = Join-Path $Root ".run"
$AssistantDir = Join-Path $Root "nfe-assistant"

function Write-Info([string]$Message) { Write-Host "    $Message" }
function Write-Ok([string]$Message) { Write-Host "    [ok] $Message" -ForegroundColor Green }
function Write-Warn([string]$Message) { Write-Host "    [warn] $Message" -ForegroundColor Yellow }

if (-not (Test-Path $RunDir)) {
    Write-Host "Nothing to stop: $RunDir does not exist."
}
else {
    Write-Host "Stopping services started by start-all.ps1..." -ForegroundColor Cyan
    foreach ($name in @("front", "assistant", "bff", "nfse")) {
        $pidFile = Join-Path $RunDir "$name.pid"
        if (-not (Test-Path $pidFile)) { continue }

        $raw = (Get-Content -Path $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
        $processId = 0
        if (-not [int]::TryParse(($raw + "").Trim(), [ref]$processId)) {
            Write-Warn "Ignoring invalid PID file for '$name'."
            Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
            continue
        }

        $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
        if ($process) {
            & taskkill.exe /PID $processId /T /F 2>$null | Out-Null
            Write-Ok "Stopped $name (PID $processId)."
        }
        else {
            Write-Info "$name is not running (stale PID file removed)."
        }
        Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
    }
}

if ($Docker) {
    Write-Host "`nStopping Docker dependencies..." -ForegroundColor Cyan
    if (Get-Command docker -ErrorAction SilentlyContinue) {
        $exists = & docker ps -a --format "{{.Names}}" 2>$null
        if ($LASTEXITCODE -eq 0 -and ($exists -contains $SqlContainer)) {
            & docker stop $SqlContainer | Out-Null
            Write-Ok "Stopped SQL Server container '$SqlContainer'."
        }

        $composeFile = Join-Path $AssistantDir "docker-compose.yml"
        if (Test-Path $composeFile) {
            Push-Location $AssistantDir
            try {
                & docker compose stop postgres 2>$null | Out-Null
                if ($LASTEXITCODE -eq 0) { Write-Ok "Stopped assistant PostgreSQL container." }
            }
            finally {
                Pop-Location
            }
        }
    }
    else {
        Write-Warn "Docker is not available; skipping containers."
    }
}

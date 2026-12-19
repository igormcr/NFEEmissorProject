#requires -Version 5.1
<#
.SYNOPSIS
    Starts all NFEEmissorProject services and their local dependencies.

.DESCRIPTION
    Startup order:
      1. MS SQL Server (existing Docker container)          -> http://localhost:1433
      2. nfe-assistant PostgreSQL (docker compose postgres) -> http://localhost:5433
      3. NFEEmissorNFSe  (npm run dev)                      -> http://localhost:3010
      4. NFEEmissorBFF   (npm run dev)                      -> http://localhost:3000
      5. nfe-assistant   (uvicorn api.main:app)             -> http://localhost:3020
      6. NFEEmissorFront (npm run web)                      -> http://localhost:8081

    Services that are already listening on their port are left untouched, so the
    script is safe to run more than once. Services started by this script run in
    the background; PIDs and logs are stored in the .run/ folder. Stop them with
    .\stop-all.ps1.

.PARAMETER SqlContainer
    Name of the Docker container running MS SQL Server. Default: practical_banzai.
    If that container does not exist, any container using the mssql image is tried.

.PARAMETER SkipFront
    Do not start the Expo frontend.

.PARAMETER SkipAssistant
    Do not start the nfe-assistant API or its PostgreSQL container.

.PARAMETER NoInstall
    Do not automatically install missing npm/Python dependencies.

.EXAMPLE
    .\start-all.ps1
    .\start-all.ps1 -SkipAssistant
    .\start-all.ps1 -SkipFront -NoInstall
#>
[CmdletBinding()]
param(
    [string]$SqlContainer = "practical_banzai",
    [switch]$SkipFront,
    [switch]$SkipAssistant,
    [switch]$NoInstall
)

# Native tools (docker, npm, python) write progress to stderr; "Continue" keeps
# Windows PowerShell 5.1 from turning that output into terminating errors. All
# native exit codes are checked explicitly below.
$ErrorActionPreference = "Continue"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$RunDir = Join-Path $Root ".run"
$LogDir = Join-Path $RunDir "logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$FrontDir = Join-Path $Root "NFEEmissorFront"
$BffDir = Join-Path $Root "NFEEmissorBFF"
$NfseDir = Join-Path $Root "NFEEmissorNFSe"
$AssistantDir = Join-Path $Root "nfe-assistant"
$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
$NpmPath = if ($npmCommand) { $npmCommand.Source } else { "npm.cmd" }

function Write-Step([string]$Message) { Write-Host "`n==> $Message" -ForegroundColor Cyan }
function Write-Info([string]$Message) { Write-Host "    $Message" }
function Write-Ok([string]$Message) { Write-Host "    [ok] $Message" -ForegroundColor Green }
function Write-Warn([string]$Message) { Write-Host "    [warn] $Message" -ForegroundColor Yellow }
function Write-Fail([string]$Message) { Write-Host "    [error] $Message" -ForegroundColor Red }

function Test-Port {
    param(
        [int]$Port,
        [string]$ComputerName = "127.0.0.1",
        [int]$TimeoutMs = 1000
    )
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect($ComputerName, $Port, $null, $null)
        if (-not $async.AsyncWaitHandle.WaitOne($TimeoutMs, $false)) { return $false }
        $client.EndConnect($async)
        return $true
    }
    catch {
        return $false
    }
    finally {
        $client.Close()
    }
}

function Wait-ForPort {
    param([int]$Port, [int]$TimeoutSeconds = 60)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Port -Port $Port) { return $true }
        Start-Sleep -Milliseconds 750
    }
    return $false
}

function Wait-ForUrl {
    param(
        [string]$Url,
        [int]$Port,
        [int]$TimeoutSeconds = 120,
        [System.Diagnostics.Process]$Process
    )
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if ($Process) {
            $Process.Refresh()
            if ($Process.HasExited) { return $false }
        }
        if (Test-Port -Port $Port) {
            try {
                Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop | Out-Null
                return $true
            }
            catch {
                # Server is up but not answering the health endpoint yet.
            }
        }
        Start-Sleep -Milliseconds 750
    }
    return $false
}

function Start-Background {
    param(
        [string]$Name,
        [string]$InnerCommand,
        [string]$WorkingDirectory
    )
    $logFile = Join-Path $LogDir "$Name.log"
    if (Test-Path $logFile) { Remove-Item -Path $logFile -Force -ErrorAction SilentlyContinue }
    $pidFile = Join-Path $RunDir "$Name.pid"

    # Run through a detached cmd.exe that redirects output to the log file.
    # Working directories are direct children of the repo root, so the relative
    # log path (..\.run\logs) contains no spaces and needs no extra quoting.
    $cmdLine = "/d /c `"$InnerCommand > ..\.run\logs\$Name.log 2>&1`""
    $process = Start-Process -FilePath "cmd.exe" -ArgumentList $cmdLine `
        -WorkingDirectory $WorkingDirectory -WindowStyle Hidden -PassThru

    Set-Content -Path $pidFile -Value $process.Id -Encoding ascii
    return $process
}

function Stop-ProcessTree {
    param([int]$ProcessId, [string]$Name)
    try {
        & taskkill.exe /PID $ProcessId /T /F 2>$null | Out-Null
    }
    catch {
        # Process may already be gone.
    }
    $pidFile = Join-Path $RunDir "$Name.pid"
    if (Test-Path $pidFile) { Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue }
}

function Show-LogTail {
    param([string]$Name, [int]$Lines = 15)
    $path = Join-Path $LogDir "$Name.log"
    if (Test-Path $path) {
        $tail = Get-Content -Path $path -Tail $Lines -ErrorAction SilentlyContinue
        if ($tail) {
            Write-Host "    --- $Name.log (last $Lines lines) ---" -ForegroundColor DarkGray
            foreach ($line in $tail) { Write-Host "    $line" -ForegroundColor DarkGray }
        }
    }
}

function Get-PythonLauncher {
    if (Get-Command python -ErrorAction SilentlyContinue) {
        return @{ File = "python"; Prefix = @() }
    }
    if (Get-Command py -ErrorAction SilentlyContinue) {
        return @{ File = "py"; Prefix = @("-3") }
    }
    return $null
}

function Ensure-NodeDeps {
    param([string]$Directory, [string]$Label)
    if (Test-Path (Join-Path $Directory "node_modules")) { return $true }
    if ($NoInstall) {
        Write-Fail "$Label has no node_modules. Run 'npm install' in $Directory or rerun without -NoInstall."
        return $false
    }
    Write-Info "Installing npm dependencies for $Label (first run only)..."
    $install = Start-Process -FilePath $NpmPath -ArgumentList @("install", "--no-audit", "--no-fund") `
        -WorkingDirectory $Directory -NoNewWindow -Wait -PassThru
    $code = $install.ExitCode
    if ($code -ne 0) {
        Write-Fail "npm install failed for $Label."
        return $false
    }
    Write-Ok "Dependencies installed for $Label."
    return $true
}

function Start-NodeService {
    param(
        [string]$Name,
        [string]$Label,
        [int]$Port,
        [string]$Url,
        [string]$Directory,
        [string]$NpmScript,
        [int]$TimeoutSeconds = 120
    )
    if (Test-Port -Port $Port) {
        Write-Ok "$Label is already running on port $Port (left untouched)."
        return $true
    }
    if (-not (Ensure-NodeDeps -Directory $Directory -Label $Label)) { return $false }

    Write-Info "Starting $Label (npm run $NpmScript)..."
    $process = Start-Background -Name $Name -InnerCommand "npm.cmd run $NpmScript" -WorkingDirectory $Directory

    if (-not (Wait-ForUrl -Url $Url -Port $Port -TimeoutSeconds $TimeoutSeconds -Process $process)) {
        Write-Fail "$Label did not become ready at $Url."
        Show-LogTail -Name $Name
        Stop-ProcessTree -ProcessId $process.Id -Name $Name
        return $false
    }
    Write-Ok "$Label is ready at $Url (PID $($process.Id))."
    return $true
}

function Ensure-SqlServer {
    if (Test-Port -Port 1433) {
        Write-Ok "SQL Server is already listening on port 1433."
        return $true
    }

    $container = $SqlContainer
    $exists = & docker ps -a --format "{{.Names}}" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Docker is not running. Start Docker Desktop and try again."
        return $false
    }

    if ($exists -notcontains $container) {
        $candidate = & docker ps -a --filter "ancestor=mcr.microsoft.com/mssql/server:2022-latest" --format "{{.Names}}" 2>$null |
            Select-Object -First 1
        if (-not $candidate) {
            Write-Fail "SQL Server container '$container' was not found."
            Write-Info "Start it once manually (for example with 'docker run --name $container ...') or pass -SqlContainer <name>."
            return $false
        }
        Write-Warn "Container '$container' not found; using SQL Server container '$candidate'."
        $container = $candidate
    }

    Write-Info "Starting Docker container '$container'..."
    & docker start $container | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Could not start Docker container '$container'."
        return $false
    }

    if (-not (Wait-ForPort -Port 1433 -TimeoutSeconds 90)) {
        Write-Fail "SQL Server did not open port 1433 in time. Check 'docker logs $container'."
        return $false
    }
    Write-Ok "SQL Server is ready on port 1433."
    return $true
}

function Ensure-AssistantPostgres {
    if (Test-Port -Port 5433) {
        Write-Ok "Assistant PostgreSQL is already listening on port 5433."
        return $true
    }
    $composeFile = Join-Path $AssistantDir "docker-compose.yml"
    if (-not (Test-Path $composeFile)) {
        Write-Fail "Missing $composeFile."
        return $false
    }

    Write-Info "Starting assistant PostgreSQL (docker compose up -d postgres)..."
    Push-Location $AssistantDir
    try {
        & docker compose up -d postgres 2>&1 | ForEach-Object { Write-Host "    $_" -ForegroundColor DarkGray }
        $code = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    if ($code -ne 0) {
        Write-Fail "docker compose failed for nfe-assistant."
        return $false
    }
    if (-not (Wait-ForPort -Port 5433 -TimeoutSeconds 60)) {
        Write-Fail "Assistant PostgreSQL did not open port 5433 in time."
        return $false
    }
    Write-Ok "Assistant PostgreSQL is ready on port 5433."
    return $true
}

function Start-AssistantService {
    if (Test-Port -Port 3020) {
        Write-Ok "nfe-assistant is already running on port 3020 (left untouched)."
        return $true
    }

    $envFile = Join-Path $AssistantDir ".env"
    if (-not (Test-Path $envFile)) {
        Copy-Item -Path (Join-Path $AssistantDir ".env.example") -Destination $envFile
        Write-Warn "Created nfe-assistant\.env from .env.example. Fill in OPENAI_API_KEY and INTERNAL_API_KEY for full functionality."
    }

    $venvDir = $null
    foreach ($candidate in @((Join-Path $AssistantDir ".venv"), (Join-Path $Root ".venv"))) {
        if (Test-Path (Join-Path $candidate "Scripts\python.exe")) {
            $venvDir = $candidate
            break
        }
    }
    if (-not $venvDir) {
        $launcher = Get-PythonLauncher
        if (-not $launcher) {
            Write-Fail "Python 3.11+ was not found. Install Python or rerun with -SkipAssistant."
            return $false
        }
        $venvDir = Join-Path $Root ".venv"
        Write-Info "Creating Python virtual environment in .venv..."
        $venvArgs = @($launcher.Prefix) + @("-m", "venv", "`"$venvDir`"")
        $created = Start-Process -FilePath $launcher.File -ArgumentList $venvArgs -NoNewWindow -Wait -PassThru
        if ($created.ExitCode -ne 0 -or -not (Test-Path (Join-Path $venvDir "Scripts\python.exe"))) {
            Write-Fail "Could not create the Python virtual environment."
            return $false
        }
    }

    $venvPython = Join-Path $venvDir "Scripts\python.exe"
    & $venvPython -c "import fastapi, uvicorn" 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        if ($NoInstall) {
            Write-Fail "nfe-assistant dependencies are not installed in $venvDir."
            Write-Info "Run: & '$venvPython' -m pip install -e '$AssistantDir'"
            return $false
        }
        Write-Info "Installing nfe-assistant Python dependencies (first run may take a few minutes)..."
        $install = Start-Process -FilePath $venvPython `
            -ArgumentList @("-m", "pip", "install", "--disable-pip-version-check", "-e", ".") `
            -WorkingDirectory $AssistantDir -NoNewWindow -Wait -PassThru
        $code = $install.ExitCode
        if ($code -ne 0) {
            Write-Fail "pip install failed for nfe-assistant."
            return $false
        }
        Write-Ok "Python dependencies installed."
    }

    # docker-compose publishes PostgreSQL on host port 5433; the example .env
    # uses 5432 (container-to-container). Point a host-run API to 5433.
    $envDbUrl = $null
    $previousDbUrl = $env:DATABASE_URL
    foreach ($line in Get-Content -Path $envFile -ErrorAction SilentlyContinue) {
        if ($line -match '^\s*DATABASE_URL\s*=\s*(.+?)\s*$') {
            $envDbUrl = $matches[1].Trim('"', "'")
            break
        }
    }
    if ($envDbUrl -and $envDbUrl -match '@(localhost|127\.0\.0\.1):5432/') {
        $env:DATABASE_URL = $envDbUrl -replace '@(localhost|127\.0\.0\.1):5432/', '@$1:5433/'
        Write-Info "Using companion PostgreSQL on localhost:5433 (DATABASE_URL override)."
    }

    # The project's local "xml" package shadows Python's stdlib "xml" when the
    # current directory is on sys.path. Safe path mode avoids that, and calling
    # uvicorn.run() programmatically avoids the CLI always inserting "." into
    # sys.path. Packages are importable because of the editable install above.
    $previousSafePath = $env:PYTHONSAFEPATH
    $env:PYTHONSAFEPATH = "1"
    $runnerPath = Join-Path $RunDir "assistant_runner.py"
    Set-Content -Path $runnerPath -Encoding ascii -Value @(
        "import uvicorn",
        "",
        "",
        "if __name__ == '__main__':",
        "    uvicorn.run('api.main:app', host='127.0.0.1', port=3020, reload=True)"
    )
    if ($venvDir -eq (Join-Path $Root ".venv")) {
        $pythonRel = "..\.venv\Scripts\python.exe"
    }
    else {
        $pythonRel = ".venv\Scripts\python.exe"
    }

    Write-Info "Starting nfe-assistant (uvicorn api.main:app --reload --port 3020)..."
    try {
        $process = Start-Background -Name "assistant" `
            -InnerCommand "$pythonRel ..\.run\assistant_runner.py" `
            -WorkingDirectory $AssistantDir
    }
    finally {
        if ($null -eq $previousDbUrl) {
            Remove-Item -Path Env:\DATABASE_URL -ErrorAction SilentlyContinue
        }
        else {
            $env:DATABASE_URL = $previousDbUrl
        }
        if ($null -eq $previousSafePath) {
            Remove-Item -Path Env:\PYTHONSAFEPATH -ErrorAction SilentlyContinue
        }
        else {
            $env:PYTHONSAFEPATH = $previousSafePath
        }
    }

    if (-not (Wait-ForUrl -Url "http://localhost:3020/healthz" -Port 3020 -TimeoutSeconds 90 -Process $process)) {
        Write-Fail "nfe-assistant did not become ready at http://localhost:3020/healthz."
        Show-LogTail -Name "assistant"
        Stop-ProcessTree -ProcessId $process.Id -Name "assistant"
        return $false
    }
    Write-Ok "nfe-assistant is ready at http://localhost:3020 (PID $($process.Id))."
    return $true
}

# ---------------------------------------------------------------------------

Write-Host "NFEEmissorProject - starting all services" -ForegroundColor Cyan
Write-Host "Repository: $Root"

$missingTools = @()
foreach ($tool in @("node", "npm.cmd", "docker")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { $missingTools += $tool }
}
if ($missingTools.Count -gt 0) {
    Write-Fail "Missing prerequisites on PATH: $($missingTools -join ', ')"
    exit 1
}

$requiredService = @(
    @{ Label = "NFEEmissorNFSe"; Env = (Join-Path $NfseDir ".env") },
    @{ Label = "NFEEmissorBFF";  Env = (Join-Path $BffDir ".env") },
    @{ Label = "NFEEmissorFront"; Env = (Join-Path $FrontDir ".env") }
)
if ($SkipFront) { $requiredService = $requiredService | Where-Object { $_.Label -ne "NFEEmissorFront" } }
$missingEnv = @()
foreach ($item in $requiredService) {
    if (-not (Test-Path $item.Env)) { $missingEnv += $item.Env }
}
if ($missingEnv.Count -gt 0) {
    Write-Fail "Missing .env file(s):"
    foreach ($path in $missingEnv) { Write-Info "$path" }
    Write-Info "Copy the matching .env.example to .env and fill in the values."
    exit 1
}

$failed = New-Object System.Collections.ArrayList

Write-Step "1/6 SQL Server"
if (-not (Ensure-SqlServer)) { exit 1 }

Write-Step "2/6 Assistant PostgreSQL"
$assistantDbReady = $false
if ($SkipAssistant) {
    Write-Info "Skipped (-SkipAssistant)."
}
else {
    $assistantDbReady = Ensure-AssistantPostgres
    if (-not $assistantDbReady) { [void]$failed.Add("nfe-assistant PostgreSQL") }
}

Write-Step "3/6 NFEEmissorNFSe"
if (-not (Start-NodeService -Name "nfse" -Label "NFEEmissorNFSe" -Port 3010 `
            -Url "http://localhost:3010/health" -Directory $NfseDir -NpmScript "dev" -TimeoutSeconds 90)) {
    [void]$failed.Add("NFEEmissorNFSe")
}

Write-Step "4/6 NFEEmissorBFF"
if (-not (Start-NodeService -Name "bff" -Label "NFEEmissorBFF" -Port 3000 `
            -Url "http://localhost:3000/" -Directory $BffDir -NpmScript "dev" -TimeoutSeconds 90)) {
    [void]$failed.Add("NFEEmissorBFF")
}

Write-Step "5/6 nfe-assistant"
if ($SkipAssistant) {
    Write-Info "Skipped (-SkipAssistant)."
}
elseif (-not $assistantDbReady) {
    Write-Warn "Skipped because assistant PostgreSQL is not ready."
}
elseif (-not (Start-AssistantService)) {
    [void]$failed.Add("nfe-assistant")
}

Write-Step "6/6 NFEEmissorFront"
if ($SkipFront) {
    Write-Info "Skipped (-SkipFront)."
}
elseif (-not (Start-NodeService -Name "front" -Label "NFEEmissorFront" -Port 8081 `
            -Url "http://localhost:8081/" -Directory $FrontDir -NpmScript "web" -TimeoutSeconds 180)) {
    [void]$failed.Add("NFEEmissorFront")
}

Write-Host ""
if ($failed.Count -eq 0) {
    Write-Host "All services are up." -ForegroundColor Green
    Write-Host "  NFEEmissorNFSe  http://localhost:3010"
    Write-Host "  NFEEmissorBFF   http://localhost:3000"
    if (-not $SkipAssistant) { Write-Host "  nfe-assistant   http://localhost:3020" }
    if (-not $SkipFront) { Write-Host "  NFEEmissorFront http://localhost:8081" }
    Write-Host "  Logs: $LogDir"
    Write-Host "  Stop: .\stop-all.ps1"
    exit 0
}

Write-Host "Some services failed to start: $($failed -join ', ')" -ForegroundColor Red
Write-Host "Check the logs in $LogDir and fix the error before retrying."
exit 1

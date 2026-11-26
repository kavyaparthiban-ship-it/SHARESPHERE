param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Definition
$frontend = Join-Path $root 'frontend'
$logs = Join-Path $root 'logs'
$mysqld = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe'
$backendLog = Join-Path $logs 'backend.log'
$backendErr = Join-Path $logs 'backend-error.log'
$frontendLog = Join-Path $logs 'frontend.log'
$frontendErr = Join-Path $logs 'frontend-error.log'

New-Item -ItemType Directory -Force -Path $logs | Out-Null

function Test-Port([int]$port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-ForPort([int]$port, [switch]$Free, [int]$seconds = 60) {
    for ($i = 0; $i -lt $seconds; $i++) {
        $listening = Test-Port $port
        if (($Free -and -not $listening) -or (-not $Free -and $listening)) { return $true }
        Start-Sleep -Seconds 1
    }
    return $false
}

Write-Host '=== ShareSphere startup ==='

if (-not (Test-Port 3306)) {
    Write-Host 'Starting MySQL...'
    Start-Process -FilePath $mysqld -ArgumentList '--datadir=C:/Users/KiTE/mysql-data', '--port=3306', '--console' -WindowStyle Hidden
    if (-not (Wait-ForPort 3306 -seconds 30)) { throw 'MySQL did not start on port 3306.' }
} else {
    Write-Host 'MySQL is already running.'
}

Write-Host 'Checking Python dependencies...'
$pythonOk = $true
& python -c "import flask, flask_cors, mysql.connector, dotenv, PIL" 2>$null
if ($LASTEXITCODE -ne 0) { $pythonOk = $false }
if (-not $pythonOk) {
    & python -m pip install -r (Join-Path $root 'backend\requirements.txt')
}

if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host 'Installing frontend dependencies...'
    Push-Location $frontend
    & npm install
    Pop-Location
}

Write-Host 'Preparing database and demo data...'
Push-Location $root
& python -m backend.setup_db
Pop-Location

foreach ($port in @(5000, 5173)) {
    $owners = @((Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue).OwningProcess | Select-Object -Unique)
    foreach ($owner in $owners) { Stop-Process -Id $owner -Force -ErrorAction SilentlyContinue }
}
Wait-ForPort 5000 -Free -seconds 15 | Out-Null
Wait-ForPort 5173 -Free -seconds 15 | Out-Null

Write-Host 'Starting Flask API...'
Start-Process -FilePath 'python' `
    -ArgumentList '-m', 'flask', '--app', 'backend.app', 'run', '--port', '5000', '--no-debug' `
    -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput $backendLog -RedirectStandardError $backendErr

Write-Host 'Starting Vite dev server...'
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run dev' `
    -WorkingDirectory $frontend -WindowStyle Hidden `
    -RedirectStandardOutput $frontendLog -RedirectStandardError $frontendErr

$backendReady = Wait-ForPort 5000 -seconds 60
$frontendReady = Wait-ForPort 5173 -seconds 60

Write-Host ''
if ($backendReady -and $frontendReady) {
    Write-Host 'ShareSphere is running:' -ForegroundColor Green
    Write-Host '  App:    http://localhost:5173'
    Write-Host '  API:    http://localhost:5000/api/health'
    Write-Host '  Logs:   ' $logs
    Start-Process 'http://localhost:5173'
    Write-Host ''
    Write-Host 'Demo accounts:'
    Write-Host '  donor@sharesphere.test     / Demo123!'
    Write-Host '  recipient@sharesphere.test / Demo123!'
    Write-Host '  admin@sharesphere.test     / Admin123!'
} else {
    Write-Host ('Startup incomplete. Backend: ' + $backendReady + ', Frontend: ' + $frontendReady) -ForegroundColor Red
    Write-Host ('Backend log:  ' + $backendErr)
    Write-Host ('Frontend log: ' + $frontendErr)
    exit 1
}

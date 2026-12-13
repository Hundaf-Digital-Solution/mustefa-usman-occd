# Local portable PostgreSQL 16 helper for OCCD development.
# The database is NOT installed as a Windows service, so run this after a reboot:
#   powershell -ExecutionPolicy Bypass -File scripts\postgres.ps1 start
#
# Usage:  .\scripts\postgres.ps1 [start|stop|status|restart]

param(
    [ValidateSet("start", "stop", "status", "restart")]
    [string]$Action = "status"
)

$PgRoot = "D:\occd-postgres"
$Bin    = Join-Path $PgRoot "pgsql\bin"
$Data   = Join-Path $PgRoot "data"
$Log    = Join-Path $PgRoot "logs\postgres.log"

if (-not (Test-Path (Join-Path $Bin "pg_ctl.exe"))) {
    Write-Error "PostgreSQL binaries not found at $Bin. Re-run the OCCD database setup."
    exit 1
}

function Test-Running {
    & (Join-Path $Bin "pg_ctl.exe") -D $Data status 2>&1 | Out-Null
    return ($LASTEXITCODE -eq 0)
}

switch ($Action) {
    "start" {
        if (Test-Running) { Write-Host "PostgreSQL is already running on port 5432."; break }
        New-Item -ItemType Directory -Force -Path (Split-Path $Log) | Out-Null
        & (Join-Path $Bin "pg_ctl.exe") -D $Data -l $Log -w start
        Write-Host "PostgreSQL started (port 5432, database occd_db)."
    }
    "stop" {
        if (-not (Test-Running)) { Write-Host "PostgreSQL is not running."; break }
        & (Join-Path $Bin "pg_ctl.exe") -D $Data -m fast -w stop
        Write-Host "PostgreSQL stopped."
    }
    "restart" {
        & (Join-Path $Bin "pg_ctl.exe") -D $Data -m fast -w restart -l $Log
        Write-Host "PostgreSQL restarted."
    }
    "status" {
        if (Test-Running) { Write-Host "PostgreSQL is running on port 5432." }
        else { Write-Host "PostgreSQL is NOT running. Start it with: .\scripts\postgres.ps1 start" }
    }
}

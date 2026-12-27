param([switch]$Demo, [switch]$YerelRota)

$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $composeFiles = if ($YerelRota) { @('-f','compose.yaml','-f','compose.ors.yaml') } else { @() }
    function Invoke-Compose {
        docker compose @composeFiles @args
        if ($LASTEXITCODE -ne 0) { throw "Docker Compose adimi basarisiz: $args" }
    }

    docker info --format '{{.OSType}}'
    if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop veya Docker Engine calisir durumda olmali.' }

    if (!(Test-Path -LiteralPath '.env')) {
        $config = Get-Content -Raw -LiteralPath 'scripts/teslim-env.mjs' | docker run --rm -i node:24.16.0-bookworm-slim node --input-type=module
        if ($LASTEXITCODE -ne 0 -or !$config) { throw '.env hazirlanamadi.' }
        Set-Content -LiteralPath '.env' -Value $config -Encoding ascii
    }

    $previousDemo = $env:SHOW_DEMO_CATALOG
    try {
        $env:SHOW_DEMO_CATALOG = if ($Demo) { '1' } else { '0' }
        Invoke-Compose up -d --wait db
        Invoke-Compose run --build --rm migrate
        Invoke-Compose run --rm migrate node db/import-delivery-catalog.ts
        if ($Demo) { Invoke-Compose run --build --rm seed }
        Invoke-Compose up -d --build --wait web notification-worker
        $webAddress = Invoke-Compose port web 5173
        $webPort = ($webAddress -split ':')[-1]
        Write-Host "SANA UYGUN hazir: http://localhost:$webPort/"
    } finally {
        $env:SHOW_DEMO_CATALOG = $previousDemo
    }
} finally {
    Pop-Location
}

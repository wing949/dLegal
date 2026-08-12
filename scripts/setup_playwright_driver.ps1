$targetRoot = "$env:LOCALAPPDATA\ms-playwright"
$dirs = @('playwright-go-1.57.0', 'playwright-go-v1.57.0', 'playwright-java-1.57.0', 'playwright-1.57.0', 'driver')

foreach ($d in $dirs) {
    $path = Join-Path $targetRoot $d
    New-Item -ItemType Directory -Force -Path $path | Out-Null
    Copy-Item "scripts\playwright-cli.exe" -Destination (Join-Path $path "playwright-cli.exe") -Force
    Write-Host "Created Playwright CLI driver in: $path"
}

$ErrorActionPreference = "Stop"

$Repo = if ($env:JOB_FILTER_GITHUB_REPO) { $env:JOB_FILTER_GITHUB_REPO } else { "VladLerkin/job-filter" }
$ApiUrl = "https://api.github.com/repos/$Repo/releases/latest"

Write-Host "Installing Job Filter from $Repo..." -ForegroundColor Cyan

# 1. Ensure uv is installed
$uvCmd = Get-Command uv -ErrorAction SilentlyContinue
if (-not $uvCmd) {
    $localUv = Join-Path $HOME ".local\bin\uv.exe"
    if (Test-Path $localUv) {
        $env:PATH = "$(Join-Path $HOME '.local\bin');$env:PATH"
    } else {
        Write-Host "Installing uv (Python package & runtime manager)..." -ForegroundColor Yellow
        irm https://astral.sh/uv/install.ps1 | iex
        $env:PATH = "$(Join-Path $HOME '.local\bin');$(Join-Path $HOME '.cargo\bin');$env:PATH"
    }
}

# 2. Fetch latest wheel URL from GitHub Releases
Write-Host "Fetching latest release metadata..."
$release = Invoke-RestMethod -Uri $ApiUrl -Headers @{ "Accept" = "application/vnd.github+json"; "User-Agent" = "job-filter-installer" }
$wheelAsset = $release.assets | Where-Object { $_.name -like "*.whl" } | Select-Object -First 1

if (-not $wheelAsset -or -not $wheelAsset.browser_download_url) {
    throw "Could not find a .whl asset in the latest GitHub Release of $Repo."
}

$wheelUrl = $wheelAsset.browser_download_url
Write-Host "Installing $wheelUrl..." -ForegroundColor Cyan

uv tool install --force $wheelUrl
if ($LASTEXITCODE -ne 0) {
    throw "uv tool install failed with exit code $LASTEXITCODE"
}

uv tool update-shell 2>$null | Out-Null

# 3. Create double-clickable Desktop shortcut
$localBin = Join-Path $HOME ".local\bin\job-filter.exe"
if (Test-Path $localBin) {
    & $localBin install-shortcut
} elseif (Get-Command job-filter -ErrorAction SilentlyContinue) {
    job-filter install-shortcut
}

Write-Host ""
Write-Host "Job Filter installed!" -ForegroundColor Green
Write-Host "  Desktop: Double-click 'Job Filter' on your Desktop"
Write-Host "  CLI:     job-filter"
Write-Host "  Upgrade: job-filter upgrade (also runs automatically on startup)"
Write-Host "  Info:    job-filter info"
Write-Host ""
Write-Host "  (If 'job-filter' is not recognized yet, restart PowerShell.)"

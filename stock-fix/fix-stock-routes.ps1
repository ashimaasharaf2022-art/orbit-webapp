# Run from C:\dev\orbit_webapp after unzipping stock-fix next to it:
#   powershell -ExecutionPolicy Bypass -File .\stock-fix\fix-stock-routes.ps1
# -LiteralPath is needed because of the [id] folder names.
$src = Join-Path $PSScriptRoot ""
$files = @(
  "stock-items\route.ts",
  "stock-items\[id]\route.ts",
  "stock-items\[id]\adjust\route.ts",
  "stock-movements\route.ts",
  "stock-requests\route.ts",
  "stock-requests\[id]\route.ts"
)
foreach ($f in $files) {
  $from = Join-Path $src $f
  $to = Join-Path "app\api" $f
  New-Item -ItemType Directory -Force -Path ([System.IO.Path]::GetDirectoryName($to)) | Out-Null
  Copy-Item -LiteralPath $from -Destination $to -Force
  $exports = (Select-String -LiteralPath $to -Pattern "^export async function (\w+)" | ForEach-Object { $_.Matches[0].Groups[1].Value }) -join ","
  Write-Host "OK  $to  [$exports]" -ForegroundColor Green
}

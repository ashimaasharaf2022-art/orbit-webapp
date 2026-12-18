# Checks that this project matches the Orbit update exactly.
# Run from C:\dev\orbit_webapp :  powershell -ExecutionPolicy Bypass -File .\check-install.ps1
$bad = 0
foreach ($line in Get-Content .\orbit-manifest.txt) {
  $hash, $path = $line.Split("|")
  if (-not (Test-Path -LiteralPath $path)) { Write-Host "MISSING   $path" -ForegroundColor Red; $bad++; continue }
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash) { Write-Host "DIFFERENT $path" -ForegroundColor Yellow; $bad++ }
}
$known = (Get-Content .\orbit-manifest.txt | ForEach-Object { $_.Split("|")[1] })
Get-ChildItem app, lib -Recurse -File | ForEach-Object {
  $rel = Resolve-Path -Relative $_.FullName; $rel = $rel -replace '^\.\\', ''
  if ($known -notcontains $rel) { Write-Host "OLD/EXTRA $rel" -ForegroundColor Cyan }
}
foreach ($f in "middleware.ts","middleware.js","proxy.ts","proxy.js") { if (Test-Path $f) { Write-Host "NOTE: $f exists - it can block API routes" -ForegroundColor Magenta } }
if ($bad -eq 0) { Write-Host "All update files are in place." -ForegroundColor Green } else { Write-Host "$bad file(s) missing or different. Copy the whole app, lib and prisma folders again." -ForegroundColor Red }

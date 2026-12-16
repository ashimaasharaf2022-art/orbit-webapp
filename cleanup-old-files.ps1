# Run from your project folder:  powershell -ExecutionPolicy Bypass -File .\cleanup-old-files.ps1
# Deletes files of removed modules (Purchasing, Billing) that an "overwrite copy" leaves behind.
$old = @(
  "app\components\VendorsPage.tsx", "app\components\PurchasesPage.tsx", "app\components\PurchaseApprovalsPage.tsx",
  "app\components\GoodsReceiptsPage.tsx", "app\components\VendorBillsPage.tsx",
  "app\components\BillingPage.tsx", "app\components\InvoicesPage.tsx",
  "app\api\vendors", "app\api\purchase-orders", "app\api\goods-receipts", "app\api\vendor-bills",
  "app\api\billing", "app\api\billing.zip", "lib\billing.ts", ".next"
)
foreach ($p in $old) { if (Test-Path $p) { Remove-Item $p -Recurse -Force; Write-Host "Deleted $p" } }
Write-Host "Done. Now run: npm run dev"

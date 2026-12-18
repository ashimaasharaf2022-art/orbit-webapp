# Retired data: Purchasing, Billing and workshop certificates

The Purchasing module and workshop certificate issuing/checking were removed from the application
in December 2026. **Their database tables and columns were deliberately left in place** so that no
business record is lost and `prisma migrate` never generates a destructive statement on its own.

Nothing in the app reads or writes these any more:

| Object | Kind |
| --- | --- |
| `vendors`, `purchase_orders`, `purchase_order_items`, `purchase_order_approvals` | tables |
| `goods_receipts`, `goods_receipt_items`, `vendor_bills`, `vendor_bill_items` | tables |
| `WorkshopParticipant.certificateNo` (+ unique index) | column |
| `NumberSeries` rows with `docType = 'CERT'` | rows |
| Billing: `Customer`, `Quote`, `QuoteLine`, `Invoice`, `InvoiceLine`, `InvoicePayment`, `CreditNote`, `CreditNoteLine` | tables (removed from the app Dec 2026) |

## If you later decide to drop them

Only do this after a full backup (`pg_dump`) and after confirming nobody needs the history.

1. Export the data you want to keep, for example:
   ```sql
   \copy (SELECT * FROM purchase_orders) TO 'purchase_orders.csv' CSV HEADER
   ```
2. Remove the models (and the matching relation fields on `Company`, `User` and `StockItem`) from
   `prisma/schema.prisma`, and the `certificateNo` field from `WorkshopParticipant`.
3. Run `npx prisma migrate dev --create-only --name retire_purchasing`, **read the generated SQL**,
   and only then apply it with `npx prisma migrate deploy`.

Until then the tables are harmless: they keep their foreign keys to `Company`, so a company that
still has purchasing rows cannot be hard-deleted (the app does not hard-delete companies).

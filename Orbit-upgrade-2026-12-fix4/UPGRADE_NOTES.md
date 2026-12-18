# Orbit upgrade — December 2026

This file lists what changed in this upgrade, how to deploy it, and what still needs a decision.

## 1. Before you deploy

1. **Back up the database** (`pg_dump`).
2. Copy the `app`, `lib` and `prisma` folders over your project, plus this file and `.gitignore`.
3. Run `npm install`, then `npx prisma migrate deploy`. This applies **one new migration**, `20261214100000_crm_upgrade`. The migration only adds things: it creates new enum values, new columns that are nullable or have defaults, two new tables, indexes and foreign keys. It also runs one backfill that links converted leads to their institution. It deletes or rewrites nothing. You need PostgreSQL 12 or later, because of `ALTER TYPE … ADD VALUE`.
4. Run `npm run build`.

## 2. Removed: Purchasing

- **Pages removed:** Vendors, Purchase orders, Purchase approvals, Goods receipts and Vendor bills, along with their navigation group.
- **API routes removed:** `/api/vendors`, `/api/purchase-orders`, `/api/goods-receipts` and `/api/vendor-bills`.
- **Other places cleaned up:**
  - The accounts summary no longer counts vendor bills. Spending is now approved expense claims only, and the "payables" and "GST on vendor bills" tiles are gone.
  - The old localStorage approvals helper had a purchase-order entry, which is removed.
- **Kept on purpose:**
  - Inventory, meaning Stock and Stock requests. This is a separate module.
  - HR asset "purchase date".
- **Database:** every purchasing table is still in the database. The models are marked as retired in `schema.prisma` so that Prisma never drops them. `prisma/migration-review/RETIRE_PURCHASING.md` explains how to archive and drop them later if you want to.

## 3. Removed: certificate issuing and checking (Operations › Workshops)

- **Code removed:**
  - The `issueCertificate` and `checkCertificate` service functions and their server actions.
  - The "Certificate" button, the "Check a certificate" box and the certificate number shown on participants.
  - The 75% rule text and the CERT branch of document numbering.
  - "Certificate signatory" in the launch checklist.
- **Kept:** fee receipts, attendance and HR letters, including salary certificates. Those are a different feature.
- **Database:** the `certificateNo` column stays, so numbers that were already issued are not lost.

## 4. CRM: features brought in from the mobile app

I read the Flutter app's data layer and its screens for business logic only. None of its theme was copied. Where a mobile feature already existed in the web app, I extended the web version instead of adding a second one.

| Mobile app | Web app before | Now |
| --- | --- | --- |
| Lead fields: type, phone, email, contact role, services, notes, next follow-up | Contact name, institution, source | All of them, with an add/edit form and validation |
| Lead statuses: new → contacted → qualified/unqualified → quotation → converted/lost | New, contacted, converted | Full lifecycle. Lost and disqualified leads keep a reason and can be reopened. |
| Record contact result (successful or not), schedule or reschedule contact | Mark contacted | Contact results are logged as activities. A successful one moves the lead to Contacted. Scheduling creates an assigned follow-up. |
| Record quotation → deal in Proposal, then convert or lose | Convert only | Recording a quotation creates or updates one linked deal. Convert marks that deal Won; with no quotation it opens a Prospect deal, as before. Lost marks the deal Lost. |
| Activities (call, meeting, email, note) | — | **New Activities page** and `CrmActivity` table, linked to a lead, deal, institution or contact |
| Deal stage history, lost reason, close date | Stage only | `DealStageChange` audit trail, lost reason, closed-at time, expected close, primary contact, notes, edit form, board or list view, deal detail |
| Organisations: status, phone, email, owner, detail screen | Name, type, city | Status, phone, email, website, notes and account owner, plus an **account view** with contacts, deals, leads, follow-ups and history |
| Duplicate checks on organisation name and contact email/phone | Exact-name check only | Case-insensitive name check. Email check, and a phone check on the last 10 digits. |
| Tasks with priority and reminders | Follow-ups | Follow-ups gain priority, notes, links to a lead/deal/institution, reschedule and delete. The assignee gets an Inbox notification, and the Calendar already shows them. |
| Payments (pending, partial, paid, overdue) | The Billing module was fully built but **not in the menu** | Billing is wired into navigation (Owner and Admin): Quotes, GST invoices, Credit notes, Payments due, Accounts summary. I did not create a duplicate payments table. |
| Reports and admin dashboard | — | **New CRM reports page:** pipeline, lead funnel, sources, won-by-month, win and conversion rates, per-salesperson table. Filters by date and salesperson. |
| Salespeople management | Users page | Not duplicated. Users and roles already cover it. |
| Offline sync, theme, settings | — | Not applicable to the web app, so not ported |

### CRM permissions (enforced on the server, in `lib/services/crm.ts`)

| Action | Owner / Admin | HR / Employee |
| --- | --- | --- |
| View leads, deals, institutions, contacts, activities, follow-ups | All | All. This is the existing web rule and is unchanged. |
| Create a lead, deal, institution, contact, activity or follow-up | ✓ | ✓ (the creator becomes the owner) |
| Edit, progress, convert or lose a lead or deal; edit an institution or contact | ✓ | Only records they own, or records with no owner |
| Reassign an owner | ✓ | ✗ |
| Delete a lead, deal, institution or contact | ✓ | ✗ |
| Delete an activity or follow-up | ✓ | Only ones they created |
| Tick a follow-up done | ✓ | Only ones assigned to them |
| CRM reports | Whole company, or any one person | **Their own figures only.** A request for another person is ignored. |
| Billing (all of it) | ✓ | ✗ |

## 5. Security fixes found in the audit

1. **`GET /api/hr/workflows` was open to every role.** Any employee could download every colleague's bank account, IFSC, PAN, UAN and ESI numbers, attendance, performance reviews and HR letters, as well as recruitment candidates. Employees now receive only their own records, which matches the rule `/api/hr/[module]` already used. Recruitment data is not sent to employees at all.
2. **Billing reads had no role check.** `GET /api/billing/quotes`, `GET /api/billing/credit-notes` and `GET /api/billing/customers` are now Owner and Admin only, the same as the writes.
3. **`GET /api/stock-requests`** returned every request to every user. Non-approvers now see only their own requests.
4. A new helper, `apiFail()` in `lib/errors.ts`, maps application errors to the correct status code (400/401/403/404). Unexpected errors are logged on the server, and the browser gets a generic message instead of database details. I applied it to the routes I touched.
5. Server actions used to report every unexpected failure as **"Upload failed. Please check the server logs."** The message is now accurate and generic.

## 6. UI/UX

- I added a small shared kit, `app/components/ui.tsx`. It contains the page header, stat cards, consistent status badges, an empty state, labelled fields with required markers, an accessible modal (Escape and backdrop close it), and a modal form that blocks double submission and shows "Saving…". It uses only the existing brand tokens.
- The CRM screens are rebuilt on it: Leads, Deals, Institutions, Contacts, Follow-ups, Activities and Reports. They have search, filters, responsive layouts, confirmations, detail views and charts. The charts use the `recharts` library that was already installed.
- **Not done in this pass:** the other modules (HR, Projects, Teamwork, Operations, Inventory, Billing) still use their own styling. The kit is ready to apply to them next.

## 7. Verification actually run

| Check | Result |
| --- | --- |
| `prisma validate`, `prisma generate` | Pass |
| All 20 migrations applied in order to a real PostgreSQL 18 | Pass |
| `tsc --noEmit` | 0 errors |
| `next build` (production) | Passes; all routes compile |
| CRM integration test against Postgres (38 checks: lifecycle, permissions, duplicate checks, reports scoping, notifications, workshop receipts after the certificate removal) | 38/38 pass |
| ESLint | 188 errors remain, all in existing code (mostly `no-explicit-any`). There were 202 before. The new and rewritten CRM files are clean. |

**Not tested:**
- Signing in, and clicking through the app in a browser. I had no database or credentials for your environment.
- The HR route change, at runtime. It is type-checked and reviewed only.
- Behaviour against your production data.

## 8. Needs your decision

- **The Developer Handover PDF and the `.env` file were not in the upload**, so the permission audit used the code's own role model (Owner/Admin/HR/Employee) instead of the PDF. Please send the PDF if you want a line-by-line check against it.
- **CRM visibility.** The mobile app appears to show salespeople only their own records. The web app lets everyone view all CRM records and limits editing. I kept the web rule. If salespeople should see only their own leads and deals, that is a small change in `listLeads` and `listDeals`.
- **Interested services** is free text. The mobile app has an admin-managed service catalogue. Say if you want that table.
- **Existing gaps I left alone:**
  - Any member can add an attendance day to a workshop participant. Trainers may need this, so I did not lock it.
  - The same admin can both prepare and approve a commission statement.
  - Home shows company-wide pipeline value to every role.
- `app/api/billing.zip` and `prisma/migrations*.zip` are old backups inside the source tree. Two migration folders are both named `…hr_record_employee_link`, and both apply cleanly. `gcapi.dll` is unrelated to this project and was not used.

## Fix 4 (18 Dec 2026)

- Payslip PDF: each employee row in a payroll run, My payslips, and the payslip window.
- Request payslip: employees pick a month and send a request. It becomes a Helpdesk ticket, and HR, admin and the owner get an inbox alert.
- PDF next to Excel: attendance, payroll, stock, expenses and delivery report.
- HR management: one Refresh button per screen.
- Simpler screens, with the same actions: My Work, Projects, Checklists and Helpdesk.
- No database migration is needed.
- PDF note: "₹" prints as "Rs.". Names in non-Latin script print as "?".

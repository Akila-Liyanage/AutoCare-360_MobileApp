# Document 9 — QA Test Data Manifest & Proposed Controlled Live-Write Plan (Phase 7)

## 1. Current Live Database Mutation Status
- **QA Run Identifier:** `QA-P7-2026-12-30`
- **Live Records Created by Automated Agent in Phase 7:** **`0`** (strictly zero writes executed — awaiting explicit stakeholder authorization per Section 3).
- **Live Records Modified / Deleted / Transferred:** **`0`**
- **Real Emails / OTPs Sent:** **`0`**
- **Live Share-Link Views Consumed:** **`0`**

## 2. Proposed Isolated QA Accounts & Synthetic Data Plan (Requires Explicit User Approval)
*(Recommend running against a dedicated staging DB if available, or explicitly authorizing these synthetic `[QA-P7]` tagged records in `autocare360`.)*

| Role | Proposed Synthetic Account Label | Purpose | Cleanup Eligibility |
|---|---|---|---|
| Owner A | `qa-owner-a@autocare360.test` | Primary Owner CRUD (Vehicle, Manual Service, Manual Expense, Document Upload/Edit/Delete, Drafts, Share Link, Transfer Sender) | Eligible (disposable QA account) |
| Owner B | `qa-owner-b@autocare360.test` | Cross-account BOLA negative tests + Ownership Transfer recipient | Eligible (disposable QA account) |
| Approved Garage A | `qa-garage-a@autocare360.test` | Active Garage workstation (Lookup, Verified Service, Quotation, Invoice + QR, Documents, Share Links, Audit Logs) | Eligible (disposable QA account) |
| Approved Garage B | `qa-garage-b@autocare360.test` | Cross-garage isolation & non-creator share-link revoke `403` verification | Eligible (disposable QA account) |
| Pending Garage | `qa-garage-pending@autocare360.test` | Pending verification gate + Admin Approve/Reject workflow | Eligible (disposable QA account) |
| Suspended Account | `qa-suspended@autocare360.test` | Suspended `403` rejection + Admin Suspend/Reactivate verification | Eligible (disposable QA account) |
| Authorized QA Admin | Existing authorized Admin *(user-supplied during interactive session; NEVER hardcoded)* | Admin Dashboard, User Management, Garage Verification, Notifications, Audit Logs | **DO NOT DELETE** |

### Proposed Synthetic QA Records (Created Only After Approval)
- 2 synthetic vehicles (`QA-P7-1001`, `QA-P7-1002`), 1 manual service + 1 Garage-verified service (via QR import), 2 manual expenses (edit/delete + CSV export), 2 synthetic non-PII sample PDF/PNG documents (valid + expiring/expired), 1 quotation, 1 invoice + 1 service-import QR token, 2 share links (active/revoke + max-views), 1 ownership transfer request, 1 notification draft.

## 3. Cleanup Status
- **Cleanup Executed:** Not required yet (`0` live records created).
- **Rule:** No record outside an approved manifest will ever be deleted; exact cleanup scope will be presented for approval after live QA completes.

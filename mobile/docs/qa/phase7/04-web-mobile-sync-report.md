# Document 4 — Web–Mobile Synchronization Report (Phase 7)

## 1. Architecture Confirmation
Both the authoritative Web Frontend (`http://192.168.1.9:5173`, `VITE_API_BASE_URL=http://192.168.1.9:5000/api`) and the Mobile App (`exp://192.168.1.9:8081`, `EXPO_PUBLIC_API_BASE_URL=http://192.168.1.9:5000`, `EXPO_PUBLIC_WEB_BASE_URL=http://192.168.1.9:5173`) connect to the **exact same authoritative Express Backend (`http://192.168.1.9:5000`) and MongoDB Atlas database (`autocare360`)**.

- **Synchronization Model:** Refresh-based consistency (pull-to-refresh / screen entry / foreground unread refresh). Real-time WebSockets/push notifications are intentionally out of scope.
- **Duplicate Mobile Backend:** Unused and untouched.

## 2. Endpoint & Contract Parity Matrix (Verified Read-Only Against Backend Routes)

| Shared Capability | Authoritative Backend Route(s) | Mobile Service | Contract Status | Live Bidirectional Write Check |
|---|---|---|---|---|
| Owner & Garage Profile | `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/profile/image`, `GET/PUT /api/garage/profile` | `auth.service.ts`, `garage.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Vehicles CRUD & Lookup | `GET/POST /api/vehicles`, `GET/PATCH /api/vehicles/:id`, `GET /api/vehicles/lookup`, `/public-search` | `vehicles.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Service Records | `GET/POST /api/services`, `/api/services/vehicle/manual-entry`, `GET/PATCH /api/services/:id` | `services.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Expenses & Summary | `GET/POST /api/expenses`, `GET/PATCH/DELETE /api/expenses/:id`, `GET /api/expenses/summary/:vehicleId` | `expenses.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Vehicle & Garage Documents | `GET/POST /api/vehicles/:id/documents`, `PATCH/DELETE /api/documents/:id`, `GET /api/documents/:id/file`, `GET /api/garage/documents` | `documents.service.ts`, `garage.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Quotations & Invoices | `GET/POST /api/garage/quotations`, `/invoices`, `GET /api/vehicles/:id/quotations`, `PATCH .../status` | `garage.service.ts`, `vehicles.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Service Import QR | `POST /api/service-import/tokens`, `GET /preview/:token`, `POST /confirm` | `garage.service.ts`, `serviceImport.service.ts`, `qr.ts` | **100% Aligned** (supports both Web `/service-history?importToken=` and Mobile `autocare360://`) | Pending QA Write Approval |
| Ownership Transfers | `POST /api/transfers`, `GET /outgoing`, `/incoming`, `PATCH /:id/(accept|reject|cancel)` | `transfers.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Secure Sharing & Web Viewer | `POST/GET /api/share-links`, `PATCH /:id/revoke`, `GET /api/share-links/public/:token`, `GET/PATCH /api/garage/share-links*` | `sharing.service.ts`, `garage.service.ts` | **100% Aligned** (Web route `/shared/vehicle/:token` verified HTTP 200 on LAN) | Pending QA Write Approval |
| Notifications, Drafts & Settings | `GET/POST /api/notifications`, `/unread-count`, `/mark-all-read`, `/:id/(read|unread|dismiss)`, `/settings`, `/drafts*` | `notifications.service.ts` | **100% Aligned** | Pending QA Write Approval |
| Admin Governance & Audit Logs | `GET /api/admin/(stats|user-analytics|users|garages|audit-logs)`, `POST/PATCH/DELETE` | `admin.service.ts` | **100% Aligned** | Pending QA Write Approval |

## 3. Honesty Note
Source-level contract parity and live read-only HTTP reachability (`16/16 PASS`) are verified. Actual live bidirectional write-then-refresh execution across Web + Mobile awaits explicit approval to create/mutate isolated QA records in `autocare360`.

# Document 1 — Master QA Test Plan (AutoCare 360 Mobile — Phase 7)

## 1. Objectives
Validate the AutoCare 360 Mobile Application (`D:\SLT AUTOCARE MOBILE\AutoCare-360_MobileApp\mobile`, branch `Ayuni-Dev`) against the authoritative AutoCare 360 Web Backend (`D:\SLT Auto Care\AutoCare-360\Backend`, branch `Ayuni-2`) and MongoDB Atlas (`autocare360`) across functional, security, UI/UX, device compatibility, performance, and release-readiness gates.

## 2. Scope
- **In Scope:** All 72 active Mobile screens (5 Auth, 40 Owner, 22 Garage, 5 Admin), 11 Mobile API services, shared UI components/drawers/modals, QR service import, secure sharing (`/shared/vehicle/:token`), private document vault, CSV/TXT native exports, production HTTPS config, and bidirectional Web–Mobile synchronization contracts.
- **Preserved / Out of Scope:** Legacy `DashboardScreen.tsx`, automated Garage OCR (`GarageOcrReviewScreen.tsx` manual fallback preserved), PDF health report generation, SMS/push delivery, 2FA/biometrics, direct authenticated change-password endpoint, server-side JWT revocation, full dark mode, standalone store publication.

## 3. Environment
- **Mobile:** Expo `58.1.5`, React Native `0.88.2`, React `19.3.0`, TypeScript `6.0.3`, Expo Go LAN `exp://192.168.1.9:8081`.
- **Authoritative Backend:** Node `v24.13.0`, Express API on `http://192.168.1.9:5000`, MongoDB Atlas `autocare360` (`readyState: 1`).
- **Authoritative Web Frontend:** Vite on `http://192.168.1.9:5173` (`VITE_API_BASE_URL=http://192.168.1.9:5000/api`, exact-origin CORS verified).
- **Duplicate Mobile Backend:** Explicitly excluded, never started or modified.

## 4. User Roles
1. Unauthenticated / Recovery User
2. Vehicle Owner (`owner` — Owner A & Owner B for cross-account isolation)
3. Verified Garage (`garage`, `status: active` — Garage A & Garage B)
4. Pending / Rejected Garage (`garage`, `status: pending`)
5. Suspended Account (`status: suspended`)
6. System Administrator (`admin`)

## 5. Testing Methods & Evidence Separation
1. **Mocked Automated Unit & Contract Tests:** 13 suites (`mobile/tests/*.test.ts`) verifying service contracts, security guards, race conditions, CSV/TXT generation, QR parsing, and responsive/UI rules.
2. **Static Source & Contract Audits:** TypeScript strict check (`tsc --noEmit`), 73-screen UI/safe-area/keyboard/a11y audit, 60+ endpoint contract cross-check against authoritative Express routes, secret/logging/dummy-data scans.
3. **Live Read-Only Probes:** 16 non-mutating HTTP probes measuring live status codes, CORS headers, MongoDB connectivity, and baseline latency.
4. **Dependency Audits:** `npm audit --json` + `expo install --check`.
5. **Authenticated Live-Write E2E & Physical-Device Tests:** Gated on explicit stakeholder approval to mutate isolated QA records in `autocare360` and user-assisted execution on physical iOS/Android hardware.

## 6. Entry & Exit Criteria
- **Entry Criteria (Met):** Phases 1–6.1 complete, 0 TS errors, 112 baseline unit tests passing, 16 live read-only probes passing, `expo install --check` up to date, `0` critical dependency vulnerabilities.
- **Exit Criteria for Controlled Internal/Staging Testing:** All automated regression suites passing, 0 unresolved Critical/High mobile defects, full Phase 7 QA documentation complete, controlled QA approval & physical-device checklist ready.
- **Exit Criteria for Production Store Release:** All Functional, Security, Device, Stability, and Production Release Gates in Document 8 marked `PASS`.

## 7. Risks & Limitations
- Host Windows workstation has `1.73 GB free / 15.23 GB total` RAM (below the 4 GB minimum emulator gate) and `0` ADB devices attached; no emulator or iOS simulator execution occurred.
- Shared MongoDB Atlas `autocare360` database requires explicit user authorization before executing live-write QA tests.

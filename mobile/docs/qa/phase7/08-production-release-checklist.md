# Document 8 — Production Release Gate Checklist (Phase 7)

| Gate Category | Release Gate | Status | Evidence / Blocker & Owner |
|---|---|---|---|
| **Functional** | Owner core workflows (Vehicles, Services, Expenses, Docs, Sharing, Transfers, Health, Drafts) | **PENDING** *(Mocked/Contract PASS; Live E2E Blocked)* | 117/117 mocked/static tests & 60+ route audits PASS; awaits approved live-write QA run (Stakeholder) |
| **Functional** | Garage core workflows (Dashboard, Lookup, Maintenance Wizard, Quotes, Invoices/QR, Vault, Sharing, Audit) | **PENDING** *(Mocked/Contract PASS; Live E2E Blocked)* | Mocked & route contracts PASS; awaits approved live-write QA run (Stakeholder) |
| **Functional** | Admin core workflows (Dashboard, Users, Garage Verification, Notifications, Audit Logs) | **PENDING** *(Mocked/Contract PASS; Live E2E Blocked)* | Mocked & route contracts PASS; awaits approved live-write QA run (Stakeholder) |
| **Functional** | Bidirectional Web–Mobile synchronization | **PENDING** | Shared authoritative Backend & DB confirmed; live write-then-refresh awaits QA write approval (QA/Owner) |
| **Security** | Zero unresolved Critical application vulnerabilities | **PASS** | `npm audit` Critical `0`; Mobile runtime & auth/session/origin hardening verified |
| **Security** | No unaccepted High security risks | **BLOCKED** | 2 upstream High transitive advisories (`css-select`, `domutils` via `react-native-svg@15.16.0`) require upstream patch or formal stakeholder risk acceptance |
| **Security** | Auth, RBAC, BOLA, SecureStore, Private Docs, Deep-Link & Session Race protections | **PASS** *(Mobile/Mocked + Read-Only Backend)* / **PENDING** *(Live Cross-Account)* | Verified in `authSession`, `phase6SecurityHardening`, `phase7E2eContracts`, and backend read-only audit |
| **Security** | Production HTTPS API & Web enforcement | **PASS** *(Code)* / **BLOCKED** *(Domains)* | `config.ts` enforces HTTPS & fails fast; official production domains not yet supplied (Stakeholder/Infra) |
| **Security** | No secrets embedded in Mobile bundles | **PASS** | `0` tracked secrets; 6 obsolete empty `EXPO_PUBLIC_DEV_*` vars removed from local `.env` |
| **Device** | Physical iOS & Android testing (Safe area, Keyboard, Back, Dark mode, Accessibility, Font scaling) | **BLOCKED** | No physical device attached & host RAM `1.73 GB < 4 GB`; awaits user-assisted device pass on `exp://192.168.1.9:8081` |
| **Device** | Native hardware testing (Camera QR, Image/Doc pickers, Auth preview, CSV/TXT/QR PNG share) | **BLOCKED** | Source-verified; requires physical iPhone & Android execution |
| **Stability** | Error Boundary, network recovery, duplicate-submit protection, full regression suite | **PASS** *(Automated)* / **PENDING** *(Runtime Profiling)* | `AppErrorBoundary`, single-flight submitters, 0 auto-retry on POST, `117/117 PASS`, `tsc` 0 errors; device profiling pending |
| **Production** | Official HTTPS API & Web domains | **BLOCKED** | Not yet supplied (Stakeholder/Infra) |
| **Production** | Android `package` / `versionCode` & iOS `bundleIdentifier` / `buildNumber` | **BLOCKED** | Not yet approved/added to `app.json` (Stakeholder) |
| **Production** | EAS project ID, signing keystores / Apple Developer credentials & standalone APK/AAB/IPA smoke tests | **BLOCKED** | Draft `eas.json` ready; requires org accounts, credentials, and explicit build approval |
| **Production** | Production backend security, MongoDB Atlas backups/allowlist, official SMTP, monitoring | **BLOCKED** | Local dev backend verified read-only; production cloud infra & optional logout revocation/Redis rate-limiter pending (DevOps) |
| **Production** | Privacy Policy, Terms, Data Safety / App Privacy disclosures & Account Deletion workflow | **BLOCKED** | Requires legal/organizational approval before Play Store / App Store submission |

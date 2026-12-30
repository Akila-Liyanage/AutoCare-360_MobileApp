# Document 5 — Security Verification Report (Phase 7)

> Reference guidance: OWASP MASVS / MASTG & OWASP API Security Top 10. This report documents verified source-level, mocked behavioral, dependency, and read-only live checks — **not** a formal penetration test or OWASP certification.

## 1. Authentication & Session Controls
- **JWT Handling:** Signature verification, `suspended` (`403`), `pending` garage (`403`), role RBAC (`authorize`), and password-reset `tokenVersion` invalidation are enforced server-side (`Backend/src/middlewares/authMiddleware.js`). Client-side JWT `exp` decoding is used only as an untrusted startup hint.
- **Remember Device & SecureStore:** Persists to `expo-secure-store` only when Remember Device is checked; memory-only otherwise. Legacy plaintext `AsyncStorage` keys are migrated once and deleted.
- **Race Protection:** `createSessionEpochGuard()` in `AuthContext.tsx` discards late post-logout / post-switch responses; `apiClient.ts` ignores stale `401` responses from superseded tokens so Account A cannot log out Account B.

## 2. Role & Object-Level Authorization (BOLA)
- Mobile isolates `AuthStack` from `owner`, active `garage`, pending `garage`, and `admin` navigators (keyed by `${user.id}:${user.role}`).
- Read-only inspection of `documentController.js`, `shareLinkController.js`, `expenseController.js`, and `authMiddleware.js` confirmed server-side `ownerId`, `requireActiveGarage`, `authorize('admin')`, and `service_record` `403` protections.
- Mocked cross-role and BOLA negative tests pass (`phase7E2eContracts.test.ts`, `sharingIntegration.test.ts`, `phase4Parity.test.ts`). Live cross-account write probes require isolated QA account approval.

## 3. Network, URL & Deep-Link Security
- `config.ts` strictly enforces HTTPS and public hosts for `production` and `preview` builds, blocks release-bundle (`__DEV__ === false`) downgrade via `EXPO_PUBLIC_APP_ENV=development`, rejects embedded credentials (`user:pass@`), query strings, fragments, and raw/percent-encoded (`%2e%2e`) path traversal.
- `apiClient.ts` blocks attaching `Authorization: Bearer` headers to untrusted external origins (`isTrustedApiUrl`).
- `qr.ts` strictly requires 64-hex opaque tokens and rejects `javascript:`, `data:`, `file:`, arbitrary URLs, and oversized payloads.
- Exact-origin CORS verified live (`Access-Control-Allow-Origin: http://192.168.1.9:5173`).

## 4. Sensitive Data, Sharing & Document Protection
- **Secrets:** `0` secrets in tracked `mobile/` files; 6 obsolete empty `EXPO_PUBLIC_DEV_*` variables removed from local `mobile/.env`.
- **Logging:** Only `2` `console.warn` calls in entire mobile app, both `__DEV__`-only and sanitized (`sanitizeDiagnosticMessage` redacts Bearer tokens, JWTs, 64-hex tokens, passwords, OTPs).
- **Documents & Exports:** `DocumentPreviewModal` checks `isTrustedApiUrl` before authenticated download and deletes cached files in `Paths.cache` on close, swap, unmount, or late completion after logout. `csvExport.ts` mitigates OWASP CSV formula injection and deletes temp files in `finally`.
- **Protected Sharing:** `ProtectedPassportViewerScreen` clears cached private state on error/switch and guards out-of-order responses with `loadSeqRef`.

## 5. Dependency Security Status (Fresh `npm audit`)
- **Critical:** `0` (resolved `cross-spawn` safely).
- **High:** `2` (`css-select`, `domutils` via `react-native-svg@15.16.0` — low runtime exploitability; automated fix would break RN 0.88 by downgrading to `react-native-svg@10.0.0`).
- **Moderate:** `6` (`css-what`, `react-native-svg`, `react-native-qrcode-svg`, plus CLI/build-only `minimatch`, `@expo/fingerprint`, `expo` — automated fix would break SDK 58 by downgrading to `expo@52.0.49`).

## 6. Remaining Backend & Infrastructure Risks (Out of Mobile Scope)
1. No server-side `/api/auth/logout` JWT revocation list (stateless `7d` JWTs expire naturally unless password reset bumps `tokenVersion`).
2. `authMiddleware.js:55` returns raw `error.message` in `401` JSON body.
3. In-memory `rateLimitMiddleware.js` needs Redis/shared store for multi-instance production deployments.
4. Standalone production builds need verified Android `allowBackup: false`, `usesCleartextTraffic: false`, and iOS ATS checks.

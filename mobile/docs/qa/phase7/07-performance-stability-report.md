# Document 7 — Performance & Stability Report (Phase 7)

## 1. Actual Measured Live Read-Only Network Latency Samples (`192.168.1.9`, 2026-12-30)
*(Single-sample non-destructive HTTP timing measured from host against running local Backend, Vite, and Metro processes — NOT load testing and NOT mobile device cold-start profiling.)*

| Endpoint / Service | HTTP Status | Measured Latency |
|---|---:|---:|
| Backend Localhost Health (`http://localhost:5000/`) | 200 | 72 ms |
| Backend LAN Health (`http://192.168.1.9:5000/`) | 200 | 20 ms |
| Web Frontend Localhost (`http://localhost:5173/`) | 200 | 2058 ms *(initial Vite cold request)* |
| Web Frontend LAN (`http://192.168.1.9:5173/`) | 200 | 18 ms *(warm)* |
| Web Share Viewer Route (`/shared/vehicle/...`) | 200 | 22 ms |
| Expo Metro Bundler (`/status`) | 200 | 23 ms |
| Protected API 401 Gates (`/api/auth/me` .. `/api/admin/stats`) | 401 | 1–15 ms |
| Invalid Public Share Token (`/api/share-links/public/<64-zeros>`) | 404 | 104 ms *(includes MongoDB Atlas lookup)* |

## 2. Source-Level Performance & Resource Optimizations Implemented
- **Startup & Deduplication:** `App.tsx` pre-warms owner vehicles once per `user.id` session; `OwnerHomeScreen` reuses that state with `0` extra network calls; data screens separate `isInitialLoading` from `isRefreshing` to preserve visible content on refresh.
- **Request Cancellation & Timeouts:** `apiClient.ts` enforces 10s `AbortController` timeout + optional caller `AbortSignal` with `clearTimeout` and `removeEventListener` cleanup in `finally`.
- **Resource & Cache Cleanup:** `DocumentPreviewModal` deletes cached private files in `Paths.cache` on close/swap/unmount/late download; `csvExport.ts` deletes temp `.csv`/`.txt` files in `finally`; all audited timers (`unlockTimerRef`, `focusTimer`, cooldown `setInterval`) and native listeners (`BackHandler`, `AppState`) clean up properly.

## 3. Stability & Crash-Handling Verification
- **React Error Boundary:** `AppErrorBoundary.tsx` wraps `AuthProvider` / `RootNavigator` in `App.tsx`, catches synchronous render errors, displays branded fallback UI with sanitized dev-only diagnostics, and avoids auto-retrying failed writes or forcing logout.
- **Network Recovery:** Transient `503` / `NETWORK` / `TIMEOUT` failures normalize via `ApiError`, preserve valid session tokens, and never auto-retry non-idempotent POST writes (`phase7E2eContracts.test.ts`).

## 4. Unmeasured Runtime Metrics (Requires Physical Device)
- Cold-start & warm-start durations on iOS/Android.
- JS/UI thread FPS and frame drops on 200+ item lists.
- Peak mobile memory usage during repeated camera QR scans and PDF/image previews.
- Physical Wi-Fi drop/reconnect recovery behavior.

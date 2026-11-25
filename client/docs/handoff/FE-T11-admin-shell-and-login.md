# FE-T11: Admin shell and login

Purpose: the owner logs in at `/admin/login`, the token is kept under `vss_admin_token`, a route guard protects `/admin/*`, and a phone-friendly shell holds the admin pages.

## What was built

- `client/src/lib/adminToken.ts` (+ test): `getAdminToken`, `setAdminToken`, `clearAdminToken`, `tokenExpiry`, `isExpired`, `ADMIN_TOKEN_KEY`, `ADMIN_LOGOUT_EVENT`
- `client/src/lib/useDocumentTitle.ts`
- `client/src/context/AdminAuthContext.tsx`: `AdminAuthProvider`, `useAdminAuth()` (`isSignedIn`, `sessionEnded`, `signIn`, `signOut`)
- `client/src/features/admin/loginForm.ts` (+ test), `queries.ts` (`useAdminLogin`), `nav.ts` (`ADMIN_NAV`)
- `client/src/components/admin/RequireAdmin.tsx`, `AdminLayout.tsx`
- `client/src/pages/admin/AdminLogin.tsx`, `AdminHome.tsx`, `AdminPlaceholder.tsx` (temporary pages and `AdminNotFound`)
- `client/src/mocks/handlers/admin.ts` (if it was missing)
- `client/src/lib/api.ts`: uses `getAdminToken()` and signs the owner out on a refused token

## How other parts use it

- To build an admin page (FE-T12 to FE-T15): replace its `AdminPlaceholder` route in `App.tsx` with the real page. Call `useDocumentTitle("Orders")` at the top of the page. Do not add a login check inside the page: `RequireAdmin` already guards it.
- Admin requests go through `apiFetch`. It adds the token and handles a refused token. Admin queries should **not retry on 401** (set `retry` to return false for an `ApiError` with status 401).
- To sign out from code: `const { signOut } = useAdminAuth();`.

```tsx
const { isSignedIn, signOut } = useAdminAuth();
```

## How to test it

`cd client && npm run test`, then follow the FE-T11 checklist in the browser with `VITE_USE_MOCKS="true"`. Mock login: `admin@vsshair.test` / `Password123!`.

## Assumptions and known limitations

- The guard is a convenience. BE-T6 must check the token on every `/admin/*` route.
- The token is in `localStorage` (a locked decision). Any XSS would expose it. Mitigations: short `JWT_EXPIRES_IN`, helmet on the server, no `dangerouslySetInnerHTML`.
- The client reads `exp` from the token only for comfort. A token without a readable `exp` is trusted until the server answers `401`.
- BE-T6 must answer `401` with code `UNAUTHORIZED` for both a wrong email and a wrong password, with the same message.
- No "forgot password" on the site. The owner account is created by the seed script. Password reset is written in the owner guide (IN-T5) (Q44).
- The mock login token is a fake, unsigned JWT with an `exp`.

## Related tasks

- [FE-T10 Booking confirmation and manage page](./FE-T10-booking-confirmation-and-manage.md)
- [FE-T12 Admin orders and bookings](./FE-T12-admin-orders-and-bookings.md)
- [BE-T6 Admin auth, orders and bookings](./BE-T6-admin-auth-orders-bookings.md)
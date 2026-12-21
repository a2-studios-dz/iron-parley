# v1.3.1 UI QA - the account entry on phones

Proof captured with `screenshots.mjs` against the dev/preview web build using
real viewport emulation in Edge over CDP. `measurements.json` holds every
measurement; `allPassed` is `true`.

## Root cause (before the fix)

- The only sign-in UI was `CloudSavePanel`, rendered only inside
  `SettingsModal` (`src/screens/MainMenu.tsx:1648` before this release).
- The Settings panel is a fixed `780x690` `ModalShell` with `overflow-hidden`
  and a non-scrolling body grid, while the right column stacked quick rules,
  difficulty, server URL and Cloud Save. On phone landscape the Cloud Save
  block sat on the modal's bottom edge and the form below it was clipped.
- On phone landscape the in-ledger Settings icon is hidden
  (`src/index.css`, `.ledger-icon-actions { display: none }`), so Settings was
  itself one tap deeper.
- `Pvp.tsx` told signed-out users to "Sign in with a username from Settings"
  with no button (a dead end), and the main menu had no account entry.

## Fix

- New shared `AuthEntry` (`src/components/AuthEntry.tsx`) with an inline guest
  / signed-in state and a scrollable `AuthDialog` rendered in the stage plane.
- Top bar of the main menu (`menu-auth`), the Duelling Table lobby and the
  Friends signed-out block all use it; Friends opens from the menu when signed
  in.
- Settings body scrolls and Cloud Save is the first block in its column.
- EN/FR strings; the entry and dialog controls are at least 44 screen px tall
  at every tested size.

## Screenshots and measurements

| Screen | Viewport | Entry height (screen px) | Result |
| --- | --- | --- | --- |
| Guest menu | 2400x1080 | 57.1 | visible, inside viewport, hit-testable, no overlap |
| Guest menu | 915x412 | 52.3 | visible, inside viewport, hit-testable, no overlap |
| Guest menu | 800x360 | 45.7 | visible, inside viewport, hit-testable, no overlap |
| Account dialog | 2400x1080 | fields/submit 62.9 | dialog inside viewport, no clipping |
| Account dialog | 915x412 | fields/submit 52.3 | dialog inside viewport, no clipping |
| Account dialog | 800x360 | fields/submit 45.7 | dialog inside viewport, no clipping |
| Friends, signed out | 2400x1080 | 57.1 | SIGN IN / SIGN UP shown, not a dead end |
| Friends, signed out | 915x412 | 52.3 | SIGN IN / SIGN UP shown |
| Friends, signed out | 800x360 | 45.7 | SIGN IN / SIGN UP shown |

Files: `menu-guest-<viewport>.png`, `auth-dialog-<viewport>.png`,
`friends-signed-out-<viewport>.png`, `menu-signed-in-800x360.png`,
`friends-signed-in-800x360.png`.

## UI flow (throwaway account)

Driven through the real UI on the public backend: sign up in the dialog ->
menu shows `QA Parley mxxrx17n` + `qa-parley-mxxrx17n#6150` + Friends + Sign out
-> Sign out -> Sign in again -> Friends opens from the menu. The throwaway
password is generated in memory and never printed or stored.

## Owner account check (no owner login)

From the throwaway session, a friend search for `aymen-aouni#9161` on the public
server returned `{ displayName: "Aymen aouni", publicId: "aymen-aouni#9161" }`,
so the account exists. The 39/39 unlock count cannot be read without owner
credentials and was not checked; no owner login was attempted.

## Run

```powershell
npm run dev -- --port 5173
node docs/qa/v1.3.1/screenshots.mjs
```

Set `QA_ONLY=800x360` to capture one viewport, or `QA_BACKEND` to point at a
local server.

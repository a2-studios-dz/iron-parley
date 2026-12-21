# v1.4.0 UI QA - sign in first, and a keyboard that cannot shrink the form

Proof captured with `screenshots.mjs` against the dev web build using real
viewport emulation in Edge over CDP. `measurements.json` holds every
measurement; `allPassed` is `true`.

## Root causes

1. **No launch gate.** The menu was the first screen; the account controls
   were only a top-bar entry, so a signed-out player landed in the menu.
2. **The form shrank with the keyboard.** `AuthDialog` was rendered inside the
   scaled stage. `Stage` scales by `min(vw, vh) / 756`, so when the on-screen
   keyboard reduced the viewport height, the stage scale (and with it every
   font, field and button in the dialog) shrank. `position: fixed` did not
   escape it because a transformed ancestor becomes the containing block.
3. **Android resize handling.** The activity had no explicit
   `windowSoftInputMode`, and the app is edge-to-edge
   (`decorFitsSystemWindows = false`), so the IME inset was not applied to the
   WebView.

## Fix

- New launch `AuthGate` (`src/components/AuthGate.tsx`) rendered before the
  menu. It reuses the shared `AuthForm` from `AuthEntry.tsx`.
- `AuthGate` and `AuthDialog` are portalled to `document.body` and sized in
  fixed pixels (`620px` gate, `600px` dialog, 44px+ fields). Only the overlay
  scrolls; nothing is sized from `vh`/`dvh` except the panel's `max-height`
  cap.
- `android:windowSoftInputMode="adjustResize"`, an IME-inset bottom padding on
  the WebView in `MainActivity`, and
  `interactive-widget=resizes-content` in the viewport meta.

## Persistence choice

The guest choice is stored in **sessionStorage**
(`iron-parley-guest-continue-v1`). It survives a reload in the same tab or
WebView but is gone on a fresh launch, so it can never bypass the gate on the
next start. A registered session is stored in localStorage by the cloud
session and skips the gate immediately.

## Measurements

Keyboard-open is simulated by reducing the emulated viewport height. No
physical phone is claimed.

| Viewport | Keyboard height | Panel width | Username field | Submit | Result |
| --- | --- | --- | --- | --- | --- |
| 2400x1080 | 700 | 620 -> 620 | 44px, same font | 44px, reachable | PASS |
| 915x412 | 240 | 620 -> 620 | 96px, same font | 96px, reachable | PASS |
| 800x360 | 200 | 620 -> 620 | 96px, same font | 96px, reachable | PASS |

The panel width, field height and font size are identical before and after the
keyboard simulation at every viewport (`keptSize: true`). The in-menu dialog
shows the same result (600 -> 600).

Also verified per viewport: a registered session skips the gate, the guest
choice survives a reload, and a fresh launch (empty sessionStorage) shows the
gate again.

## Files

- `auth-gate-<viewport>.png` - launch gate, normal viewport
- `auth-gate-keyboard-<viewport>.png` - keyboard-open simulation, focused field
- `auth-gate-keyboard-submit-<viewport>.png` - after scrolling, submit reachable
- `menu-guest-<viewport>.png`, `menu-signed-in-skip-<viewport>.png`
- `auth-dialog-<viewport>.png`, `auth-dialog-keyboard-<viewport>.png`

## Run

```powershell
npm run dev -- --port 5173
node docs/qa/v1.4.0/screenshots.mjs
```

Set `QA_ONLY=800x360` to capture one viewport.

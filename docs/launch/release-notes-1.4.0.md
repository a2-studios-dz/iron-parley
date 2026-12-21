# Iron Parley 1.4.0 - Sign in first, and a form the keyboard cannot shrink

## The two phone fixes

- **Sign in / sign up comes first.** Launching the game opens the account gate
  before the menu: big Sign up and Sign in tabs, the username and password
  fields, and the submit button. If this device already holds a registered
  session you go straight to the menu. "Continue as guest" is a small
  secondary link, and the guest choice is remembered only for the current
  session (`sessionStorage`) - it never bypasses the gate on a fresh launch.
- **Typing no longer shrinks the window.** The account panel used to live
  inside the scaled game stage, whose scale follows the smaller viewport axis;
  when the on-screen keyboard reduced the height, the whole form shrank. The
  gate and dialog now render outside the stage in fixed pixel sizes. The
  keyboard shrinks the overlay, which scrolls, so the panel stays readable and
  the focused field plus submit stay reachable. Android uses
  `adjustResize` with IME insets and `interactive-widget=resizes-content`.

## Accounts

- The owner account `Aymen aouni` (`aymen-aouni#9161`) is renamed on boot to
  `limitless` (`limitless#1`). The password hash is untouched: the existing
  password still signs in.
- `limitless#1` and `moon#2` are reserved identities with a server-side 39/39
  champion grant. Registering a reserved name requires the server's
  `RESERVED_CLAIM_SECRET`, so a stranger can never take it after deploy.

## Everything else

- Friend search resolves both the username and the public `name#n` ID.
- Version 1.4.0 everywhere (`package.json` is the single source); Android
  `versionName 1.4.0`, `versionCode 14000`.

## Download

| Platform | File |
| --- | --- |
| Windows 10/11 x64 | `IronParley-1.4.0.exe` (portable) |
| Android 8.0+ | `IronParley-1.4.0.apk` (sideload, signed release) |
| Any | `SHA256SUMS.txt` |

Verify with `certutil -hashfile IronParley-1.4.0.exe SHA256` on Windows.

# Iron Parley 1.4.1 - Reserved names are first-come, no secret

## The fix

- **`limitless` and `moon` can be registered from the app again.** The
  `RESERVED_CLAIM_SECRET` requirement is removed: no secret header, form field
  or environment variable is needed. The first registration takes the name; the
  short simultaneous-registration window is accepted.
- **The fixed identities stay.** `limitless` registers as `limitless#1` and
  `moon` as `moon#2`, each with all 39 champions granted server-side on
  registration. Once taken they are locked normally: a duplicate registration
  is rejected and the owner signs in with a normal login.
- **Nothing else is required on the server.** It runs with only
  `OWNER_USERNAME=limitless` set, or without it. The owner rename boot
  migration is unchanged, safe and idempotent.

## Everything else

- The loading-screen auth gate and the keyboard-shrink fix from 1.4.0 are
  unchanged.
- Version 1.4.1 everywhere (`package.json` is the single source); Android
  `versionName 1.4.1`, `versionCode 14100`.

## Download

| Platform | File |
| --- | --- |
| Windows 10/11 x64 | `IronParley-1.4.1.exe` (portable) |
| Android 8.0+ | `IronParley-1.4.1.apk` (sideload, signed release) |
| Any | `SHA256SUMS.txt` |

Verify with `certutil -hashfile IronParley-1.4.1.exe SHA256` on Windows.

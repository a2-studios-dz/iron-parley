# Iron Parley 1.3.1 - Sign in / Sign up is visible on the phone

## What was wrong

The only sign-in form lived at the bottom of **Settings > Cloud Save**. On a
phone in landscape the Settings panel is a fixed 780x690 stage box with
`overflow-hidden` and no scrolling body, so the Cloud Save block - and the whole
form under it - was clipped off the bottom edge. The main menu had no account
entry at all, and the Friends screen just said to sign in from Settings.

## What changed

- **Main-menu top bar.** A large, high-contrast **SIGN IN / SIGN UP** button
  next to a clear **Guest** label, in English and French. It is never clipped or
  overlapped at 2400x1080, 915x412 or 800x360, and its touch target is at least
  44 screen px at every tested size. The chapter standard moves below it on
  phone landscape instead of shrinking the menu cards.
- **Duelling Table and Friends.** The same entry sits on the lobby, and the
  Friends screen's signed-out state offers SIGN IN / SIGN UP instead of a dead
  end. Friends opens directly from the menu entry when signed in.
- **Signed-in bar.** Username, public `name#1234` ID, Friends and a visible
  Sign out.
- **Settings fixed too.** The Settings body scrolls, Cloud Save is the first
  block in its column, and the shared dialog has EN/FR strings with 44px+
  controls.

## Notes

- **Persistence caveat.** Accounts are stored in SQLite on Render's ephemeral
  filesystem until `DATABASE_URL` points at durable Postgres. A deploy or
  restart can wipe accounts; local progress is never affected.
- **No physical-device claim.** The UI was verified with real browser viewport
  emulation at phone-landscape sizes; this release does not claim testing on a
  physical phone.
- PvE, campaign, draft and the run remain fully playable offline.

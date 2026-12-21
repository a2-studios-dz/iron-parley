# Iron Parley 1.3.0 - Accounts, friends and a bigger table

## The table, larger

- **Warband cards on the main menu are about twice as large**, using the empty
  right-hand space of the table.
- **The Compendium** is a seven-across grid with breathing gaps, smooth
  scrolling and readable name, HP, ATK and lock price on every card.
- **The battle board** uses 150x200 champions spread across the full war table,
  with larger touch targets on phones and no clipping at 2400x1080 or 915x412.
- **The Duelling Table** now opens on three big choices - Play Online, Private
  Room, Friends - with a simple battlefield picker and a connection, queue and
  room status that is always visible.

## Accounts, without an email

Sign up or sign in with a username and a password. Usernames ignore case and
extra spaces, and each account has a public ID such as `aymen-aouni#1234`.
Passwords are hashed on the server with scrypt and a per-user salt; nothing is
stored or logged in plain text. Guests keep playing offline and signing in never
wipes local progress.

## Friends and invitations

Add a friend by username or full ID, accept or decline requests, and see who is
online. Invite an online friend into your private room: the invite is stored on
the server with a five-minute lifetime, so it is still there after the app was
backgrounded or the connection dropped.

## Private rooms that wait for you

Leaving the app to send the room code no longer closes the room. The server
keeps the code and your seat for at least five minutes, and your device resumes
the same room, code and seat with a reconnect token. The waiting screen shows
waiting, reconnecting and opponent-joined states, plus a large **Copy Code**
button.

## Languages

English and French remain. The Arabic locale, its dictionary and the RTL layout
rules were removed; a device that still has `ar` saved is migrated to English.

## Notes

- Accounts and friends need the 1.3.0 server. The public server must be
  deployed and `OWNER_USERNAME` set before online accounts work there.
- On Render's free plan without `DATABASE_URL`, data is stored in SQLite on the
  ephemeral filesystem: a restart or deploy can wipe accounts. Set
  `DATABASE_URL` for durable data.
- PvE, campaign, draft and the run remain fully playable offline.

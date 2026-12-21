# v1.3.0 UI QA

Proof captured with `screenshots.mjs` against the production web build
(`vite preview`, 127.0.0.1:4173) using real viewport emulation in Edge over CDP.
Every screenshot passes the stage-fills-viewport and non-black-edge checks in
`measurements.json`.

| Screen | Viewport | Measurement |
| --- | --- | --- |
| Menu warband | 2400x1080 | card 150x200 design = 214x286 px, rotated bounding box 256x314 (29.1% of viewport height) |
| Menu warband | 915x412 | rotated bounding box 98x120 (29.1%) |
| Compendium | 2400x1080 | 7 cards per row, card 214x286 px, 39 champions, smooth-scroll list |
| Battle | 2400x1080 | card cell 214x286 px (26.5% of height), lowest card 897.1 px vs HUD top 917.1 px - no overlap |
| Battle | 915x412 | card cell 82x109 px (26.5%), lowest card 342.2 px vs HUD 349.9 px - no overlap |
| Duelling Table | 2400x1080 | three choices, each 486x228 px |
| Private Room | 2400x1080 | Copy Code button 600x80 px, room code 64 px, reconnect token stored |
| Friends | 2400x1080 | friend row with public ID + presence, invite banner with Accept/Decline |

The friends screenshot is seeded by `setupFriends()`: it registers two throwaway
accounts on a local 1.3.0 server, accepts a friend request and creates a duel
invite, so the list and banner are real server data, not mocked markup.

Run:

```powershell
# web preview on 4173, and optionally a local server on 8792
$env:QA_BACKEND='http://127.0.0.1:8792'
node docs/qa/v1.3.0/screenshots.mjs
```

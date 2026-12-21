# Deploy checklist (free tiers)

Aymen runs each step; no signups are performed for him.

## Database
- [ ] Create a free Neon or Supabase project
- [ ] Copy the Postgres connection string (`sslmode=require`)
- [ ] Save it as `DATABASE_URL`

## Server
- [ ] Create a free Render Web Service (or Koyeb/Fly)
- [ ] Point it at this repository
- [ ] Build: `npm install && npm run build`
- [ ] Start: `npm run server:start`
- [ ] `HOST=0.0.0.0`, leave `PORT` to the host
- [ ] Set `JWT_SECRET` to a long random string
- [ ] Set `CORS_ORIGIN` to the web app URL
- [ ] Leave `PAYMENT_PROVIDER` / `PAYMENT_API_KEY` unset (no purchases)
- [ ] Run `npm run db:migrate` once with the hosted `DATABASE_URL`
- [ ] Verify `GET /health` and `GET /ready`

## Web client
- [ ] Create a free Cloudflare Pages or Netlify site
- [ ] Build: `npm run build`, output `dist`
- [ ] Set `VITE_API_URL=https://<server-url>` at build time
- [ ] Deploy and open the game
- [ ] Check the Duelling Table connects and a guest session appears in War Ledger

## Store pages
- [ ] itch.io project (HTML or downloadable build)
- [ ] CrazyGames submission
- [ ] Upload capsule art from `docs/launch/assets/`
- [ ] Paste copy from `store-copy.md`
- [ ] Attach 1920 gameplay captures once available
- [ ] Link privacy and terms pages

## Before launch
- [ ] Backups configured (`docs/BACKUPS.md`)
- [ ] Support email set (placeholder currently)
- [ ] Playtest offline mode with the network disabled
- [ ] Playtest 360px layout on a phone
- [ ] Confirm no purchase flow exists anywhere

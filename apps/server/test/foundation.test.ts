import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import type { Champion, GameState } from '@iron-parley/engine'
import { computeAttackDamage } from '@iron-parley/engine'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'

const migrations = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
)

let app: FastifyInstance

beforeAll(async () => {
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

describe('B1 foundation', () => {
  test('health reports the service', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ ok: true, service: 'iron-parley-server' })
    // Hardening: helmet headers are present on API responses.
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-frame-options']).toBeTruthy()
    expect(res.headers['x-powered-by']).toBeUndefined()
  })

  test('ready pings Postgres', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ ok: true, db: 'up' })
  })

  test('migrations are idempotent and recorded', async () => {
    const db = await getDb()
    const ran = await migrate(db, migrations)
    expect(ran).toEqual([])
    const { rows } = await db.query<{ key: string }>('SELECT key FROM server_meta')
    expect(rows.some((r) => r.key === 'schema')).toBe(true)
  })

  test('the shared engine package runs on the server', () => {
    const attacker: Champion = {
      id: 'a',
      name: 'Attacker',
      star: 3,
      hp: 10,
      maxHp: 10,
      atk: 5,
      col: 0,
      alive: true,
      exposed: false,
      winded: false,
      guarded: false,
      cooldown: 0,
    }
    const target: Champion = { ...attacker, id: 'b', col: 0, hp: 20, maxHp: 20 }
    const state = {
      turn: 1,
      activePlayer: 'p1',
      p1: [attacker],
      p2: [target],
      graves: [],
      gameOver: false,
      winner: null,
      parleyAvailable: false,
      parleyUsed: false,
    } satisfies GameState

    // Direct Clash: 5 ATK + 1.
    expect(computeAttackDamage(state, attacker, target).damage).toBe(6)
  })
})

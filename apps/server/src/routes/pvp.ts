import type { FastifyInstance } from 'fastify'
import { PvpHub } from '../pvp/hub'
import { dbAvailable } from '../db'

export async function pvpRoutes(app: FastifyInstance): Promise<void> {
  // Without a database the hub runs purely in memory: room codes, drafts and
  // battles still work; blocks, ranked and history are skipped.
  const hub = new PvpHub(dbAvailable() ? app.db : undefined)

  app.get('/pvp/status', async () => hub.stats())

  app.get('/metrics', async () => ({
    service: 'iron-parley-server',
    uptimeSeconds: Math.round(process.uptime()),
    memory: process.memoryUsage(),
    pvp: hub.stats(),
    timestamp: new Date().toISOString(),
  }))

  app.get('/ws', { websocket: true }, (socket) => {
    hub.connect(socket)
  })
}

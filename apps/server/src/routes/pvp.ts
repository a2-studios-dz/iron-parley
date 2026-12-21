import type { FastifyInstance } from 'fastify'
import { PvpHub } from '../pvp/hub'

export async function pvpRoutes(app: FastifyInstance): Promise<void> {
  const hub = new PvpHub(app.db)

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

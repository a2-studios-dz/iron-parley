/**
 * Environment for the Iron Parley server.
 * Postgres comes from DATABASE_URL. When it is absent (local dev), the server
 * falls back to embedded WASM Postgres (PGlite) so no Docker install is needed.
 */

export interface ServerEnv {
  NODE_ENV: 'development' | 'test' | 'production'
  HOST: string
  PORT: number
  DATABASE_URL?: string
  PGLITE_DIR?: string
  SQLITE_PATH?: string
  /** Owner account name (not a secret). Empty when owner grants are off. */
  OWNER_USERNAME?: string
  CORS_ORIGIN: string
  JWT_SECRET: string
  ACCESS_TTL: string
  REFRESH_TTL_DAYS: number
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): ServerEnv {
  const nodeEnv =
    source.NODE_ENV === 'production'
      ? 'production'
      : source.NODE_ENV === 'test'
        ? 'test'
        : 'development'
  const port = Number(source.PORT ?? 8787)
  return {
    NODE_ENV: nodeEnv,
    HOST: source.HOST ?? '127.0.0.1',
    PORT: Number.isFinite(port) ? port : 8787,
    DATABASE_URL: source.DATABASE_URL || undefined,
    PGLITE_DIR: source.PGLITE_DIR || undefined,
    SQLITE_PATH: source.SQLITE_PATH || undefined,
    OWNER_USERNAME: source.OWNER_USERNAME || undefined,
    CORS_ORIGIN: source.CORS_ORIGIN ?? '*',
    JWT_SECRET: source.JWT_SECRET ?? 'iron-parley-dev-secret-do-not-ship',
    ACCESS_TTL: source.ACCESS_TTL ?? '15m',
    REFRESH_TTL_DAYS: Number(source.REFRESH_TTL_DAYS ?? 30),
  }
}

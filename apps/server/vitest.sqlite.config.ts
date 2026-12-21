import { defineConfig } from 'vitest/config'

/**
 * The same server suite against the SQLite adapter used on the Render free
 * instance (no DATABASE_URL). Postgres/PGlite remains the default run.
 */
export default defineConfig({
  test: {
    env: {
      IRON_PARLEY_DB: 'sqlite',
      SQLITE_PATH: ':memory:',
    },
  },
})

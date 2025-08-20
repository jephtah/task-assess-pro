import { Pool, type PoolClient } from 'pg'

import { env } from '@/common/utils/env-config'
import { logger } from '@/server'

let pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  statement_timeout: 30000,
  query_timeout: 30000,
})

pool.on('error', (err: Error) => {
  logger.error({ err }, '❌ Unable to connect to database')

  process.exit(-1)
})

pool.on('connect', () => {
  logger.debug('Database connection established')
})

pool.on('acquire', () => {
  logger.debug('Database connection acquired from pool')
})

pool.on('remove', () => {
  logger.debug('Database connection removed from pool')
})

export async function resetTestConnection(): Promise<void> {
  pool = new Pool({
    connectionString: env.DATABASE_URL,
  })
}

export async function getConnection(): Promise<PoolClient> {
  return pool.connect()
}

export async function closeAllConnections(): Promise<void> {
  await pool.end()
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getConnection()

  try {
    await client.query('BEGIN')
    logger.debug('Transaction started')

    const result = await callback(client)

    await client.query('COMMIT')
    logger.debug('Transaction committed')

    return result
  } catch (error) {
    await client.query('ROLLBACK')
    logger.error({ error: (error as Error).message }, 'Transaction rolled back')
    throw error
  } finally {
    await client.release()
    logger.debug('Database connection released')
  }
}

export async function withDeadlockRetry<T>(operation: () => Promise<T>, maxRetries: number = 3): Promise<T> {
  let lastError: Error

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation()
    } catch (error) {
      lastError = error as Error

      if ((error as any).code === '40P01' && attempt < maxRetries) {
        const delay = Math.min(100 * Math.pow(2, attempt - 1), 1000)
        logger.warn({ error: lastError.message, attempt, delay }, 'Deadlock detected, retrying...')
        await new Promise((resolve) => setTimeout(resolve, delay))
        continue
      }

      throw error
    }
  }

  throw lastError!
}

export const runQuery: typeof pool.query = async (...args: any[]) => {
  const start = Date.now()
  try {
    // @ts-expect-error - Pool.query accepts a variety of parameter types
    const result = await pool.query(...args)
    const duration = Date.now() - start

    // Log slow queries (>100ms)
    if (duration > 100) {
      logger.warn(
        {
          query: args[0],
          duration,
          rowCount: result.rowCount,
        },
        'Slow query detected',
      )
    }

    return result
  } catch (error) {
    const duration = Date.now() - start
    logger.error(
      {
        query: args[0],
        params: args[1],
        duration,
        error: (error as Error).message,
      },
      'Database query failed',
    )
    throw error
  }
}

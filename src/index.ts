import { env } from '@/common/utils/env-config'
import { app, logger } from '@/server'
import { closeAllConnections } from '@/common/database/client'
import { runMigrations } from '@/common/database/migrations'

async function start() {
  await runMigrations()

  const server = app.listen(env.PORT, () => {
    const { NODE_ENV, HOST, PORT } = env

    logger.info(`🚀 Server (${NODE_ENV}) running on port http://${HOST}:${PORT}`)
  })

  const onCloseSignal = () => {
    logger.info('sigint received, shutting down')

    server.close(() => {
      closeAllConnections()

      logger.info('server closed')

      process.exit()
    })

    setTimeout(() => {
      process.exit(1)
    }, 10000).unref() // Force shutdown after 10s
  }

  process.on('SIGINT', onCloseSignal)
  process.on('SIGTERM', onCloseSignal)
}

start().catch((err) => {
  logger.error({ err }, '❌ Something went wrong whilst starting server')
})

import cors from 'cors'
import bodyParser from 'body-parser'
import express, { type Express } from 'express'
import helmet from 'helmet'
import { pino } from 'pino'

import { healthCheckRouter } from '@/api/health-check/health-check.router'
import { userRouter } from '@/api/user/user.router'
import errorHandler from '@/common/middleware/error-handler.middleware'
import { rateLimiter } from '@/common/middleware/rate-limiter.middleware'
import requestLogger from '@/common/middleware/request-logger.middleware'
import { env } from '@/common/utils/env-config'
import { accountRouter } from '@/api/account/account.router'

const logger = pino({ name: 'server start' })

const app: Express = express()

// Set the application to trust the reverse proxy
app.set('trust proxy', true)

// Middlewares
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }))
app.use(helmet())
app.use(rateLimiter)
app.use(bodyParser.json())

// Request logging
app.use(requestLogger)

// API Routes
const apiRouter: express.Router = express.Router()

apiRouter.use('/health-check', healthCheckRouter)
apiRouter.use('/users', userRouter)
apiRouter.use('/accounts', accountRouter)

// API Router
app.use('/api', apiRouter)

// Error handlers
app.use(errorHandler())

export { app, logger }

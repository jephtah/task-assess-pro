import request from 'supertest'
import { StatusCodes } from 'http-status-codes'

import { app } from '@/server'
import { closeAllConnections } from '@/common/database/client'
import { runMigrations } from '@/common/database/migrations'

describe('HealthCheck', () => {
  describe('GET /api/health-check', () => {
    beforeAll(async () => {
      await runMigrations()
    })

    afterAll(async () => {
      await closeAllConnections()
    })

    it('should return a 200 response', async () => {
      const response = await request(app).get('/api/health-check').expect(StatusCodes.OK)

      expect(response.body).toMatchObject({
        success: true,
        message: 'Service is healthy',
        responseObject: null,
        statusCode: 200,
      })
    })
  })
})

import express, { type Request, type Response, type Router } from 'express'

import type { CreateUser } from '@/api/user/user.model'
import { userService } from '@/api/user/user.service'
import { handleServiceResponse } from '@/common/utils/http-handlers'

export const userRouter: Router = express.Router()

// Retrieve all users
userRouter.get('/', async (_req: Request, res: Response) => {
  const serviceResponse = await userService.findAll()

  return handleServiceResponse(serviceResponse, res)
})

// Create a new user
userRouter.post('/', async (req: Request, res: Response) => {
  const body = req.body as CreateUser
  const serviceResponse = await userService.create(body)

  return handleServiceResponse(serviceResponse, res)
})

// Retrieve a specific user
userRouter.get('/:id', async (req: Request, res: Response) => {
  const id = req.params.id as string
  const serviceResponse = await userService.findById(id)

  return handleServiceResponse(serviceResponse, res)
})

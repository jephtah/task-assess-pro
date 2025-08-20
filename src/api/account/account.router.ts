import express, { type Request, type Response, type Router } from 'express'

import type { CreateAccount, DepositRequest, WithdrawalRequest } from './account.model'
import { accountService } from './account.service'
import { handleServiceResponse } from '@/common/utils/http-handlers'

export const accountRouter: Router = express.Router()

accountRouter.get('/', async (_req: Request, res: Response) => {
  const serviceResponse = await accountService.findAll()
  handleServiceResponse(serviceResponse, res)
})

accountRouter.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params
  const serviceResponse = await accountService.findById(id)
  handleServiceResponse(serviceResponse, res)
})

accountRouter.post('/', async (req: Request, res: Response) => {
  const { name } = req.body as CreateAccount
  const serviceResponse = await accountService.createAccount({ name })
  handleServiceResponse(serviceResponse, res)
})

accountRouter.post('/:id/deposit', async (req: Request, res: Response) => {
  const { id } = req.params
  const { amountInPence } = req.body as DepositRequest

  const serviceResponse = await accountService.deposit(id, amountInPence)
  handleServiceResponse(serviceResponse, res)
})

accountRouter.post('/:id/withdraw', async (req: Request, res: Response) => {
  const { id } = req.params
  const { amountInPence } = req.body as WithdrawalRequest

  const serviceResponse = await accountService.withdraw(id, amountInPence)
  handleServiceResponse(serviceResponse, res)
})

accountRouter.get('/:id/transactions', async (req: Request, res: Response) => {
  const { id } = req.params
  const serviceResponse = await accountService.getTransactionHistory(id)
  handleServiceResponse(serviceResponse, res)
})

export default accountRouter

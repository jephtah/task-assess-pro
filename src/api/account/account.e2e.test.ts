import { StatusCodes } from 'http-status-codes'
import { AccountService } from '@/api/account/account.service'
import { AccountRepository } from '@/api/account/account.repository'
import type { Account, Transaction } from '@/api/account/account.model'

jest.mock('@/api/account/account.repository')
const MockedAccountRepository = AccountRepository as jest.MockedClass<typeof AccountRepository>

jest.mock('@/server', () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
  },
}))

describe('AccountService', () => {
  let accountService: AccountService
  let mockRepository: jest.Mocked<AccountRepository>

  const mockAccount: Account = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: 'Test Account',
    balanceInPence: 100000, // £1000.00
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  }

  const mockTransaction: Transaction = {
    id: '456e7890-e89b-12d3-a456-426614174000',
    accountId: '123e4567-e89b-12d3-a456-426614174000',
    type: 'deposit',
    amountInPence: 10000, // £100.00
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockRepository = new MockedAccountRepository() as jest.Mocked<AccountRepository>
    accountService = new AccountService(mockRepository)
  })

  describe('create', () => {
    it('should create account successfully', async () => {
      mockRepository.findByName.mockResolvedValue(null)
      mockRepository.createAccount.mockResolvedValue(mockAccount)

      const result = await accountService.createAccount({ name: 'Test Account' })

      expect(result.success).toBe(true)
      expect(result.statusCode).toBe(StatusCodes.CREATED)
      expect(result.responseObject).toEqual(mockAccount)
      expect(mockRepository.findByName).toHaveBeenCalledWith('Test Account')
      expect(mockRepository.createAccount).toHaveBeenCalledWith({ name: 'Test Account' })
    })

    it('should reject empty account name', async () => {
      const result = await accountService.createAccount({ name: '' })

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
      expect(result.message).toBe('Account name is required')
    })

    it('should reject duplicate account name', async () => {
      mockRepository.findByName.mockResolvedValue(mockAccount)

      const result = await accountService.createAccount({ name: 'Test Account' })

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.CONFLICT)
      expect(result.message).toBe('Account name already exists')
    })

    it('should handle repository errors', async () => {
      mockRepository.findByName.mockRejectedValue(new Error('Database error'))

      const result = await accountService.createAccount({ name: 'Test Account' })

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.INTERNAL_SERVER_ERROR)
    })
  })

  describe('findById', () => {
    it('should find account by ID successfully', async () => {
      mockRepository.findById.mockResolvedValue(mockAccount)

      const result = await accountService.findById('123e4567-e89b-12d3-a456-426614174000')

      expect(result.success).toBe(true)
      expect(result.responseObject).toEqual(mockAccount)
    })

    it('should return not found for non-existent account', async () => {
      mockRepository.findById.mockResolvedValue(null)

      const result = await accountService.findById('non-existent-id')

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.NOT_FOUND)
    })

    it('should reject empty ID', async () => {
      const result = await accountService.findById('')

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
    })
  })

  describe('deposit', () => {
    it('should deposit funds successfully', async () => {
      const depositResult = { account: mockAccount, transaction: mockTransaction }
      mockRepository.deposit.mockResolvedValue(depositResult)

      const result = await accountService.deposit('123e4567-e89b-12d3-a456-426614174000', 10000)

      expect(result.success).toBe(true)
      expect(result.responseObject).toEqual(depositResult)
      expect(mockRepository.deposit).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174000', 10000)
    })

    it('should reject negative deposit amount', async () => {
      const result = await accountService.deposit('123e4567-e89b-12d3-a456-426614174000', -5000)

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
      expect(result.message).toBe('Deposit amount must be greater than 0')
    })

    it('should reject zero deposit amount', async () => {
      const result = await accountService.deposit('123e4567-e89b-12d3-a456-426614174000', 0)

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
    })

    it('should handle account not found error', async () => {
      mockRepository.deposit.mockRejectedValue(new Error('Account not found'))

      const result = await accountService.deposit('non-existent-id', 10000)

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.NOT_FOUND)
    })
  })

  describe('withdraw', () => {
    it('should withdraw funds successfully', async () => {
      const withdrawResult = {
        account: { ...mockAccount, balanceInPence: 90000 },
        transaction: { ...mockTransaction, type: 'withdrawal' as const },
      }
      mockRepository.withdraw.mockResolvedValue(withdrawResult)

      const result = await accountService.withdraw('123e4567-e89b-12d3-a456-426614174000', 10000)

      expect(result.success).toBe(true)
      expect(result.responseObject).toEqual(withdrawResult)
    })

    it('should reject insufficient funds', async () => {
      mockRepository.withdraw.mockRejectedValue(new Error('Insufficient funds'))

      const result = await accountService.withdraw('123e4567-e89b-12d3-a456-426614174000', 200000)

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
      expect(result.message).toBe('Insufficient funds for withdrawal')
    })

    it('should reject negative withdrawal amount', async () => {
      const result = await accountService.withdraw('123e4567-e89b-12d3-a456-426614174000', -5000)

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.BAD_REQUEST)
    })
  })

  describe('getTransactionHistory', () => {
    it('should retrieve transaction history successfully', async () => {
      const transactions = [mockTransaction]
      mockRepository.findById.mockResolvedValue(mockAccount)
      mockRepository.getTransactionHistory.mockResolvedValue(transactions)

      const result = await accountService.getTransactionHistory('123e4567-e89b-12d3-a456-426614174000')

      expect(result.success).toBe(true)
      expect(result.responseObject).toEqual(transactions)
    })

    it('should return not found for non-existent account', async () => {
      mockRepository.findById.mockResolvedValue(null)

      const result = await accountService.getTransactionHistory('non-existent-id')

      expect(result.success).toBe(false)
      expect(result.statusCode).toBe(StatusCodes.NOT_FOUND)
    })
  })
})

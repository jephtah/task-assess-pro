import { StatusCodes } from 'http-status-codes'
import { Account, CreateAccount, Transaction } from './account.model'
import { AccountRepository } from './account.repository'
import { ServiceResponse } from '@/common/models/service-response'
import { logger } from '@/server'

const BUSINESS_RULES = {
  MAX_ACCOUNT_NAME_LENGTH: 100,
  MIN_ACCOUNT_NAME_LENGTH: 1,
  MAX_TRANSACTION_AMOUNT_IN_PENCE: 99999999, // £999,999.99
  MIN_TRANSACTION_AMOUNT_IN_PENCE: 1, // £0.01
  MAX_DAILY_TRANSACTIONS: 1000,
  MAX_TRANSACTION_HISTORY_LIMIT: 1000,
  DEFAULT_TRANSACTION_HISTORY_LIMIT: 100,
} as const

export class AccountService {
  private accountRepository: AccountRepository

  constructor(accountRepository: AccountRepository = new AccountRepository()) {
    this.accountRepository = accountRepository
  }

  async createAccount(accountData: CreateAccount): Promise<ServiceResponse<Account | null>> {
    try {
      const validationError = this.validateAccountName(accountData.name)

      if (validationError) {
        return ServiceResponse.failure(validationError, null, StatusCodes.BAD_REQUEST)
      }

      const newAccount = await this.accountRepository.createAccount({ name: accountData.name })

      return ServiceResponse.success<Account>('Account created successfully', newAccount, StatusCodes.CREATED)
    } catch (error) {
      const errorMessage = (error as Error).message

      if (errorMessage === 'Account with this name already exists') {
        return ServiceResponse.failure('Account with this name already exists', null, StatusCodes.BAD_REQUEST)
      }

      logger.error({ error: errorMessage, accountData }, 'Error creating account')

      return ServiceResponse.failure<Account | null>(
        'An error occurred while creating account, please try again',
        null,
        StatusCodes.INTERNAL_SERVER_ERROR,
      )
    }
  }

  async findAll(limit?: number, offset?: number): Promise<ServiceResponse<Account[] | null>> {
    try {
      const accounts = await this.accountRepository.findAll()

      if (!accounts || accounts.length === 0) {
        return ServiceResponse.failure('No accounts found', null, StatusCodes.NOT_FOUND)
      }

      if (limit !== undefined || offset !== undefined) {
        const startIndex = offset || 0
        const endIndex = limit ? startIndex + limit : undefined
        const paginatedAccounts = accounts.slice(startIndex, endIndex)

        return ServiceResponse.success<Account[]>('Accounts retrieved successfully', paginatedAccounts)
      }

      return ServiceResponse.success<Account[]>('Accounts fetched successfully', accounts, StatusCodes.OK)
    } catch (error) {
      const errorMessage = `Error fetching accounts: $({error as Error).message}`
      logger.error(errorMessage)

      return ServiceResponse.failure<Account[] | null>(errorMessage, null, StatusCodes.INTERNAL_SERVER_ERROR)
    }
  }

  async findById(id: string): Promise<ServiceResponse<Account | null>> {
    try {
      const validationError = this.validateAccountId(id)

      if (validationError) {
        return ServiceResponse.failure(validationError, null, StatusCodes.BAD_REQUEST)
      }

      const account = await this.accountRepository.findById(id)

      if (!account) {
        return ServiceResponse.failure('Account not found', null, StatusCodes.NOT_FOUND)
      }

      return ServiceResponse.success<Account>('Account fetched successfully', account, StatusCodes.OK)
    } catch (error) {
      logger.error({ error: (error as Error).message, id }, 'Error fetching account')

      return ServiceResponse.failure<Account | null>(
        'An error occurred while fetching account, please try again',
        null,
        StatusCodes.INTERNAL_SERVER_ERROR,
      )
    }
  }

  async deposit(
    accountId: string,
    poundsAmount: number,
  ): Promise<ServiceResponse<{ account: Account; transaction: Transaction } | null>> {
    try {
      const accountIdError = this.validateAccountId(accountId)
      if (accountIdError) {
        return ServiceResponse.failure(accountIdError, null, StatusCodes.BAD_REQUEST)
      }

      const penceAmount = Math.round(poundsAmount * 100)
      const amountError = this.validateTransactionAmountInPence(penceAmount, 'deposit')
      if (amountError) {
        return ServiceResponse.failure(amountError, null, StatusCodes.BAD_REQUEST)
      }

      const result = await this.accountRepository.deposit(accountId, penceAmount)

      return ServiceResponse.success<{ account: Account; transaction: Transaction }>(
        `Successfully deposited £${(penceAmount / 100).toFixed(2)} into account ${accountId}. New balance is £${(
          result.account.balanceInPence / 100
        ).toFixed(2)}`,
        result,
        StatusCodes.OK,
      )
    } catch (error) {
      return this.handleTransactionError((error as Error).message, 'deposit')
    }
  }

  async withdraw(
    accountId: string,
    poundsAmount: number,
  ): Promise<ServiceResponse<{ account: Account; transaction: Transaction } | null>> {
    try {
      const accountIdError = this.validateAccountId(accountId)
      if (accountIdError) {
        return ServiceResponse.failure(accountIdError, null, StatusCodes.BAD_REQUEST)
      }

      const penceAmount = Math.round(poundsAmount * 100)
      const amountError = this.validateTransactionAmountInPence(penceAmount, 'withdrawal')
      if (amountError) {
        return ServiceResponse.failure(amountError, null, StatusCodes.BAD_REQUEST)
      }

      const result = await this.accountRepository.withdraw(accountId, penceAmount)

      return ServiceResponse.success<{ account: Account; transaction: Transaction }>(
        `Successfully withdrew £${(penceAmount / 100).toFixed(2)} from account ${accountId}. New balance is £${(
          result.account.balanceInPence / 100
        ).toFixed(2)}`,
        result,
        StatusCodes.OK,
      )
    } catch (error) {
      return this.handleTransactionError((error as Error).message, 'withdrawal')
    }
  }

  async getTransactionHistory(
    accountId: string,
    limit?: number,
    offset?: number,
  ): Promise<ServiceResponse<Transaction[] | null>> {
    try {
      const accountIdError = this.validateAccountId(accountId)
      if (accountIdError) {
        return ServiceResponse.failure(accountIdError, null, StatusCodes.BAD_REQUEST)
      }

      const finalLimit = limit || BUSINESS_RULES.DEFAULT_TRANSACTION_HISTORY_LIMIT
      const finalOffset = offset || 0

      if (finalLimit < 1 || finalLimit > BUSINESS_RULES.MAX_TRANSACTION_HISTORY_LIMIT) {
        return ServiceResponse.failure(
          `Limit must be between 1 and ${BUSINESS_RULES.MAX_TRANSACTION_HISTORY_LIMIT}`,
          null,
          StatusCodes.BAD_REQUEST,
        )
      }

      if (finalOffset < 0) {
        return ServiceResponse.failure('Offset must be non-negative', null, StatusCodes.BAD_REQUEST)
      }

      const accountExists = await this.accountRepository.accountExists(accountId)
      if (!accountExists) {
        return ServiceResponse.failure('Account not found', null, StatusCodes.NOT_FOUND)
      }

      const transactions = await this.accountRepository.getTransactionHistory(accountId, finalLimit, finalOffset)

      return ServiceResponse.success<Transaction[]>('Transaction history retrieved successfully', transactions)
    } catch (error) {
      logger.error(
        { error: (error as Error).message, accountId, limit, offset },
        'Error retrieving transaction history',
      )

      return ServiceResponse.failure(
        'An error occurred whilst retrieving transaction history',
        null,
        StatusCodes.INTERNAL_SERVER_ERROR,
      )
    }
  }

  async getAccountBalance(accountId: string): Promise<ServiceResponse<{ balance: number } | null>> {
    try {
      const accountIdError = this.validateAccountId(accountId)
      if (accountIdError) {
        return ServiceResponse.failure(accountIdError, null, StatusCodes.BAD_REQUEST)
      }

      const balanceInPence = await this.accountRepository.getAccountBalance(accountId)
      if (balanceInPence === null) {
        return ServiceResponse.failure('Account not found', null, StatusCodes.NOT_FOUND)
      }

      return ServiceResponse.success('Account balance retrieved successfully', {
        balance: balanceInPence / 100,
      })
    } catch (error) {
      logger.error({ error: (error as Error).message, accountId }, 'Error retrieving account balance')

      return ServiceResponse.failure(
        'An error occurred whilst retrieving account balance',
        null,
        StatusCodes.INTERNAL_SERVER_ERROR,
      )
    }
  }

  private validateAccountName(name: string | undefined | null): string | null {
    if (!name) return 'Account name is required'

    const trimmed = name.trim()
    if (trimmed.length < BUSINESS_RULES.MIN_ACCOUNT_NAME_LENGTH) return 'Account name cannot be empty'
    if (trimmed.length > BUSINESS_RULES.MAX_ACCOUNT_NAME_LENGTH)
      return `Account name cannot exceed ${BUSINESS_RULES.MAX_ACCOUNT_NAME_LENGTH} characters`
    if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmed))
      return 'Account name can only contain letters, numbers, spaces, hyphens, and underscores'

    return null
  }

  private validateAccountId(id: string | undefined | null): string | null {
    if (!id) return 'Account ID is required'
    if (typeof id !== 'string') return 'Account ID must be a string'

    const trimmed = id.trim()
    if (!trimmed) return 'Account ID cannot be empty'
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed))
      return 'Invalid account ID format'

    return null
  }

  private validateTransactionAmountInPence(amountInPence: number, operation: 'deposit' | 'withdrawal'): string | null {
    if (!Number.isInteger(amountInPence)) return `${operation} amount must be an integer`
    if (amountInPence < BUSINESS_RULES.MIN_TRANSACTION_AMOUNT_IN_PENCE)
      return `${operation} amount must be at least £0.01`
    if (amountInPence > BUSINESS_RULES.MAX_TRANSACTION_AMOUNT_IN_PENCE)
      return `${operation} amount cannot exceed £999,999.99`

    return null
  }

  private handleTransactionError(errorMessage: string, operation: 'deposit' | 'withdrawal'): ServiceResponse<null> {
    if (errorMessage === 'Account not found') {
      return ServiceResponse.failure(errorMessage, null, StatusCodes.NOT_FOUND)
    }

    if (errorMessage.includes('Insufficient funds')) {
      return ServiceResponse.failure(errorMessage, null, StatusCodes.BAD_REQUEST)
    }

    if (errorMessage.includes('Invalid account ID format')) {
      return ServiceResponse.failure(errorMessage, null, StatusCodes.BAD_REQUEST)
    }

    if (errorMessage.includes('Amount')) {
      return ServiceResponse.failure(errorMessage, null, StatusCodes.BAD_REQUEST)
    }

    if (errorMessage.includes('exceed maximum account balance')) {
      return ServiceResponse.failure(errorMessage, null, StatusCodes.BAD_REQUEST)
    }

    logger.error({ error: errorMessage, operation }, `Error processing ${operation}`)

    return ServiceResponse.failure(
      `An error occurred whilst processing ${operation}`,
      null,
      StatusCodes.INTERNAL_SERVER_ERROR,
    )
  }
}

export const accountService = new AccountService()

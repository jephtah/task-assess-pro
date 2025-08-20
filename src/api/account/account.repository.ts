import { runQuery, withDeadlockRetry, withTransaction } from '@/common/database/client'
import { logger } from '@/server'
import type { PoolClient } from 'pg'
import { Account, CreateAccount, CreateTransaction, Transaction } from './account.model'
import type { IAccountRepository } from './interfaces/account.interface'

export class AccountRepository implements IAccountRepository {
  async createAccount(account: CreateAccount): Promise<Account> {
    try {
      const result = await runQuery(
        `INSERT INTO accounts (name, balance_in_pence) 
         VALUES($1, 0) 
         RETURNING id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt"`,
        [account.name.trim()],
      )

      if (result.rows.length === 0) {
        throw new Error('Failed to create account')
      }

      return result.rows[0] as Account
    } catch (error) {
      if ((error as any).code === '23505') {
        throw new Error('Account with this name already exists')
      }

      logger.error({ error: (error as Error).message, accountName: account.name }, 'Failed to create account')
      throw new Error('Failed to create account')
    }
  }

  async findAll(): Promise<Account[]> {
    try {
      const result = await runQuery(
        `SELECT id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt" FROM accounts
        ORDER BY "createdAt" DESC, id DESC`,
        [],
      )

      if (result.rows.length === 0) {
        return []
      }

      return result.rows as Account[]
    } catch (error) {
      logger.error({ error: (error as Error).message }, 'Failed to fetch accounts')
      throw new Error('Database error occurred while retrieving accounts')
    }
  }

  async findById(id: string): Promise<Account | null> {
    try {
      const result = await runQuery(
        `SELECT id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt" FROM accounts WHERE id = $1`,
        [id],
      )

      if (result.rows.length === 0) {
        return null
      }

      return result.rows[0] as Account
    } catch (error) {
      logger.error({ error: (error as Error).message, accountId: id }, 'Failed to fetch account by ID')
      throw new Error('Database error occurred while retrieving account')
    }
  }

  async findByName(name: string): Promise<Account | null> {
    try {
      const result = await runQuery(
        `SELECT id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt" FROM accounts WHERE name = $1`,
        [name.trim()],
      )

      if (result.rows.length === 0) {
        return null
      }

      return result.rows[0] as Account
    } catch (error) {
      logger.error({ error: (error as Error).message, accountName: name }, 'Failed to fetch account by name')
      throw new Error('Database error occurred while retrieving account')
    }
  }

  private async updateBalanceWithinTransaction(
    client: PoolClient,
    id: string,
    newBalanceInPence: number,
  ): Promise<Account> {
    const result = await client.query(
      `UPDATE accounts
        SET balance_in_pence = $2, "updatedAt" = NOW()
        WHERE id = $1
        RETURNING id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt"`,
      [id, newBalanceInPence],
    )

    if (result.rows.length === 0) {
      throw new Error('Account not found or update failed')
    }

    return result.rows[0] as Account
  }

  private async createTransactionWithinTransaction(
    client: PoolClient,
    transaction: CreateTransaction,
  ): Promise<Transaction> {
    const result = await client.query(
      `INSERT INTO transactions (account_id, type, amount_in_pence) 
      VALUES ($1, $2, $3) 
      RETURNING id, account_id as "accountId", type, amount_in_pence AS "amountInPence", "createdAt", "updatedAt"`,
      [transaction.accountId, transaction.type, transaction.amountInPence],
    )

    if (result.rows.length === 0) {
      throw new Error('Failed to create transaction')
    }

    return result.rows[0] as Transaction
  }

  async createTransaction(transaction: CreateTransaction, client?: PoolClient): Promise<Transaction> {
    if (client) {
      const result = await client.query(
        `INSERT INTO transactions (account_id, type, amount_in_pence) 
            VALUES ($1, $2, $3) 
            RETURNING id, account_id as "accountId", type, amount_in_pence AS "amountInPence", "createdAt", "updatedAt"`,
        [transaction.accountId, transaction.type, transaction.amountInPence],
      )
      return result.rows[0] as Transaction
    }

    const result = await runQuery(
      `INSERT INTO transactions (account_id, type, amount_in_pence) 
          VALUES ($1, $2, $3) 
          RETURNING id, account_id as "accountId", type, amount_in_pence AS "amountInPence", "createdAt", "updatedAt"`,
      [transaction.accountId, transaction.type, transaction.amountInPence],
    )

    return result.rows[0] as Transaction
  }

  async getTransactionHistory(accountId: string, limit: number = 100, offset: number = 0): Promise<Transaction[]> {
    try {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId)) {
        throw new Error('Invalid account ID format')
      }

      if (limit < 1 || limit > 1000) {
        throw new Error('Limit must be between 1 and 1000')
      }

      if (offset < 0) {
        throw new Error('Offset must be greater than or equal to 0')
      }

      const result = await runQuery(
        `SELECT id, account_id as "accountId", type, amount_in_pence AS "amountInPence", "createdAt"
         FROM transactions
         WHERE account_id = $1
         ORDER BY "createdAt" DESC, id DESC
        LIMIT $2 OFFSET $3`,
        [accountId, limit, offset],
      )

      return result.rows as Transaction[]
    } catch (error) {
      logger.error(
        {
          error: (error as Error).message,
          accountId,
          limit,
          offset,
        },
        'Failed to retrieve transaction history',
      )

      if ((error as Error).message.includes('Invalid') || (error as Error).message.includes('must be')) {
        throw error
      }

      throw new Error('Database error occurred while retrieving transaction history')
    }
  }

  async deposit(accountId: string, amountInPence: number): Promise<{ account: Account; transaction: Transaction }> {
    return withDeadlockRetry(async () => {
      return withTransaction(async (client) => {
        const accountResult = await client.query(
          `SELECT id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt" FROM accounts WHERE id = $1 FOR UPDATE`,
          [accountId],
        )

        if (accountResult.rows.length === 0) {
          throw new Error('Account not found')
        }

        const currentAccount = accountResult.rows[0] as Account
        const currentBalance = currentAccount.balanceInPence
        const newBalance = currentBalance + amountInPence

        if (newBalance > 999999999999) {
          throw new Error('Transaction would exceed maximum account balance')
        }

        const updateAccount = await this.updateBalanceWithinTransaction(client, accountId, newBalance)

        const transaction = await this.createTransactionWithinTransaction(client, {
          accountId,
          type: 'deposit',
          amountInPence,
        })

        return { account: updateAccount, transaction }
      })
    })
  }

  async withdraw(accountId: string, amountInPence: number): Promise<{ account: Account; transaction: Transaction }> {
    return withDeadlockRetry(async () => {
      return withTransaction(async (client) => {
        const accountResult = await client.query(
          `SELECT id, name, balance_in_pence AS "balanceInPence", "createdAt", "updatedAt" FROM accounts WHERE id = $1 FOR UPDATE`,
          [accountId],
        )

        if (accountResult.rows.length === 0) {
          throw new Error('Account not found')
        }

        const currentAccount = accountResult.rows[0] as Account
        const currentBalance = currentAccount.balanceInPence

        if (currentBalance < amountInPence) {
          throw new Error('Insufficient funds.')
        }

        const newBalance = currentBalance - amountInPence

        const updateAccount = await this.updateBalanceWithinTransaction(client, accountId, newBalance)

        const transaction = await this.createTransactionWithinTransaction(client, {
          accountId,
          type: 'withdrawal',
          amountInPence,
        })

        logger.info(
          { accountId, amountInPence, oldBalance: currentBalance, newBalance, transactionId: transaction.id },
          'Withdrawal completed successfully',
        )

        return { account: updateAccount, transaction }
      })
    })
  }

  async deleteAccount(id: string): Promise<void> {
    await runQuery(`DELETE FROM accounts WHERE id = $1`, [id])
  }

  async accountExists(accountId: string): Promise<boolean> {
    try {
      const result = await runQuery('SELECT 1 FROM accounts WHERE id = $1 LIMIT 1', [accountId])

      return result.rows.length > 0
    } catch (error) {
      logger.error({ error: (error as Error).message, accountId }, 'Failed to check account existence')
      throw new Error('Database error occurred while checking account existence')
    }
  }

  async getAccountBalance(accountId: string): Promise<number | null> {
    try {
      const result = await runQuery('SELECT balance_in_pence AS "balanceInPence" FROM accounts WHERE id = $1', [
        accountId,
      ])

      return result.rows[0]?.balanceInPence ?? null
    } catch (error) {
      logger.error({ error: (error as Error).message, accountId }, 'Failed to get account balance')
      throw new Error('Database error occurred while retrieving account balance')
    }
  }
}

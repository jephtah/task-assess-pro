import { PoolClient } from 'pg'
import type { Account, CreateAccount, CreateTransaction, Transaction } from '../account.model'

export interface IAccountRepository {
  createAccount(account: CreateAccount): Promise<Account>
  findAll(): Promise<Account[]>
  findById(id: string): Promise<Account | null>
  findByName(name: string): Promise<Account | null>
  createTransaction(transaction: CreateTransaction, client?: PoolClient): Promise<Transaction>
  getTransactionHistory(accountId: string, limit?: number, offset?: number): Promise<Transaction[]>
  deposit(accountId: string, amount: number): Promise<{ account: Account; transaction: Transaction }>
  withdraw(accountId: string, amount: number): Promise<{ account: Account; transaction: Transaction }>
  deleteAccount(id: string): Promise<void>
}

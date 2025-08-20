export type Account = {
  id: string
  name: string
  balanceInPence: number
  createdAt: Date
  updatedAt: Date
}

export type CreateAccount = Pick<Account, 'name'>

export type Transaction = {
  id: string
  accountId: string
  type: 'deposit' | 'withdrawal'
  amountInPence: number
  createdAt: Date
  updatedAt: Date
}

export type CreateTransaction = Pick<Transaction, 'accountId' | 'type' | 'amountInPence'>

export type DepositRequest = {
  amountInPence: number
}

export type WithdrawalRequest = {
  amountInPence: number
}

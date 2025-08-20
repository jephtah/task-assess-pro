import type { PoolClient } from 'pg'

import { getConnection } from '@/common/database/client'
import { logger } from '@/server'

export async function createUsersTable20240729(client: PoolClient) {
  await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id uuid NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
        name text NOT NULL,
        email text NOT NULL,
        age int NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      );
    `)

  // Seed database with a few example users
  await client.query(`
        INSERT INTO users (id, name, email, age)
        VALUES
            ('46507bea-964c-4cdf-949d-3cfe91712562', 'Joe', 'joe@gmail.com', 24),
            ('c2cd7aba-98e3-4a70-9583-ece2287fe4dd', 'Jane', 'jane@yahoo.com', 60),
            ('8d841613-39b7-40ad-9a31-09113567d629', 'Jack', 'jack@yahoo.com', 34)
        ON CONFLICT (id) DO NOTHING;
    `)
}

export async function createAccountsTable20250819(client: PoolClient) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS accounts (
      id uuid NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
      name text NOT NULL,
      balance_in_pence bigint NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

      CONSTRAINT account_name_length CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
      CONSTRAINT account_balance_non_negative CHECK (balance_in_pence >= 0),
      CONSTRAINT account_balance_max CHECK (balance_in_pence <= 999999999999),
      CONSTRAINT account_name_unique UNIQUE (name),
      CONSTRAINT account_name_not_empty CHECK (trim(name) != '')
    );
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_accounts_name ON accounts (name);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_accounts_created_at ON accounts ("createdAt");
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_accounts_balance ON accounts(balance_in_pence) WHERE balance_in_pence > 0;
  `)

  await client.query(`
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW."updatedAt" = now();
      RETURN NEW;
    END;
    $$ language 'plpgsql';
    `)

  await client.query(`
    DROP TRIGGER IF EXISTS update_accounts_updated_at ON accounts;
    CREATE TRIGGER update_accounts_updated_at
      BEFORE UPDATE ON accounts
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  `)

  await client.query(`
    INSERT INTO accounts (id, name, balance_in_pence)
    VALUES
      ('550e8400-e29b-41d4-a716-446655440000', 'Primary Savings', 100000),
      ('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'Secondary Savings', 500050),
      ('6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'Emergency Fund', 250075)
    ON CONFLICT (id) DO NOTHING;
  `)
}

export async function createTransactionsTable20250819(client: PoolClient) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id uuid NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
      account_id uuid NOT NULL,
      type varchar(20) NOT NULL,
      amount_in_pence bigint NOT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

      CONSTRAINT transactions_type_valid CHECK (type IN ('deposit', 'withdrawal')),
      CONSTRAINT transactions_amount_positive CHECK (amount_in_pence > 0),
      CONSTRAINT transactions_amount_max CHECK (amount_in_pence <= 999999999999),

      CONSTRAINT fk_transactions_account_id 
        FOREIGN KEY (account_id) 
        REFERENCES accounts(id) 
        ON DELETE CASCADE
        ON UPDATE CASCADE
    )
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions (account_id);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions ("createdAt");
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions (account_id, "createdAt" DESC, "updatedAt" DESC);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions (type);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_amount ON transactions (amount_in_pence);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_account_type_date 
    ON transactions(account_id, type, "createdAt" DESC);
  `)

  await client.query(`
    INSERT INTO transactions (id, account_id, type, amount_in_pence, "createdAt", "updatedAt")
    VALUES
        (uuid_generate_v4(), '550e8400-e29b-41d4-a716-446655440000', 'deposit', 50000, NOW() - INTERVAL '7 days', NOW() - INTERVAL '7 days'),
        (uuid_generate_v4(), '550e8400-e29b-41d4-a716-446655440000', 'deposit', 50000, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'),
        (uuid_generate_v4(), '6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'deposit', 500050, NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'),
        (uuid_generate_v4(), '6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'deposit', 300000, NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'),
        (uuid_generate_v4(), '6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'withdrawal', 50025, NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days')
    ON CONFLICT DO NOTHING;
  `)
}

export async function createAccountAuditTable20250819(client: PoolClient) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS account_audit (
      id uuid NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
      account_id uuid NOT NULL,
      operation varchar(50) NOT NULL,
      old_balance_in_pence bigint,
      new_balance_in_pence bigint,
      amount_in_pence bigint,
      transaction_id uuid,
      performed_at TIMESTAMP NOT NULL DEFAULT now(),
      
      CONSTRAINT fk_account_audit_account_id 
        FOREIGN KEY (account_id) 
        REFERENCES accounts(id) 
        ON DELETE CASCADE
        ON UPDATE CASCADE,
        
      CONSTRAINT fk_account_audit_transaction_id 
        FOREIGN KEY (transaction_id) 
        REFERENCES transactions(id) 
        ON DELETE SET NULL
        ON UPDATE CASCADE
    );
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_account_audit_account_id ON account_audit(account_id);
  `)

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_account_audit_performed_at ON account_audit(performed_at);
  `)

  await client.query(`
    CREATE OR REPLACE FUNCTION audit_account_balance_changes()
    RETURNS TRIGGER AS $$
    BEGIN
        IF TG_OP = 'UPDATE' AND OLD.balance_in_pence != NEW.balance_in_pence THEN
            INSERT INTO account_audit (account_id, operation, old_balance_in_pence, new_balance_in_pence, amount_in_pence)
            VALUES (NEW.id, 'balance_update', OLD.balance_in_pence, NEW.balance_in_pence, NEW.balance_in_pence - OLD.balance_in_pence);
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `)

  await client.query(`
    DROP TRIGGER IF EXISTS audit_account_balance_trigger ON accounts;
    CREATE TRIGGER audit_account_balance_trigger
        AFTER UPDATE ON accounts
        FOR EACH ROW
        EXECUTE FUNCTION audit_account_balance_changes();
  `)
}

export async function runMigrations(): Promise<void> {
  const client = await getConnection()
  let migrationSuccess = false

  try {
    logger.info('Running database migrations')

    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";')

    await client.query('BEGIN')

    // MIGRATIONS BEGIN
    logger.info('Creating users table')
    await createUsersTable20240729(client)

    logger.info('Creating accounts table')
    await createAccountsTable20250819(client)

    logger.info('Creating transactions table')
    await createTransactionsTable20250819(client)

    logger.info('Creating account audit table')
    await createAccountAuditTable20250819(client)
    // MIGRATIONS END

    await client.query('COMMIT')
    migrationSuccess = true
  } catch (err) {
    logger.error({ err }, 'Something went wrong whilst running migrations - rolling back')
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      logger.error({ rollbackError }, 'Failed to rollback database changes')
    }
    process.exit(-1)
  } finally {
    client.release()
    if (migrationSuccess) {
      logger.info('Migrations completed successfully')
    }
  }
}

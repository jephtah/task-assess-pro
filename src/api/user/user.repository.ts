import type { User } from '@/api/user/user.model'
import { runQuery } from '@/common/database/client'

export class UserRepository {
  async create(user: { name: string; email: string; age: number }): Promise<User> {
    const results = await runQuery(
      `INSERT INTO users (name, email, age) 
      VALUES ($1, $2, $3)
      RETURNING id, name, email, age, "createdAt", "updatedAt"`,
      [user.name, user.email, user.age],
    )

    return results.rows[0] as User
  }

  async findAllAsync(): Promise<User[]> {
    const results = await runQuery('SELECT * FROM users', [])

    return results.rows as User[]
  }

  async findByIdAsync(id: string): Promise<User | null> {
    const results = await runQuery('SELECT * FROM users WHERE id = $1', [id])

    return results.rows[0] ?? (null as User | null)
  }
}

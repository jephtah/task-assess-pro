export type User = {
  id: string
  name: string
  email: string
  age: number
  createdAt: Date
  updatedAt: Date
}

export type CreateUser = Pick<User, 'name' | 'email' | 'age'>

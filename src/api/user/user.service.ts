import { StatusCodes } from 'http-status-codes'

import type { CreateUser, User } from '@/api/user/user.model'
import { UserRepository } from '@/api/user/user.repository'
import { ServiceResponse } from '@/common/models/service-response'
import { logger } from '@/server'

export class UserService {
  private userRepository: UserRepository

  constructor(repository: UserRepository = new UserRepository()) {
    this.userRepository = repository
  }

  // Create user
  async create(user: CreateUser): Promise<ServiceResponse<User | null>> {
    try {
      console.log('user', user)
      const result = await this.userRepository.create(user)
      console.log('result', result)

      return ServiceResponse.success<User>('User created', result)
    } catch (error) {
      const errorMessage = `Error creating user: $${(error as Error).message}`
      logger.error(errorMessage)

      return ServiceResponse.failure('An error occurred whilst creating user.', null, StatusCodes.INTERNAL_SERVER_ERROR)
    }
  }

  // Retrieves all users from the database
  async findAll(): Promise<ServiceResponse<User[] | null>> {
    try {
      const users = await this.userRepository.findAllAsync()
      if (!users || users.length === 0) {
        return ServiceResponse.failure('No Users found', null, StatusCodes.NOT_FOUND)
      }

      return ServiceResponse.success<User[]>('Users found', users)
    } catch (error) {
      const errorMessage = `Error finding all users: $${(error as Error).message}`
      logger.error(errorMessage)
      return ServiceResponse.failure(
        'An error occurred while retrieving users.',
        null,
        StatusCodes.INTERNAL_SERVER_ERROR,
      )
    }
  }

  // Retrieves a single user by their ID
  async findById(id: string): Promise<ServiceResponse<User | null>> {
    try {
      const user = await this.userRepository.findByIdAsync(id)

      if (!user) {
        return ServiceResponse.failure('User not found', null, StatusCodes.NOT_FOUND)
      }

      return ServiceResponse.success<User>('User found', user)
    } catch (error) {
      const errorMessage = `Error finding user with id ${id}:, ${(error as Error).message}`
      logger.error(errorMessage)

      return ServiceResponse.failure('An error occurred while finding user.', null, StatusCodes.INTERNAL_SERVER_ERROR)
    }
  }
}

export const userService = new UserService()

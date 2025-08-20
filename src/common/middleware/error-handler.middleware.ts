import type { ErrorRequestHandler, RequestHandler } from 'express'
import { StatusCodes } from 'http-status-codes'
import { handleServiceResponse } from '@/common/utils/http-handlers'
import { ServiceResponse } from '@/common/models/service-response'

const unexpectedRequest: RequestHandler = (_req, res) => {
  return handleServiceResponse(ServiceResponse.failure('Not found', null, StatusCodes.NOT_FOUND), res)
}

const addErrorToRequestLog: ErrorRequestHandler = (err, _req, res, next) => {
  res.locals.err = err
  next(err)
}

export default () => [unexpectedRequest, addErrorToRequestLog]

import type { HttpResponseInit, InvocationContext } from '@azure/functions';
import { ZodError } from 'zod';
import type { ErrorCode } from '../../../shared/types/errors';
import { getLogger } from '../logger';
import { AppError } from './errorTypes';

const logger = getLogger('errors');

export function handleError(error: unknown, context?: InvocationContext): HttpResponseInit {
  if (error instanceof AppError) {
    logger.warn({ code: error.code, functionName: context?.functionName }, error.message);
    return {
      status: error.statusCode,
      jsonBody: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
    };
  }
  if (error instanceof ZodError) {
    return {
      status: 422,
      jsonBody: {
        error: {
          code: 'VALIDATION_ERROR' satisfies ErrorCode,
          message: 'Request validation failed',
          details: error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        },
      },
    };
  }
  const pgError = error as { code?: string };
  if (pgError?.code === '23505') {
    return {
      status: 409,
      jsonBody: {
        error: {
          code: 'CONFLICT' satisfies ErrorCode,
          message: 'A record with this value already exists',
        },
      },
    };
  }
  if (pgError?.code === '23503') {
    return {
      status: 400,
      jsonBody: {
        error: {
          code: 'BAD_REQUEST' satisfies ErrorCode,
          message: 'A referenced record does not exist',
        },
      },
    };
  }
  logger.error({ err: error, functionName: context?.functionName }, 'Unhandled request failure');
  return {
    status: 500,
    jsonBody: {
      error: {
        code: 'INTERNAL_ERROR' satisfies ErrorCode,
        message: 'An internal error occurred',
      },
    },
  };
}

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const PRISMA_ERROR_MAP: Record<
  string,
  { status: HttpStatus; error: string; message: string }
> = {
  P2002: {
    status: HttpStatus.CONFLICT,
    error: 'Conflict',
    message: 'A record with this unique value already exists',
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    error: 'Not Found',
    message: 'Requested record was not found',
  },
  P1001: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    error: 'Service Unavailable',
    message: 'Database connection unavailable',
  },
  P1002: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    error: 'Service Unavailable',
    message: 'Database connection timed out',
  },
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const resolved = this.resolveException(exception);

    if (resolved.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${resolved.status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else if (
      resolved.status === HttpStatus.UNAUTHORIZED ||
      resolved.status === HttpStatus.FORBIDDEN
    ) {
      this.logger.warn(
        `${request.method} ${request.url} -> ${resolved.status}: ${resolved.message}`,
      );
    }

    response.status(resolved.status).json({
      statusCode: resolved.status,
      error: resolved.error,
      message: resolved.message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private resolveException(exception: unknown): {
    status: HttpStatus;
    error: string;
    message: string | string[];
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus() as HttpStatus;
      const body = exception.getResponse();

      if (typeof body === 'string') {
        return { status, error: HttpStatus[status] ?? 'Error', message: body };
      }

      const payload = body as { message?: string | string[]; error?: string };
      return {
        status,
        error: payload.error ?? HttpStatus[status] ?? 'Error',
        message: payload.message ?? exception.message,
      };
    }

    const code =
      typeof exception === 'object' && exception !== null && 'code' in exception
        ? String((exception as { code: unknown }).code)
        : '';

    if (code && PRISMA_ERROR_MAP[code]) {
      return PRISMA_ERROR_MAP[code];
    }

    if (
      exception instanceof Error &&
      exception.name === 'PrismaClientInitializationError'
    ) {
      return PRISMA_ERROR_MAP.P1001;
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Internal server error',
    };
  }
}

import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiError.js';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists.',
    });
    return;
  }

  if (err instanceof Error && err.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      message: err.message,
    });
    return;
  }

  if (err instanceof Error && err.name === 'CastError') {
    res.status(400).json({
      success: false,
      message: 'Invalid identifier format.',
    });
    return;
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    message: env.isProduction
      ? 'Internal server error'
      : err instanceof Error
      ? err.message
      : 'Internal server error',
  });
}

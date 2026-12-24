import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type IUser, type UserRole } from '../modules/user/user.model.js';
import { AppError } from '../utils/apiError.js';

export interface AuthTokenPayload {
  email: string;
  id?: string;
  role?: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
      dbUser?: IUser;
    }
  }
}

export function signJwtToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });
}

export function verifyToken(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Unauthorized: Missing Bearer token.'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError(401, 'Unauthorized: Empty token.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    if (!decoded?.email) {
      next(new AppError(401, 'Unauthorized: Invalid token payload.'));
      return;
    }
    req.user = {
      email: decoded.email.toLowerCase(),
      id: decoded.id,
      role: decoded.role,
    };
    next();
  } catch {
    next(new AppError(401, 'Unauthorized: Invalid or expired token.'));
  }
}

export async function optionalVerifyToken(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    next();
    return;
  }

  if (!authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Unauthorized: Invalid authorization header format.'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    if (!decoded?.email) {
      next(new AppError(401, 'Unauthorized: Invalid token payload.'));
      return;
    }
    req.user = {
      email: decoded.email.toLowerCase(),
      id: decoded.id,
      role: decoded.role,
    };
    const dbUser = await UserModel.findOne({ email: req.user.email });
    if (dbUser) {
      req.dbUser = dbUser;
    }
    next();
  } catch {
    next(new AppError(401, 'Unauthorized: Invalid or expired token.'));
  }
}

async function resolveUserAndCheckRole(
  req: Request,
  expectedRoles: UserRole[]
): Promise<IUser> {
  if (!req.user?.email) {
    throw new AppError(401, 'Unauthorized: Missing authenticated user.');
  }

  const dbUser = await UserModel.findOne({ email: req.user.email.toLowerCase() });
  if (!dbUser) {
    throw new AppError(401, 'Unauthorized: User account no longer exists.');
  }

  if (!expectedRoles.includes(dbUser.role)) {
    throw new AppError(403, `Forbidden: Requires ${expectedRoles.join(' or ')} role.`);
  }

  req.dbUser = dbUser;
  return dbUser;
}

export async function verifyUser(req: Request, _res: Response, next: NextFunction) {
  try {
    await resolveUserAndCheckRole(req, ['user']);
    next();
  } catch (err) {
    next(err);
  }
}

export async function verifyOperator(req: Request, _res: Response, next: NextFunction) {
  try {
    await resolveUserAndCheckRole(req, ['operator']);
    next();
  } catch (err) {
    next(err);
  }
}

export async function verifyVerifiedOperator(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await resolveUserAndCheckRole(req, ['operator']);
    if (!user.isVerified) {
      throw new AppError(
        403,
        'Forbidden: Your operator account is waiting for admin verification.'
      );
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function verifyAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    await resolveUserAndCheckRole(req, ['admin']);
    next();
  } catch (err) {
    next(err);
  }
}

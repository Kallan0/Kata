import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { ForbiddenError, UnauthorizedError } from './errorHandler';

interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export const AUTH_COOKIE_NAME = 'token';

/**
 * Verifies the httpOnly JWT cookie and attaches the authenticated user to req.user.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    const payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    if (!payload?.sub) {
      throw new UnauthorizedError('Invalid authentication token');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('User session is no longer valid');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

/**
 * Ensures the authenticated user holds the ADMIN role.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (req.user.role !== Role.ADMIN) {
    next(new ForbiddenError('Admin privileges are required'));
    return;
  }
  next();
}

import { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AUTH_COOKIE_NAME } from '../middleware/auth';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';
import { authService } from '../services/auth.service';

const COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function getCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE_MS,
  };
}

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body as RegisterInput);
      res.cookie(AUTH_COOKIE_NAME, result.token, getCookieOptions());
      res.status(201).json({ user: result.user });
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(req.body as LoginInput);
      res.cookie(AUTH_COOKIE_NAME, result.token, getCookieOptions());
      res.status(200).json({ user: result.user });
    } catch (err) {
      next(err);
    }
  }

  me(req: Request, res: Response): void {
    res.status(200).json({ user: req.user });
  }

  logout(_req: Request, res: Response): void {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'strict',
      secure: env.NODE_ENV === 'production',
      path: '/',
    });
    res.status(200).json({ message: 'Logged out successfully' });
  }
}

export const authController = new AuthController();

import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { loginRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../schemas/auth.schema';

export const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), (req, res, next) =>
  authController.register(req, res, next),
);
authRouter.post(
  '/login',
  loginRateLimiter.middleware,
  validate({ body: loginSchema }),
  (req, res, next) => authController.login(req, res, next),
);
authRouter.get('/me', authenticate, (req, res) => authController.me(req, res));
authRouter.post('/logout', (req, res) => authController.logout(req, res));

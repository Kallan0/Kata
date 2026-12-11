import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Role, User } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { ConflictError, UnauthorizedError } from '../middleware/errorHandler';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';
import { AuthenticatedUser } from '../types/express';

const BCRYPT_ROUNDS = 10;

function toPublicUser(user: Pick<User, 'id' | 'email' | 'name' | 'role' | 'createdAt'>): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  /**
   * Registers a standard USER account with a bcrypt-hashed password and issues a JWT.
   */
  async register(input: RegisterInput) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        password: hashedPassword,
        role: Role.USER,
      },
    });

    return this.buildAuthSession(user);
  }

  /**
   * Authenticates an existing user and issues a signed JWT.
   */
  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (!user || !(await bcrypt.compare(input.password, user.password))) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthSession(user);
  }

  private buildAuthSession(user: User) {
    const publicUser = toPublicUser(user);
    const token = jwt.sign(
      { sub: publicUser.id, email: publicUser.email, role: publicUser.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
    );
    return { user: publicUser, token };
  }
}

export const authService = new AuthService();

import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/db/prisma';
import { authenticate, requireAdmin } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';

const app = createApp();

describe('Authentication & Authorization', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new user with bcrypt-hashed password, defaults role to USER, and sets httpOnly cookie', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Walker',
        email: 'Alice@Example.com',
        password: 'Password123!',
        role: 'ADMIN', // Should be ignored; registration always creates USER
      });

      expect(response.status).toBe(201);
      expect(response.body.user).toMatchObject({
        name: 'Alice Walker',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(response.body.user).not.toHaveProperty('password');

      const setCookie = response.headers['set-cookie'] as string[] | undefined;
      expect(setCookie).toBeDefined();
      expect(setCookie?.[0]).toContain('token=');
      expect(setCookie?.[0]).toContain('HttpOnly');
      expect(setCookie?.[0]).toContain('SameSite=Strict');

      const dbUser = await prisma.user.findUnique({ where: { email: 'alice@example.com' } });
      expect(dbUser).not.toBeNull();
      expect(dbUser?.role).toBe(Role.USER);
      expect(dbUser?.password).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', dbUser!.password)).toBe(true);
    });

    it('rejects duplicate email registration with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password123!',
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body).toHaveProperty('error');
    });

    it('rejects invalid registration input with 400', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and sets an httpOnly SameSite=Strict JWT cookie', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'Password123!',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.user).toMatchObject({
        email: 'bob@example.com',
        name: 'Bob',
        role: 'USER',
      });
      expect(response.body.user).not.toHaveProperty('password');

      const setCookie = response.headers['set-cookie'] as string[] | undefined;
      expect(setCookie?.[0]).toContain('token=');
      expect(setCookie?.[0]).toContain('HttpOnly');
      expect(setCookie?.[0]).toContain('SameSite=Strict');
    });

    it('rejects invalid credentials with 401', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'Password123!',
      });

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });
      expect(wrongPass.status).toBe(401);

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });
      expect(unknownEmail.status).toBe(401);
    });

    it('rate limits repeated login attempts with 429 Too Many Requests', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Rate Limit User',
        email: 'ratelimit@example.com',
        password: 'Password123!',
      });

      for (let i = 0; i < 5; i += 1) {
        const res = await request(app).post('/api/auth/login').send({
          email: 'ratelimit@example.com',
          password: 'WrongPassword!',
        });
        expect(res.status).toBe(401);
      }

      const blocked = await request(app).post('/api/auth/login').send({
        email: 'ratelimit@example.com',
        password: 'Password123!',
      });
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBeDefined();
      expect(blocked.body.error).toMatch(/too many login attempts/i);
    });
  });

  describe('GET /api/auth/me & POST /api/auth/logout', () => {
    it('returns the authenticated user for a valid session cookie', async () => {
      const agent = request.agent(app);
      await agent.post('/api/auth/register').send({
        name: 'Carol',
        email: 'carol@example.com',
        password: 'Password123!',
      });

      const me = await agent.get('/api/auth/me');
      expect(me.status).toBe(200);
      expect(me.body.user).toMatchObject({
        email: 'carol@example.com',
        name: 'Carol',
        role: 'USER',
      });
    });

    it('rejects missing, tampered, or expired cookies with 401', async () => {
      const noCookie = await request(app).get('/api/auth/me');
      expect(noCookie.status).toBe(401);

      const tampered = await request(app)
        .get('/api/auth/me')
        .set('Cookie', ['token=invalid.jwt.token']);
      expect(tampered.status).toBe(401);

      const user = await prisma.user.create({
        data: {
          email: 'expired@example.com',
          name: 'Expired',
          password: await bcrypt.hash('Password123!', 10),
          role: Role.USER,
        },
      });
      const expiredToken = jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        env.JWT_SECRET,
        { expiresIn: -10 },
      );

      const expired = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`token=${expiredToken}`]);
      expect(expired.status).toBe(401);
    });

    it('clears the session cookie on logout', async () => {
      const agent = request.agent(app);
      await agent.post('/api/auth/register').send({
        name: 'Dave',
        email: 'dave@example.com',
        password: 'Password123!',
      });

      const logout = await agent.post('/api/auth/logout');
      expect(logout.status).toBe(200);

      const afterLogout = await agent.get('/api/auth/me');
      expect(afterLogout.status).toBe(401);
    });

    it('accepts Authorization Bearer token fallback for cross-origin clients without cookies', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Bearer User',
        email: 'bearer@example.com',
        password: 'Password123!',
      });

      expect(reg.status).toBe(201);
      expect(reg.body.token).toBeTypeOf('string');

      const me = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);
      expect(me.status).toBe(200);
      expect(me.body.user.email).toBe('bearer@example.com');

      const badBearer = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token');
      expect(badBearer.status).toBe(401);
    });
  });

  describe('requireAdmin guard', () => {
    it('allows ADMIN users and rejects USER accounts with 403', async () => {
      const guardApp = express();
      guardApp.use(cookieParser());
      guardApp.get('/api/test-admin-only', authenticate, requireAdmin, (_req, res) => {
        res.status(200).json({ ok: true });
      });
      guardApp.use(errorHandler);

      const password = await bcrypt.hash('Password123!', 10);
      const regularUser = await prisma.user.create({
        data: { email: 'user@example.com', name: 'Regular', password, role: Role.USER },
      });
      const adminUser = await prisma.user.create({
        data: { email: 'admin@example.com', name: 'Admin', password, role: Role.ADMIN },
      });

      const userToken = jwt.sign(
        { sub: regularUser.id, email: regularUser.email, role: regularUser.role },
        env.JWT_SECRET,
      );
      const adminToken = jwt.sign(
        { sub: adminUser.id, email: adminUser.email, role: adminUser.role },
        env.JWT_SECRET,
      );

      const userRes = await request(guardApp)
        .get('/api/test-admin-only')
        .set('Cookie', [`token=${userToken}`]);
      expect(userRes.status).toBe(403);

      const adminRes = await request(guardApp)
        .get('/api/test-admin-only')
        .set('Cookie', [`token=${adminToken}`]);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body).toEqual({ ok: true });
    });
  });
});

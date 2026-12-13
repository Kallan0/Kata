import path from 'node:path';
import dotenv from 'dotenv';
import { afterAll, beforeEach } from 'vitest';

process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });

import { env } from '../src/config/env';
import { prisma } from '../src/db/prisma';
import { loginRateLimiter } from '../src/middleware/rateLimit';

function assertSafeTestDatabase(databaseUrl: string | undefined): void {
  if (!databaseUrl) {
    throw new Error('Refusing to run automated tests: DATABASE_URL is not configured in .env.test.');
  }
  const dbName = new URL(databaseUrl).pathname.replace(/^\//, '');
  if (dbName === 'neondb' || !dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run automated tests against database "${dbName}". Configure backend/.env.test to use a dedicated *_test database (e.g. kata_event_test).`,
    );
  }
}

assertSafeTestDatabase(process.env.DATABASE_URL);
assertSafeTestDatabase(env.DATABASE_URL);

beforeEach(async () => {
  assertSafeTestDatabase(env.DATABASE_URL);
  loginRateLimiter.reset();
  await prisma.$transaction([
    prisma.booking.deleteMany(),
    prisma.event.deleteMany(),
    prisma.user.deleteMany(),
  ]);
});

afterAll(async () => {
  await prisma.$disconnect();
});

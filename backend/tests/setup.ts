import path from 'node:path';
import dotenv from 'dotenv';
import { afterAll, beforeEach } from 'vitest';

process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });

import { prisma } from '../src/db/prisma';

beforeEach(async () => {
  await prisma.$transaction([
    prisma.booking.deleteMany(),
    prisma.event.deleteMany(),
    prisma.user.deleteMany(),
  ]);
});

afterAll(async () => {
  await prisma.$disconnect();
});

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

const testEnvPath = path.resolve(process.cwd(), '.env.test');
if (fs.existsSync(testEnvPath)) {
  dotenv.config({ path: testEnvPath, override: true });
} else {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('Admin@123456', 10);
  const userPassword = await bcrypt.hash('User@123456', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@kataevents.com' },
    update: {},
    create: {
      email: 'admin@kataevents.com',
      name: 'Kata Admin',
      password: adminPassword,
      role: Role.ADMIN,
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@kataevents.com' },
    update: {},
    create: {
      email: 'user@kataevents.com',
      name: 'Demo User',
      password: userPassword,
      role: Role.USER,
    },
  });

  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  const events = [
    {
      eventCode: 'CONC-2026-001',
      name: 'Midnight Symphony Live',
      venue: 'Royal Albert Hall, London',
      category: 'concert',
      dateTime: new Date(now + 90 * 60 * 1000), // 1.5h from now (About to start)
      ticketPrice: '89.99',
      seatsAvailable: 42,
    },
    {
      eventCode: 'CONF-2026-002',
      name: 'TypeScript & TDD Summit',
      venue: 'Moscone Center, San Francisco',
      category: 'conference',
      dateTime: new Date(now + 8 * hour), // 8h from now (Starts in 8h)
      ticketPrice: '249.00',
      seatsAvailable: 120,
    },
    {
      eventCode: 'SPRT-2026-003',
      name: 'Grand Slam Finals',
      venue: 'Wembley Arena, London',
      category: 'sports',
      dateTime: new Date(now + 7 * day),
      ticketPrice: '150.00',
      seatsAvailable: 0, // Sold out sample
    },
    {
      eventCode: 'THTR-2026-004',
      name: 'Hamlet: Modern Revival',
      venue: 'Globe Theatre, London',
      category: 'theatre',
      dateTime: new Date(now + 14 * day),
      ticketPrice: '65.50',
      seatsAvailable: 85,
    },
    {
      eventCode: 'PAST-2026-000',
      name: 'Winter Indie Showcase',
      venue: 'Barbican Centre, London',
      category: 'concert',
      dateTime: new Date(now - 3 * day), // Past event
      ticketPrice: '45.00',
      seatsAvailable: 15,
    },
  ];

  for (const event of events) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }

  const targetDb = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '') : 'unknown';
  console.log(`Seeded [${targetDb}] with admin (${admin.email}), demo user (${user.email}), and ${events.length} events.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

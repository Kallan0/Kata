import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { BookingStatus, Role } from '@prisma/client';
import { createApp } from '../src/app';
import { prisma } from '../src/db/prisma';

const app = createApp();

async function createAgentWithRole(role: Role, email: string) {
  const password = 'Password123!';
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      name: role === Role.ADMIN ? 'Admin User' : 'Standard User',
      password: hashedPassword,
      role,
    },
  });

  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password });
  return { agent, user };
}

async function seedEvent(overrides: Partial<{
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}> = {}) {
  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      name: overrides.name ?? 'Live Concert',
      venue: overrides.venue ?? 'City Hall',
      category: overrides.category ?? 'concert',
      dateTime: overrides.dateTime ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
      ticketPrice: overrides.ticketPrice ?? 50,
      seatsAvailable: overrides.seatsAvailable ?? 20,
    },
  });
}

describe('Bookings & Seat Business Rules', () => {
  describe('POST /api/events/:id/book', () => {
    it('books tickets atomically, snapshots totalPrice, and decrements seatsAvailable', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'buyer@example.com');
      const { agent: adminAgent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');
      const event = await seedEvent({ ticketPrice: 45.5, seatsAvailable: 10 });

      const bookRes = await agent.post(`/api/events/${event.id}/book`).send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        eventId: event.id,
        tickets: 3,
        totalPrice: 136.5,
        status: BookingStatus.CONFIRMED,
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(7);

      // Future ticketPrice changes must not affect historical booking totalPrice
      await adminAgent.put(`/api/events/${event.id}`).send({ ticketPrice: 100 });
      const myBookings = await agent.get('/api/bookings/me');
      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings[0].totalPrice).toBe(136.5);
    });

    it('rejects 0, negative, or non-integer ticket counts with 400 and leaves seats unchanged', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'buyer@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      for (const invalidTickets of [0, -2, 1.5, 'two']) {
        const res = await agent
          .post(`/api/events/${event.id}/book`)
          .send({ tickets: invalidTickets });
        expect(res.status).toBe(400);
      }

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('enforces a cap of 6 tickets per single purchase', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'buyer@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      const overCap = await agent.post(`/api/events/${event.id}/book`).send({ tickets: 7 });
      expect(overCap.status).toBe(400);
      expect(overCap.body.details?.tickets?.[0]).toMatch(/6/);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(20);

      const atCap = await agent.post(`/api/events/${event.id}/book`).send({ tickets: 6 });
      expect(atCap.status).toBe(201);
      expect(atCap.body.booking.tickets).toBe(6);
    });

    it('rejects booking more tickets than seatsAvailable and leaves seats unchanged', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'buyer@example.com');
      const event = await seedEvent({ seatsAvailable: 4 });

      const res = await agent.post(`/api/events/${event.id}/book`).send({ tickets: 5 });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seats/i);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(4);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'buyer@example.com');
      const pastEvent = await seedEvent({
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        seatsAvailable: 10,
      });

      const res = await agent.post(`/api/events/${pastEvent.id}/book`).send({ tickets: 2 });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/started|past/i);

      const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('prevents overbooking under concurrent booking requests', async () => {
      const { agent: agent1 } = await createAgentWithRole(Role.USER, 'u1@example.com');
      const { agent: agent2 } = await createAgentWithRole(Role.USER, 'u2@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const [r1, r2] = await Promise.all([
        agent1.post(`/api/events/${event.id}/book`).send({ tickets: 6 }),
        agent2.post(`/api/events/${event.id}/book`).send({ tickets: 6 }),
      ]);

      const statuses = [r1.status, r2.status].sort();
      expect(statuses).toEqual([201, 400]);

      const after = await prisma.event.findUnique({ where: { id: event.id } });
      expect(after?.seatsAvailable).toBe(4);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and rejects USER or invalid seat counts', async () => {
      const { agent: userAgent } = await createAgentWithRole(Role.USER, 'user@example.com');
      const { agent: adminAgent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const forbidden = await userAgent
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 50 });
      expect(forbidden.status).toBe(403);

      const invalid = await adminAgent
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 0 });
      expect(invalid.status).toBe(400);

      const added = await adminAgent
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 50 });
      expect(added.status).toBe(200);
      expect(added.body.event.seatsAvailable).toBe(60);

      const missing = await adminAgent
        .post('/api/events/non-existent-id/add-seats')
        .send({ seats: 10 });
      expect(missing.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('lists only the logged-in user bookings', async () => {
      const { agent: agent1 } = await createAgentWithRole(Role.USER, 'one@example.com');
      const { agent: agent2 } = await createAgentWithRole(Role.USER, 'two@example.com');
      const event = await seedEvent({ seatsAvailable: 20 });

      await agent1.post(`/api/events/${event.id}/book`).send({ tickets: 2 });
      await agent2.post(`/api/events/${event.id}/book`).send({ tickets: 3 });

      const res1 = await agent1.get('/api/bookings/me');
      expect(res1.status).toBe(200);
      expect(res1.body.bookings).toHaveLength(1);
      expect(res1.body.bookings[0].tickets).toBe(2);
      expect(res1.body.bookings[0].event.id).toBe(event.id);
    });

    it('cancels a booking, restores seatsAvailable, and blocks double cancellation', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'canceller@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await agent.post(`/api/events/${event.id}/book`).send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id as string;

      const cancelRes = await agent.post(`/api/bookings/${bookingId}/cancel`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);

      const restored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(restored?.seatsAvailable).toBe(10);

      const secondCancel = await agent.post(`/api/bookings/${bookingId}/cancel`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);
    });

    it('forbids another user from cancelling someone else booking (403)', async () => {
      const { agent: owner } = await createAgentWithRole(Role.USER, 'owner@example.com');
      const { agent: intruder } = await createAgentWithRole(Role.USER, 'intruder@example.com');
      const event = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await owner.post(`/api/events/${event.id}/book`).send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id as string;

      const cancelRes = await intruder.post(`/api/bookings/${bookingId}/cancel`);
      expect(cancelRes.status).toBe(403);

      const after = await prisma.event.findUnique({ where: { id: event.id } });
      expect(after?.seatsAvailable).toBe(8);
    });

    it('rejects cancellation after the event has started (400)', async () => {
      const { agent, user } = await createAgentWithRole(Role.USER, 'late@example.com');
      const startedEvent = await seedEvent({
        dateTime: new Date(Date.now() - 30 * 60 * 1000),
        seatsAvailable: 5,
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: startedEvent.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CONFIRMED,
        },
      });

      const cancelRes = await agent.post(`/api/bookings/${booking.id}/cancel`);
      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started/i);

      const after = await prisma.event.findUnique({ where: { id: startedEvent.id } });
      expect(after?.seatsAvailable).toBe(5);
    });
  });
});

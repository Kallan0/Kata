import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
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

describe('Events CRUD & Search', () => {
  const futureDate = (hoursFromNow: number) =>
    new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();

  describe('Authentication & Admin guards', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const listRes = await request(app).get('/api/events');
      expect(listRes.status).toBe(401);

      const searchRes = await request(app).get('/api/events/search?name=rock');
      expect(searchRes.status).toBe(401);

      const createRes = await request(app).post('/api/events').send({});
      expect(createRes.status).toBe(401);
    });

    it('rejects non-admin users on POST, PUT, DELETE /api/events with 403', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'user@example.com');

      const postRes = await agent.post('/api/events').send({
        eventCode: 'EVT-001',
        name: 'Rock Night',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(24),
        ticketPrice: 50,
        seatsAvailable: 100,
      });
      expect(postRes.status).toBe(403);

      const putRes = await agent.put('/api/events/some-id').send({ name: 'Updated' });
      expect(putRes.status).toBe(403);

      const delRes = await agent.delete('/api/events/some-id');
      expect(delRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('creates an event as admin and returns 201', async () => {
      const { agent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      const response = await agent.post('/api/events').send({
        eventCode: 'CONC-101',
        name: 'Jazz Under the Stars',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: futureDate(48),
        ticketPrice: 75.5,
        seatsAvailable: 150,
      });

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        eventCode: 'CONC-101',
        name: 'Jazz Under the Stars',
        venue: 'Blue Note Hall',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 150,
      });
      expect(response.body.event.id).toBeTypeOf('string');
    });

    it('rejects duplicate eventCode with 409', async () => {
      const { agent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      await agent.post('/api/events').send({
        eventCode: 'DUP-001',
        name: 'First Event',
        venue: 'Venue A',
        category: 'conference',
        dateTime: futureDate(24),
        ticketPrice: 40,
        seatsAvailable: 50,
      });

      const duplicate = await agent.post('/api/events').send({
        eventCode: 'DUP-001',
        name: 'Second Event',
        venue: 'Venue B',
        category: 'conference',
        dateTime: futureDate(36),
        ticketPrice: 60,
        seatsAvailable: 80,
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatch(/event code/i);
    });

    it('rejects invalid price or non-integer seatsAvailable with 400', async () => {
      const { agent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      const badPrice = await agent.post('/api/events').send({
        eventCode: 'BAD-001',
        name: 'Bad Price Event',
        venue: 'Venue',
        category: 'sports',
        dateTime: futureDate(24),
        ticketPrice: -10,
        seatsAvailable: 20,
      });
      expect(badPrice.status).toBe(400);

      const badSeats = await agent.post('/api/events').send({
        eventCode: 'BAD-002',
        name: 'Bad Seats Event',
        venue: 'Venue',
        category: 'sports',
        dateTime: futureDate(24),
        ticketPrice: 20,
        seatsAvailable: 12.5,
      });
      expect(badSeats.status).toBe(400);
    });

    it('rejects creating an event with a past dateTime (e.g. yesterday) with 400', async () => {
      const { agent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const res = await agent.post('/api/events').send({
        eventCode: 'PAST-CREATE-1',
        name: 'Yesterday Event',
        venue: 'Venue',
        category: 'concert',
        dateTime: yesterday,
        ticketPrice: 25,
        seatsAvailable: 50,
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
      expect(res.body.details.dateTime[0]).toMatch(/future/i);
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    it('returns upcoming events by default and includes past events when includePast=true', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'viewer@example.com');

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Gala',
            venue: 'Old Hall',
            category: 'theatre',
            dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000),
            ticketPrice: 30,
            seatsAvailable: 10,
          },
          {
            eventCode: 'FUT-2',
            name: 'Later Concert',
            venue: 'Stadium',
            category: 'concert',
            dateTime: new Date(Date.now() + 72 * 60 * 60 * 1000),
            ticketPrice: 90,
            seatsAvailable: 200,
          },
          {
            eventCode: 'FUT-1',
            name: 'Soon Conference',
            venue: 'Tech Hub',
            category: 'conference',
            dateTime: new Date(Date.now() + 12 * 60 * 60 * 1000),
            ticketPrice: 120,
            seatsAvailable: 80,
          },
        ],
      });

      const upcomingRes = await agent.get('/api/events');
      expect(upcomingRes.status).toBe(200);
      expect(upcomingRes.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-1',
        'FUT-2',
      ]);

      const allRes = await agent.get('/api/events?includePast=true');
      expect(allRes.status).toBe(200);
      expect(allRes.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'PAST-1',
        'FUT-1',
        'FUT-2',
      ]);
    });

    it('filters events by name, venue, category, date range, and price range', async () => {
      const { agent } = await createAgentWithRole(Role.USER, 'searcher@example.com');

      const d1 = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const d2 = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const d3 = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Indie Rock Night',
            venue: 'Madison Square Garden',
            category: 'concert',
            dateTime: d1,
            ticketPrice: 45,
            seatsAvailable: 100,
          },
          {
            eventCode: 'SRCH-2',
            name: 'AI Builders Conf',
            venue: 'Moscone Center',
            category: 'conference',
            dateTime: d2,
            ticketPrice: 250,
            seatsAvailable: 300,
          },
          {
            eventCode: 'SRCH-3',
            name: 'Symphony Gala',
            venue: 'Madison Opera House',
            category: 'concert',
            dateTime: d3,
            ticketPrice: 150,
            seatsAvailable: 60,
          },
        ],
      });

      const byName = await agent.get('/api/events/search?name=rock');
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('SRCH-1');

      const byVenueAndCategory = await agent.get(
        '/api/events/search?venue=madison&category=CONCERT',
      );
      expect(byVenueAndCategory.status).toBe(200);
      expect(byVenueAndCategory.body.events).toHaveLength(2);

      const byPrice = await agent.get('/api/events/search?minPrice=100&maxPrice=200');
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('SRCH-3');

      const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const byDateRange = await agent.get(
        `/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`,
      );
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events).toHaveLength(1);
      expect(byDateRange.body.events[0].eventCode).toBe('SRCH-2');

      const byCombinedQ = await agent.get('/api/events/search?q=moscone');
      expect(byCombinedQ.status).toBe(200);
      expect(byCombinedQ.body.events).toHaveLength(1);
      expect(byCombinedQ.body.events[0].eventCode).toBe('SRCH-2');
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('updates an event and rejects conflicting eventCode updates with 409', async () => {
      const { agent } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      const e1 = await prisma.event.create({
        data: {
          eventCode: 'UPD-1',
          name: 'Original Name',
          venue: 'Venue 1',
          category: 'theatre',
          dateTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
          ticketPrice: 55,
          seatsAvailable: 40,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: 'UPD-2',
          name: 'Other Event',
          venue: 'Venue 2',
          category: 'sports',
          dateTime: new Date(Date.now() + 72 * 60 * 60 * 1000),
          ticketPrice: 70,
          seatsAvailable: 90,
        },
      });

      const okUpdate = await agent.put(`/api/events/${e1.id}`).send({
        eventCode: 'UPD-1',
        name: 'Revised Name',
        ticketPrice: 65,
      });
      expect(okUpdate.status).toBe(200);
      expect(okUpdate.body.event.name).toBe('Revised Name');
      expect(okUpdate.body.event.ticketPrice).toBe(65);

      const conflictUpdate = await agent.put(`/api/events/${e1.id}`).send({
        eventCode: 'UPD-2',
      });
      expect(conflictUpdate.status).toBe(409);

      const missingUpdate = await agent
        .put('/api/events/non-existent-id')
        .send({ name: 'Updated Name' });
      expect(missingUpdate.status).toBe(404);

      const pastUpdate = await agent.put(`/api/events/${e1.id}`).send({
        dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      });
      expect(pastUpdate.status).toBe(400);
      expect(pastUpdate.body.error).toMatch(/future/i);
    });

    it('deletes an event without bookings and rejects deletion with 409 if bookings exist', async () => {
      const { agent, user } = await createAgentWithRole(Role.ADMIN, 'admin@example.com');

      const deletable = await prisma.event.create({
        data: {
          eventCode: 'DEL-1',
          name: 'Deletable Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
          ticketPrice: 40,
          seatsAvailable: 30,
        },
      });

      const bookedEvent = await prisma.event.create({
        data: {
          eventCode: 'DEL-2',
          name: 'Booked Event',
          venue: 'Hall B',
          category: 'concert',
          dateTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
          ticketPrice: 50,
          seatsAvailable: 28,
        },
      });

      await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: bookedEvent.id,
          tickets: 2,
          totalPrice: 100,
        },
      });

      const delOk = await agent.delete(`/api/events/${deletable.id}`);
      expect(delOk.status).toBe(200);

      const delMissing = await agent.delete(`/api/events/${deletable.id}`);
      expect(delMissing.status).toBe(404);

      const delConflict = await agent.delete(`/api/events/${bookedEvent.id}`);
      expect(delConflict.status).toBe(409);
      expect(delConflict.body.error).toMatch(/bookings/i);
    });
  });
});

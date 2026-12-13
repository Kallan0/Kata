import { Event, Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../middleware/errorHandler';
import { CreateEventInput, EventQueryInput, UpdateEventInput } from '../schemas/event.schema';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventDto(event: Event): EventDto {
  return {
    ...event,
    ticketPrice: Number(event.ticketPrice),
  };
}

function buildEventWhere(filters: EventQueryInput): Prisma.EventWhereInput {
  const conditions: Prisma.EventWhereInput[] = [];

  if (!filters.includePast) {
    conditions.push({ dateTime: { gt: new Date() } });
  }
  if (filters.startDate) {
    conditions.push({ dateTime: { gte: filters.startDate } });
  }
  if (filters.endDate) {
    conditions.push({ dateTime: { lte: filters.endDate } });
  }
  if (filters.minPrice !== undefined) {
    conditions.push({ ticketPrice: { gte: filters.minPrice } });
  }
  if (filters.maxPrice !== undefined) {
    conditions.push({ ticketPrice: { lte: filters.maxPrice } });
  }
  if (filters.q) {
    conditions.push({
      OR: [
        { name: { contains: filters.q, mode: 'insensitive' } },
        { venue: { contains: filters.q, mode: 'insensitive' } },
      ],
    });
  }
  if (filters.name) {
    conditions.push({ name: { contains: filters.name, mode: 'insensitive' } });
  }
  if (filters.venue) {
    conditions.push({ venue: { contains: filters.venue, mode: 'insensitive' } });
  }
  if (filters.category) {
    conditions.push({ category: { equals: filters.category, mode: 'insensitive' } });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}

export class EventService {
  /**
   * Lists and filters events through a single shared query path used by both
   * GET /api/events and GET /api/events/search.
   */
  async listEvents(filters: EventQueryInput = { includePast: false }): Promise<EventDto[]> {
    const events = await prisma.event.findMany({
      where: buildEventWhere(filters),
      orderBy: { dateTime: 'asc' },
    });

    return events.map(toEventDto);
  }

  async createEvent(input: CreateEventInput): Promise<EventDto> {
    await this.ensureUniqueEventCode(input.eventCode);

    const event = await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: input.ticketPrice,
        seatsAvailable: input.seatsAvailable,
      },
    });
    return toEventDto(event);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      await this.ensureUniqueEventCode(input.eventCode);
    }

    if (
      input.dateTime !== undefined &&
      input.dateTime.getTime() !== existing.dateTime.getTime() &&
      input.dateTime.getTime() <= Date.now()
    ) {
      throw new BadRequestError('Event dateTime must be in the future');
    }

    const updated = await prisma.event.update({
      where: { id },
      data: input,
    });
    return toEventDto(updated);
  }

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const existing = await prisma.event.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updated = await prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } },
    });
    return toEventDto(updated);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await prisma.event.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    if (existing._count.bookings > 0) {
      throw new ConflictError('Cannot delete an event that has existing bookings');
    }

    await prisma.event.delete({ where: { id } });
  }

  private async ensureUniqueEventCode(eventCode: string): Promise<void> {
    const existing = await prisma.event.findUnique({
      where: { eventCode },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError(`An event with event code "${eventCode}" already exists`);
    }
  }
}

export const eventService = new EventService();

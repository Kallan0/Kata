import { Event, Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { ConflictError, NotFoundError } from '../middleware/errorHandler';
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

function toEventDto(event: Event): EventDto {
  return {
    ...event,
    ticketPrice: Number(event.ticketPrice),
  };
}

export class EventService {
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await prisma.event.findUnique({
      where: { eventCode: input.eventCode },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError(`An event with event code "${input.eventCode}" already exists`);
    }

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

  async listUpcoming(includePast = false): Promise<EventDto[]> {
    const where: Prisma.EventWhereInput = includePast
      ? {}
      : { dateTime: { gt: new Date() } };

    const events = await prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });
    return events.map(toEventDto);
  }

  async searchEvents(query: EventQueryInput): Promise<EventDto[]> {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (!query.includePast) {
      dateFilter.gt = new Date();
    }
    if (query.startDate) {
      dateFilter.gte = query.startDate;
    }
    if (query.endDate) {
      dateFilter.lte = query.endDate;
    }

    const priceFilter: Prisma.DecimalFilter = {};
    if (query.minPrice !== undefined) {
      priceFilter.gte = query.minPrice;
    }
    if (query.maxPrice !== undefined) {
      priceFilter.lte = query.maxPrice;
    }

    const where: Prisma.EventWhereInput = {
      ...(Object.keys(dateFilter).length > 0 ? { dateTime: dateFilter } : {}),
      ...(Object.keys(priceFilter).length > 0 ? { ticketPrice: priceFilter } : {}),
      ...(query.name ? { name: { contains: query.name } } : {}),
      ...(query.venue ? { venue: { contains: query.venue } } : {}),
    };

    const events = await prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });

    const filtered = query.category
      ? events.filter((e) => e.category.toLowerCase() === query.category!.toLowerCase())
      : events;

    return filtered.map(toEventDto);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const codeTaken = await prisma.event.findUnique({
        where: { eventCode: input.eventCode },
        select: { id: true },
      });
      if (codeTaken) {
        throw new ConflictError(`An event with event code "${input.eventCode}" already exists`);
      }
    }

    const updated = await prisma.event.update({
      where: { id },
      data: input,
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
}

export const eventService = new EventService();

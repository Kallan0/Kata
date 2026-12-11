import { Booking, BookingStatus, Event } from '@prisma/client';
import { prisma } from '../db/prisma';
import { BadRequestError, ForbiddenError, NotFoundError } from '../middleware/errorHandler';
import { EventDto } from './event.service';

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  event: EventDto;
}

function toBookingDto(booking: Booking & { event: Event }): BookingDto {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    event: {
      ...booking.event,
      ticketPrice: Number(booking.event.ticketPrice),
    },
  };
}

export class BookingService {
  /**
   * Atomically validates event timing and seat inventory, decrements seatsAvailable,
   * snapshots ticketPrice into totalPrice, and records a CONFIRMED booking.
   */
  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    const now = new Date();

    const booking = await prisma.$transaction(async (tx) => {
      const decremented = await tx.event.updateMany({
        where: {
          id: eventId,
          dateTime: { gt: now },
          seatsAvailable: { gte: tickets },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (decremented.count === 0) {
        const existing = await tx.event.findUnique({ where: { id: eventId } });
        if (!existing) {
          throw new NotFoundError('Event not found');
        }
        if (existing.dateTime <= now) {
          throw new BadRequestError('Cannot book tickets for an event that has already started');
        }
        throw new BadRequestError('Not enough seats available for this booking');
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const totalPrice = Number((Number(event.ticketPrice) * tickets).toFixed(2));

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
        include: { event: true },
      });
    });

    return toBookingDto(booking);
  }

  /**
   * Lists all bookings belonging to the authenticated user, newest first.
   */
  async getUserBookings(userId: string): Promise<BookingDto[]> {
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });

    return bookings.map(toBookingDto);
  }

  /**
   * Atomically cancels a user's CONFIRMED booking before the event starts and
   * returns the booked seats back to seatsAvailable.
   */
  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    const now = new Date();

    const cancelled = await prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!existing) {
        throw new NotFoundError('Booking not found');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }
      if (existing.status === BookingStatus.CANCELLED) {
        throw new BadRequestError('Booking is already cancelled');
      }
      if (existing.event.dateTime <= now) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: { status: BookingStatus.CANCELLED },
      });

      if (updated.count === 0) {
        throw new BadRequestError('Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: existing.eventId },
        data: { seatsAvailable: { increment: existing.tickets } },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
    });

    return toBookingDto(cancelled);
  }
}

export const bookingService = new BookingService();

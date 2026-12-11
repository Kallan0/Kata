import { NextFunction, Request, Response } from 'express';
import { BookTicketsInput } from '../schemas/booking.schema';
import { bookingService } from '../services/booking.service';

export class BookingController {
  async book(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { tickets } = req.body as BookTicketsInput;
      const booking = await bookingService.bookTickets(req.user!.id, req.params.id, tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  }

  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const bookings = await bookingService.getUserBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const booking = await bookingService.cancelBooking(req.user!.id, req.params.id);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  }
}

export const bookingController = new BookingController();

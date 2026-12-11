import { NextFunction, Request, Response } from 'express';
import { AddSeatsInput } from '../schemas/booking.schema';
import { CreateEventInput, EventQueryInput, UpdateEventInput } from '../schemas/event.schema';
import { eventService } from '../services/event.service';

export class EventController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.createEvent(req.body as CreateEventInput);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as EventQueryInput;
      const events = await eventService.listEvents(filters);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.updateEvent(req.params.id, req.body as UpdateEventInput);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  }

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { seats } = req.body as AddSeatsInput;
      const event = await eventService.addSeats(req.params.id, seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await eventService.deleteEvent(req.params.id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
}

export const eventController = new EventController();

import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { eventController } from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { addSeatsSchema, bookTicketsSchema } from '../schemas/booking.schema';
import {
  createEventSchema,
  eventQuerySchema,
  updateEventSchema,
} from '../schemas/event.schema';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', validate({ query: eventQuerySchema }), (req, res, next) =>
  eventController.list(req, res, next),
);
eventRouter.get('/search', validate({ query: eventQuerySchema }), (req, res, next) =>
  eventController.list(req, res, next),
);
eventRouter.post('/', requireAdmin, validate({ body: createEventSchema }), (req, res, next) =>
  eventController.create(req, res, next),
);
eventRouter.put('/:id', requireAdmin, validate({ body: updateEventSchema }), (req, res, next) =>
  eventController.update(req, res, next),
);
eventRouter.delete('/:id', requireAdmin, (req, res, next) =>
  eventController.remove(req, res, next),
);
eventRouter.post('/:id/book', validate({ body: bookTicketsSchema }), (req, res, next) =>
  bookingController.book(req, res, next),
);
eventRouter.post(
  '/:id/add-seats',
  requireAdmin,
  validate({ body: addSeatsSchema }),
  (req, res, next) => eventController.addSeats(req, res, next),
);

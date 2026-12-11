import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', (req, res, next) => bookingController.listMine(req, res, next));
bookingRouter.post('/:id/cancel', (req, res, next) => bookingController.cancel(req, res, next));

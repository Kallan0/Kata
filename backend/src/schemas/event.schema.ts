import { z } from 'zod';

const baseEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(50),
  name: z.string().trim().min(2, 'Event name is required').max(150),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  category: z.string().trim().min(2, 'Category is required').max(60),
  dateTime: z.coerce.date({ invalid_type_error: 'Valid dateTime is required' }),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .nonnegative('Ticket price cannot be negative')
    .finite(),
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .nonnegative('Seats available cannot be negative'),
});

export const createEventSchema = baseEventSchema.extend({
  dateTime: baseEventSchema.shape.dateTime.refine((date) => date.getTime() > Date.now(), {
    message: 'Event dateTime must be in the future',
  }),
});

export const updateEventSchema = baseEventSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided to update' },
);

export const eventQuerySchema = z.object({
  includePast: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;

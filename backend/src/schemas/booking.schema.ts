import { z } from 'zod';

export const MAX_TICKETS_PER_PURCHASE = 6;

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a number' })
    .int('Ticket count must be a whole number')
    .min(1, 'At least 1 ticket must be booked')
    .max(
      MAX_TICKETS_PER_PURCHASE,
      `Maximum ${MAX_TICKETS_PER_PURCHASE} tickets allowed per purchase`,
    ),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat must be added'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

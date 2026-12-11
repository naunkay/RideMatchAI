import { z } from "zod";

export const EventBody = z.object({
  title: z.string().max(120), title_th: z.string().max(120).nullish(), description: z.string().max(1000).nullish(),
  model: z.string().max(40).nullish(), interest: z.string().max(40).nullish(), event_date: z.string().max(10).nullish(),
  location: z.string().max(200).nullish(), capacity: z.coerce.number().int(),
});

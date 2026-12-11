import { z } from "zod";

export const createMessageSchema = z
  .object({
    content: z.string().trim().min(1, "Message content is required").optional(),
    message: z.string().trim().min(1, "Message content is required").optional(),
  })
  .refine((data) => !!(data.content || data.message), {
    message: "Message content is required",
    path: ["content"],
  });

export type CreateMessageDto = z.infer<typeof createMessageSchema>;

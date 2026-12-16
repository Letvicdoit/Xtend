import { z } from 'zod'

/**
 * A screenshot sent to the staff helper (the chat above the menu). It is shown
 * to the AI for that one answer and not stored; the app shrinks it first, and
 * the server refuses anything large or not a picture.
 */
export const HELPER_IMAGE_MAX_CHARS = 2_000_000
export const helperImageSchema = z.object({
  media_type: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().max(HELPER_IMAGE_MAX_CHARS).regex(/^[A-Za-z0-9+/]+={0,2}$/, 'That picture could not be read'),
})

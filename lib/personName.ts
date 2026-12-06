import { z } from "zod";

/** Controls, line breaks, zero-width characters and the bidi overrides, embeddings
 *  and isolates: invisible in a list, but they can reorder text so one name reads
 *  as another's. The plain left-to-right and right-to-left marks stay: they are
 *  what pasting from a chat app brings along, and they reorder nothing on their own. */
export const HIDDEN = /[\u0000-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]/;

/** A person's name as typed in a form: trimmed, bounded, and free of hidden characters. */
export const personName = (min: number, max = 80) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !HIDDEN.test(v), { message: "الاسم يحتوي على رموز غير مرئية. اكتبه من جديد." });

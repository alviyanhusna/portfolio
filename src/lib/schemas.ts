import { z } from 'zod';
import { isAllowedMimeType, MAX_UPLOAD_BYTES } from './cloudinary';
import { isValidSlug, sanitizeHttpUrl } from './http';

const optionalHttpUrlSchema = z
  .unknown()
  .transform((val, ctx): string | null => {
    const check = sanitizeHttpUrl(val);
    if (!check.ok) {
      ctx.addIssue({
        code: 'custom',
        message: 'URL must use the http:// or https:// protocol.',
      });
      return z.NEVER;
    }
    return check.value;
  });

const optionalTrimmedStringSchema = z
  .unknown()
  .transform((val): string | null => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  });

const techStackSchema = z
  .unknown()
  .transform((val): string[] => {
    if (!Array.isArray(val)) return [];
    return val
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 30);
  });

export const contactSchema = z.object({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(1, 'Name, email, and message are required.')
    .max(120, 'Name must be at most 120 characters.'),
  email: z
    .string({ error: 'Email is required.' })
    .trim()
    .min(1, 'Name, email, and message are required.')
    .max(180, 'Email must be at most 180 characters.')
    .email('Invalid email format.'),
  message: z
    .string({ error: 'Message is required.' })
    .trim()
    .min(1, 'Name, email, and message are required.')
    .max(2000, 'Message must be at most 2000 characters.'),
  'cf-turnstile-response': z
    .string()
    .trim()
    .optional()
    .default(''),
});

const projectBaseFields = {
  title: z
    .string({ error: 'Project title is required.' })
    .trim()
    .min(1, 'Slug, title, and summary fields are required.')
    .max(180, 'Title must be at most 180 characters.'),
  summary: z
    .string({ error: 'Project summary is required.' })
    .trim()
    .min(1, 'Slug, title, and summary fields are required.')
    .max(2000, 'Summary must be at most 2000 characters.'),
  tech_stack: techStackSchema,
  repo_url: optionalHttpUrlSchema,
  live_url: optionalHttpUrlSchema,
  cover_url: optionalHttpUrlSchema,
  cover_public_id: optionalTrimmedStringSchema,
  is_published: z.boolean().optional().default(true),
  sort_order: z
    .unknown()
    .transform((val): number =>
      typeof val === 'number' && Number.isFinite(val) ? Math.trunc(val) : 0
    ),
};

export const projectCreateSchema = z.object({
  slug: z
    .string({ error: 'Project slug is required.' })
    .trim()
    .min(1, 'Slug, title, and summary fields are required.')
    .refine((val) => isValidSlug(val), {
      message: 'Slug may only contain lowercase letters, numbers, and hyphens (max 120 characters).',
    }),
  ...projectBaseFields,
});

export const projectUpdateSchema = z.object({
  title: z
    .string({ error: 'Project title is required.' })
    .trim()
    .min(1, 'Title and summary fields are required.')
    .max(180, 'Title must be at most 180 characters.'),
  summary: z
    .string({ error: 'Project summary is required.' })
    .trim()
    .min(1, 'Title and summary fields are required.')
    .max(2000, 'Summary must be at most 2000 characters.'),
  tech_stack: projectBaseFields.tech_stack,
  repo_url: projectBaseFields.repo_url,
  live_url: projectBaseFields.live_url,
  cover_url: projectBaseFields.cover_url,
  cover_public_id: projectBaseFields.cover_public_id,
  is_published: projectBaseFields.is_published,
  sort_order: projectBaseFields.sort_order,
});

export const loginSchema = z.object({
  password: z.string().default(''),
  'cf-turnstile-response': z
    .string()
    .trim()
    .optional()
    .default(''),
});

export const uploadSignSchema = z.object({
  mimeType: z
    .string({ error: 'File type is required.' })
    .trim()
    .refine((val) => isAllowedMimeType(val), {
      message: 'File type is not allowed. Use JPEG, PNG, WebP, or PDF.',
    }),
  fileSize: z
    .number({ error: 'Invalid file size.' })
    .finite('Invalid file size.')
    .positive('File size must be between 1 byte and 5 MB.')
    .max(MAX_UPLOAD_BYTES, 'File size must be between 1 byte and 5 MB.'),
  folder: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9/_-]+$/, 'Invalid folder name.')
    .optional()
    .default('portfolio')
    .catch('portfolio'),
});

export function getFirstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message || 'Invalid input data.';
}

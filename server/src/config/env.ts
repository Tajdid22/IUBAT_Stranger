import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  ADMIN_PASSWORD: z
    .string()
    .min(10, 'ADMIN_PASSWORD must be at least 10 characters')
    .refine((v) => v !== 'change-me-please-123', 'Change ADMIN_PASSWORD from the example value'),
  DATA_DIR: z.string().default('./data'),
  REPORT_RETENTION_DAYS: z.coerce.number().int().min(1).default(90),
  REMATCH_COOLDOWN_SECONDS: z.coerce.number().int().min(0).default(120),
  TRUST_PROXY: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('\nInvalid configuration in server/.env:');
  for (const [k, v] of Object.entries(parsed.error.flatten().fieldErrors)) console.error(`  ${k}: ${v?.join(', ')}`);
  console.error('\nCopy server/.env.example to server/.env and fill it in.\n');
  process.exit(1);
}

export const env = parsed.data;
export const origins = env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
export const isProd = env.NODE_ENV === 'production';

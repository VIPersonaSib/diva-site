import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  BOT_TOKEN: z.string().min(1, 'BOT_TOKEN is required'),
  ROP_CHAT_ID: z.string().min(1, 'ROP_CHAT_ID is required'),
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
  // Whitelist Telegram user id, через запятую. Если пусто — бот
  // отвечает всем (только для локальной отладки). В проде ОБЯЗАТЕЛЬНО
  // задавать. См. DEPLOY-BLOCKERS (4).md, замечание 9.
  BOT_ALLOWED_USER_IDS: z.string().default(''),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Адрес Telegram Bot API. В РФ api.telegram.org заблокирован с серверов —
  // указываем посредника за рубежом (reverse proxy на api.telegram.org).
  TELEGRAM_API_ROOT: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().url().default('https://api.telegram.org'),
  ),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;

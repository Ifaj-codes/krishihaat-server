import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function resolveUrl(envKey: string, devFallback: string): string {
  const val = (process.env[envKey] || '').trim().replace(/\/$/, '');
  if (val) return val;
  if (!isProduction) return devFallback;
  throw new Error(`Missing required environment variable in production: ${envKey}`);
}

const clientUrl = resolveUrl('CLIENT_URL', 'http://localhost:3000');
const serverUrl = resolveUrl('SERVER_URL', 'http://localhost:5000');
const betterAuthUrl = resolveUrl('BETTER_AUTH_URL', `${clientUrl}/api/auth`);

const devOrigins = isProduction ? [] : ['http://localhost:3000', 'http://localhost:5000'];

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  isProduction,
  mongodbUri: process.env.MONGODB_URI || '',
  clientUrl,
  serverUrl,
  betterAuthSecret:
    process.env.BETTER_AUTH_SECRET || 'krishihaat-dev-better-auth-secret-change-in-prod-32',
  betterAuthUrl,
  jwtSecret: process.env.JWT_SECRET || 'krishihaat-dev-jwt-secret-change-in-prod-32',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID || '',
  sslcommerzStorePasswd: process.env.SSLCOMMERZ_STORE_PASSWD || '',
  sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  trustedOrigins: Array.from(
    new Set([
      ...devOrigins,
      clientUrl,
      serverUrl,
      ...parseOrigins(process.env.TRUSTED_ORIGINS),
    ])
  ),
};

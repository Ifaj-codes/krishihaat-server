import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || '',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
  serverUrl: (process.env.SERVER_URL || 'http://localhost:5000').replace(/\/$/, ''),
  betterAuthSecret:
    process.env.BETTER_AUTH_SECRET || 'krishihaat-dev-better-auth-secret-change-in-prod-32',
  betterAuthUrl: (process.env.BETTER_AUTH_URL || 'http://localhost:3000/api/auth').replace(/\/$/, ''),
  jwtSecret: process.env.JWT_SECRET || 'krishihaat-dev-jwt-secret-change-in-prod-32',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID || '',
  sslcommerzStorePasswd: process.env.SSLCOMMERZ_STORE_PASSWD || '',
  sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  trustedOrigins: Array.from(
    new Set([
      'http://localhost:3000',
      'http://localhost:5000',
      (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
      (process.env.SERVER_URL || 'http://localhost:5000').replace(/\/$/, ''),
      ...parseOrigins(process.env.TRUSTED_ORIGINS),
    ])
  ),
};

import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import type { Db, MongoClient } from 'mongodb';
import { env } from './env.js';

let authInstance: ReturnType<typeof createBetterAuth> | null = null;

function createBetterAuth(db: Db, client: MongoClient) {
  const hasGoogle = Boolean(env.googleClientId && env.googleClientSecret);

  return betterAuth({
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    trustedOrigins: env.trustedOrigins,
    database: mongodbAdapter(db, {
      client,
      transaction: false,
    }),
    user: {
      modelName: 'users',
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: true,
        },
        phone: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        district: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        address: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        farmName: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        isVerified: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    ...(hasGoogle
      ? {
          socialProviders: {
            google: {
              clientId: env.googleClientId,
              clientSecret: env.googleClientSecret,
            },
          },
        }
      : {}),
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const rawRole = typeof user.role === 'string' ? user.role : 'user';
            const safeRole = rawRole === 'operator' ? 'operator' : 'user';
            return {
              data: {
                ...user,
                role: safeRole,
                isVerified: false,
                phone: typeof user.phone === 'string' ? user.phone : '',
                district: typeof user.district === 'string' ? user.district : '',
                address: typeof user.address === 'string' ? user.address : '',
                farmName:
                  safeRole === 'operator' && typeof user.farmName === 'string'
                    ? user.farmName
                    : '',
              },
            };
          },
        },
      },
    },
  });
}

export function initAuth(db: Db, client: MongoClient) {
  if (!authInstance) {
    authInstance = createBetterAuth(db, client);
  }
  return authInstance;
}

export function getAuth() {
  if (!authInstance) {
    throw new Error('Auth has not been initialized yet. Ensure connectDB() ran first.');
  }
  return authInstance;
}

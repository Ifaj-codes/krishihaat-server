import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { getAuth, initAuth } from './config/auth.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { signJwtToken } from './middlewares/auth.middleware.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { aiRouter } from './modules/ai/ai.route.js';
import {
  adminRouter,
  operatorRouter,
  userStatsRouter,
} from './modules/analytics/analytics.route.js';
import { batchRouter } from './modules/batch/batch.route.js';
import { cropRouter } from './modules/crop/crop.route.js';
import { orderRouter } from './modules/order/order.route.js';
import { paymentRouter } from './modules/payment/payment.route.js';
import { UserModel } from './modules/user/user.model.js';
import { userRouter } from './modules/user/user.route.js';

const app = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.trustedOrigins.includes(origin.replace(/\/$/, ''))) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  })
);

// Ensure MongoDB + BetterAuth are initialized before any route runs (safe for Vercel serverless)
app.use(async (_req, _res, next) => {
  try {
    const { db, client } = await connectDB();
    initAuth(db, client);
    next();
  } catch (err) {
    next(err);
  }
});

// Exchange active BetterAuth session for a signed JWT (used by Challenge 2 Bearer auth)
app.get('/api/auth/token', async (req: Request, res: Response) => {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.email) {
      res.status(401).json({ success: false, message: 'No active session found.' });
      return;
    }

    const dbUser = await UserModel.findOne({
      email: session.user.email.toLowerCase(),
    }).lean();

    if (!dbUser) {
      res.status(404).json({ success: false, message: 'User record not found.' });
      return;
    }

    const token = signJwtToken({
      email: dbUser.email,
      id: String(dbUser._id),
      role: dbUser.role,
    });

    res.json({
      success: true,
      token,
      user: dbUser,
    });
  } catch (err) {
    console.error('Token exchange error:', err);
    res.status(500).json({ success: false, message: 'Failed to issue access token.' });
  }
});

// BetterAuth mount MUST come before express.json()
app.all('/api/auth/*splat', (req, res) => {
  const auth = getAuth();
  return toNodeHandler(auth)(req, res);
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    name: 'KrishiHaat API Server',
    version: '1.0.0',
    status: 'healthy',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/users', userRouter);
app.use('/api/user', userStatsRouter);
app.use('/api/operator', operatorRouter);
app.use('/api/admin', adminRouter);
app.use('/api/crops', cropRouter);
app.use('/api/batches', batchRouter);
app.use('/api/orders', orderRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/ai', aiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

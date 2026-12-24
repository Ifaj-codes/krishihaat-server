import { Router } from 'express';
import {
  optionalVerifyToken,
  verifyToken,
  verifyUser,
  verifyVerifiedOperator,
} from '../../middlewares/auth.middleware.js';
import { createRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { batchWriter, cropGuide, harvestAssistant } from './ai.controller.js';

export const aiRouter = Router();

const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });

aiRouter.post('/harvest-assistant', aiRateLimiter, optionalVerifyToken, harvestAssistant);
aiRouter.post('/crop-guide', aiRateLimiter, verifyToken, verifyUser, cropGuide);
aiRouter.post('/batch-writer', aiRateLimiter, verifyToken, verifyVerifiedOperator, batchWriter);

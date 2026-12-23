import { Router } from 'express';
import {
  verifyToken,
  verifyUser,
  verifyVerifiedOperator,
} from '../../middlewares/auth.middleware.js';
import { batchWriter, cropGuide, harvestAssistant } from './ai.controller.js';

export const aiRouter = Router();

aiRouter.post('/harvest-assistant', verifyToken, verifyUser, harvestAssistant);
aiRouter.post('/crop-guide', verifyToken, verifyUser, cropGuide);
aiRouter.post('/batch-writer', verifyToken, verifyVerifiedOperator, batchWriter);

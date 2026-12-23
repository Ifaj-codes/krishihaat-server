import { Router } from 'express';
import {
  verifyOperator,
  verifyToken,
  verifyVerifiedOperator,
} from '../../middlewares/auth.middleware.js';
import {
  createBatch,
  deleteBatch,
  getBatchById,
  getBatches,
  getBatchOrders,
  getMyBatches,
  updateBatch,
  updateBatchStatus,
} from './batch.controller.js';

export const batchRouter = Router();

batchRouter.get('/', getBatches);
batchRouter.get('/my', verifyToken, verifyOperator, getMyBatches);
batchRouter.get('/:id', getBatchById);
batchRouter.post('/', verifyToken, verifyVerifiedOperator, createBatch);
batchRouter.patch('/:id', verifyToken, verifyVerifiedOperator, updateBatch);
batchRouter.delete('/:id', verifyToken, verifyVerifiedOperator, deleteBatch);
batchRouter.patch('/:id/status', verifyToken, verifyVerifiedOperator, updateBatchStatus);
batchRouter.get('/:id/orders', verifyToken, verifyOperator, getBatchOrders);

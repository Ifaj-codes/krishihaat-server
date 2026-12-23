import { Router } from 'express';
import {
  verifyAdmin,
  verifyOperator,
  verifyToken,
  verifyUser,
} from '../../middlewares/auth.middleware.js';
import {
  getAllUsersAdmin,
  toggleVerifyOperatorAdmin,
} from '../user/user.controller.js';
import {
  getAdminBatches,
  getAdminPayments,
  getAdminStats,
  getOperatorStats,
  getUserStats,
} from './analytics.controller.js';

export const userStatsRouter = Router();
userStatsRouter.get('/stats', verifyToken, verifyUser, getUserStats);

export const operatorRouter = Router();
operatorRouter.get('/stats', verifyToken, verifyOperator, getOperatorStats);

export const adminRouter = Router();
adminRouter.use(verifyToken, verifyAdmin);
adminRouter.get('/stats', getAdminStats);
adminRouter.get('/users', getAllUsersAdmin);
adminRouter.patch('/users/:id/verify', toggleVerifyOperatorAdmin);
adminRouter.get('/batches', getAdminBatches);
adminRouter.get('/payments', getAdminPayments);

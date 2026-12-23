import { Router } from 'express';
import { verifyToken, verifyUser } from '../../middlewares/auth.middleware.js';
import {
  createOrder,
  getMyOrders,
  getOrderByTranId,
  submitOrderReview,
} from './order.controller.js';

export const orderRouter = Router();

orderRouter.post('/', verifyToken, verifyUser, createOrder);
orderRouter.get('/my', verifyToken, verifyUser, getMyOrders);
orderRouter.get('/by-tran/:tranId', verifyToken, verifyUser, getOrderByTranId);
orderRouter.patch('/:id/review', verifyToken, verifyUser, submitOrderReview);

import { Router } from 'express';
import { verifyToken, verifyUser } from '../../middlewares/auth.middleware.js';
import {
  getMyPayments,
  paymentCancel,
  paymentFail,
  paymentIpn,
  paymentSuccess,
} from './payment.controller.js';

export const paymentRouter = Router();

paymentRouter.get('/my', verifyToken, verifyUser, getMyPayments);

paymentRouter.post('/success', paymentSuccess);
paymentRouter.get('/success', paymentSuccess);

paymentRouter.post('/fail', paymentFail);
paymentRouter.get('/fail', paymentFail);

paymentRouter.post('/cancel', paymentCancel);
paymentRouter.get('/cancel', paymentCancel);

paymentRouter.post('/ipn', paymentIpn);

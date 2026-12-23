import { Router } from 'express';
import { verifyToken } from '../../middlewares/auth.middleware.js';
import { getMyProfile, updateMyProfile } from './user.controller.js';

export const userRouter = Router();

userRouter.get('/me', verifyToken, getMyProfile);
userRouter.patch('/profile', verifyToken, updateMyProfile);

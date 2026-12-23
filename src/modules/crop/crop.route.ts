import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares/auth.middleware.js';
import { createCrop, deleteCrop, getCrops, updateCrop } from './crop.controller.js';

export const cropRouter = Router();

cropRouter.get('/', getCrops);
cropRouter.post('/', verifyToken, verifyAdmin, createCrop);
cropRouter.patch('/:id', verifyToken, verifyAdmin, updateCrop);
cropRouter.delete('/:id', verifyToken, verifyAdmin, deleteCrop);

import type { Request, Response } from 'express';
import * as cropService from './crop.service.js';

export async function getCrops(req: Request, res: Response) {
  const includeInactive = req.query.all === 'true';
  const crops = await cropService.listCrops(includeInactive);
  res.json({ success: true, crops });
}

export async function createCrop(req: Request, res: Response) {
  const crop = await cropService.createCrop(req.body);
  res.status(201).json({ success: true, message: 'Crop created successfully.', crop });
}

export async function updateCrop(req: Request, res: Response) {
  const crop = await cropService.updateCrop(String(req.params.id), req.body);
  res.json({ success: true, message: 'Crop updated successfully.', crop });
}

export async function deleteCrop(req: Request, res: Response) {
  await cropService.deleteCrop(String(req.params.id));
  res.json({ success: true, message: 'Crop deleted successfully.' });
}

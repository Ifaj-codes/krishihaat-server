import type { Request, Response } from 'express';
import * as analyticsService from './analytics.service.js';

export async function getUserStats(req: Request, res: Response) {
  const stats = await analyticsService.getUserStats(req.dbUser!.email);
  res.json({ success: true, stats });
}

export async function getOperatorStats(req: Request, res: Response) {
  const stats = await analyticsService.getOperatorStats(req.dbUser!.email);
  res.json({ success: true, stats });
}

export async function getAdminStats(_req: Request, res: Response) {
  const stats = await analyticsService.getAdminStats();
  res.json({ success: true, stats });
}

export async function getAdminBatches(req: Request, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const batches = await analyticsService.listAllBatchesAdmin(status);
  res.json({ success: true, batches });
}

export async function getAdminPayments(req: Request, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const result = await analyticsService.listAllPaymentsAdmin(status);
  res.json({ success: true, ...result });
}

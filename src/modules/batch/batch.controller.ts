import type { Request, Response } from 'express';
import type { BatchStatus } from './batch.model.js';
import * as batchService from './batch.service.js';

export async function getBatches(req: Request, res: Response) {
  const result = await batchService.listBatches({
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    district: typeof req.query.district === 'string' ? req.query.district : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    availableOnly:
      typeof req.query.availableOnly === 'string' ? req.query.availableOnly : undefined,
    sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
    page: typeof req.query.page === 'string' ? req.query.page : undefined,
    limit: typeof req.query.limit === 'string' ? req.query.limit : undefined,
  });
  res.json({ success: true, ...result });
}

export async function getBatchById(req: Request, res: Response) {
  const result = await batchService.getBatchById(String(req.params.id));
  res.json({ success: true, ...result });
}

export async function getMyBatches(req: Request, res: Response) {
  const batches = await batchService.listMyBatches(req.dbUser!.email);
  res.json({ success: true, batches });
}

export async function createBatch(req: Request, res: Response) {
  const batch = await batchService.createBatch(req.body, req.dbUser!);
  res.status(201).json({ success: true, message: 'Harvest batch created successfully.', batch });
}

export async function updateBatch(req: Request, res: Response) {
  const batch = await batchService.updateBatch(
    String(req.params.id),
    req.body,
    req.dbUser!.email
  );
  res.json({ success: true, message: 'Harvest batch updated successfully.', batch });
}

export async function deleteBatch(req: Request, res: Response) {
  await batchService.deleteBatch(String(req.params.id), req.dbUser!.email);
  res.json({ success: true, message: 'Harvest batch deleted successfully.' });
}

export async function updateBatchStatus(req: Request, res: Response) {
  const { status } = req.body as { status: BatchStatus };
  const batch = await batchService.updateBatchStatus(
    String(req.params.id),
    status,
    req.dbUser!.email
  );
  res.json({ success: true, message: `Batch status updated to ${status}.`, batch });
}

export async function getBatchOrders(req: Request, res: Response) {
  const result = await batchService.getBatchOrdersForOperator(
    String(req.params.id),
    req.dbUser!.email
  );
  res.json({ success: true, ...result });
}

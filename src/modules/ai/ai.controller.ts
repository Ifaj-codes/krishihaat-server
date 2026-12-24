import type { Request, Response } from 'express';
import * as aiService from './ai.service.js';

export async function harvestAssistant(req: Request, res: Response) {
  const { question, message, history } = req.body as {
    question?: string;
    message?: string;
    history?: unknown;
  };
  const promptText = typeof question === 'string' ? question : message || '';
  const result = await aiService.askHarvestAssistant(promptText, history, req.dbUser);
  res.json({ success: true, ...result });
}

export async function batchWriter(req: Request, res: Response) {
  const { cropId, district, keywords } = req.body as {
    cropId: string;
    district: string;
    keywords?: string;
  };
  const result = await aiService.generateBatchCopyAndPrice({ cropId, district, keywords });
  res.json({ success: true, ...result });
}

export async function cropGuide(req: Request, res: Response) {
  const { batchId } = req.body as { batchId: string };
  const result = await aiService.getCropStorageAndRecipes(batchId);
  res.json({ success: true, ...result });
}

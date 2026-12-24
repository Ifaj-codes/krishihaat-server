import type { Request, Response } from 'express';
import * as paymentService from './payment.service.js';

function extractPayload(req: Request) {
  return {
    tran_id: String(req.body?.tran_id || req.query?.tran_id || ''),
    val_id: String(req.body?.val_id || req.query?.val_id || ''),
    card_type: String(req.body?.card_type || req.query?.card_type || ''),
    amount: String(req.body?.amount || req.query?.amount || ''),
    status: String(req.body?.status || req.query?.status || ''),
  };
}

export async function paymentSuccess(req: Request, res: Response) {
  const redirectUrl = await paymentService.handlePaymentSuccess(extractPayload(req));
  res.redirect(303, redirectUrl);
}

export async function paymentFail(req: Request, res: Response) {
  const redirectUrl = await paymentService.handlePaymentFailOrCancel(
    extractPayload(req),
    'FAILED'
  );
  res.redirect(303, redirectUrl);
}

export async function paymentCancel(req: Request, res: Response) {
  const redirectUrl = await paymentService.handlePaymentFailOrCancel(
    extractPayload(req),
    'CANCELLED'
  );
  res.redirect(303, redirectUrl);
}

export async function paymentIpn(req: Request, res: Response) {
  const payload = extractPayload(req);
  if (payload.status === 'VALID' || payload.status === 'VALIDATED') {
    await paymentService.handlePaymentSuccess(payload);
  } else if (payload.status === 'FAILED') {
    await paymentService.handlePaymentFailOrCancel(payload, 'FAILED');
  } else if (payload.status === 'CANCELLED') {
    await paymentService.handlePaymentFailOrCancel(payload, 'CANCELLED');
  }
  res.status(200).json({ received: true });
}

export async function getMyPayments(req: Request, res: Response) {
  const payments = await paymentService.listMyPayments(req.dbUser!.email);
  res.json({ success: true, payments });
}

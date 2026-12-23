import type { Request, Response } from 'express';
import * as orderService from './order.service.js';

export async function createOrder(req: Request, res: Response) {
  const result = await orderService.createOrderAndInitPayment(req.body, req.dbUser!);
  res.status(201).json({
    success: true,
    message: 'Order created. Redirecting to SSLCommerz payment gateway.',
    ...result,
  });
}

export async function getMyOrders(req: Request, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const orders = await orderService.listMyOrders(req.dbUser!.email, status);
  res.json({ success: true, orders });
}

export async function getOrderByTranId(req: Request, res: Response) {
  const result = await orderService.getOrderByTranId(
    String(req.params.tranId),
    req.dbUser!.email
  );
  res.json({ success: true, ...result });
}

export async function submitOrderReview(req: Request, res: Response) {
  const { rating, review } = req.body as { rating: number; review: string };
  const order = await orderService.addOrderReview(
    String(req.params.id),
    req.dbUser!.email,
    rating,
    review
  );
  res.json({ success: true, message: 'Thank you for your review!', order });
}

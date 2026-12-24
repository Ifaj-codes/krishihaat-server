import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/apiError.js';
import { BatchModel } from '../batch/batch.model.js';
import { PaymentModel } from '../payment/payment.model.js';
import type { IUser } from '../user/user.model.js';
import { OrderModel } from './order.model.js';

interface CreateOrderInput {
  batchId: string;
  quantityKg: number;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
}

export async function createOrderAndInitPayment(input: CreateOrderInput, buyer: IUser) {
  const { batchId, buyerPhone, deliveryAddress, deliveryDistrict } = input;
  const quantityKg = Number(input.quantityKg);

  if (!batchId || !buyerPhone?.trim() || !deliveryAddress?.trim() || !deliveryDistrict?.trim()) {
    throw new AppError(
      400,
      'Batch, phone number, delivery district, and delivery address are required.'
    );
  }

  if (!mongoose.isValidObjectId(batchId)) {
    throw new AppError(400, 'Invalid harvest batch identifier.');
  }

  if (!Number.isInteger(quantityKg) || quantityKg <= 0) {
    throw new AppError(400, 'Order quantity must be a whole number of kg.');
  }

  const batch = await BatchModel.findById(batchId);
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  if (batch.status !== 'open') {
    throw new AppError(400, 'This harvest batch is no longer open for pre-orders.');
  }
  if (new Date(batch.harvestDate).getTime() <= Date.now()) {
    throw new AppError(400, 'Pre-orders for this harvest batch have closed.');
  }
  if (batch.availableKg <= 0) {
    throw new AppError(400, 'This harvest batch is Sold Out.');
  }
  if (quantityKg < batch.minOrderKg) {
    throw new AppError(400, `Minimum pre-order quantity is ${batch.minOrderKg} kg.`);
  }
  if (quantityKg > batch.availableKg) {
    throw new AppError(400, `Only ${batch.availableKg} kg left in this batch.`);
  }

  if (!env.sslcommerzStoreId || !env.sslcommerzStorePasswd) {
    throw new AppError(500, 'SSLCommerz credentials are not configured on the server.');
  }

  // Always compute totalAmount strictly on the server
  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;
  const tranId = `KH-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const order = await OrderModel.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email.toLowerCase(),
    buyerPhone: buyerPhone.trim(),
    deliveryAddress: deliveryAddress.trim(),
    deliveryDistrict: deliveryDistrict.trim(),
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
    tranId,
  });

  const sslBaseUrl = env.sslcommerzIsLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';

  const payload = new URLSearchParams({
    store_id: env.sslcommerzStoreId,
    store_passwd: env.sslcommerzStorePasswd,
    total_amount: String(totalAmount),
    currency: 'BDT',
    tran_id: tranId,
    success_url: `${env.serverUrl}/api/payments/success`,
    fail_url: `${env.serverUrl}/api/payments/fail`,
    cancel_url: `${env.serverUrl}/api/payments/cancel`,
    ipn_url: `${env.serverUrl}/api/payments/ipn`,
    shipping_method: 'Courier',
    product_name: batch.title.slice(0, 200),
    product_category: batch.category,
    product_profile: 'physical-goods',
    cus_name: buyer.name,
    cus_email: buyer.email,
    cus_add1: deliveryAddress.trim(),
    cus_city: deliveryDistrict.trim(),
    cus_country: 'Bangladesh',
    cus_phone: buyerPhone.trim(),
    ship_name: buyer.name,
    ship_add1: deliveryAddress.trim(),
    ship_city: deliveryDistrict.trim(),
    ship_postcode: '1000',
    ship_country: 'Bangladesh',
  });

  let sslResponse: globalThis.Response;
  let sslData: { status?: string; GatewayPageURL?: string; failedreason?: string };

  try {
    sslResponse = await fetch(`${sslBaseUrl}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload.toString(),
      signal: AbortSignal.timeout(15000),
    });
    sslData = (await sslResponse.json()) as {
      status?: string;
      GatewayPageURL?: string;
      failedreason?: string;
    };
  } catch {
    order.status = 'failed';
    await order.save();
    throw new AppError(502, 'Could not reach SSLCommerz payment gateway. Please try again.');
  }

  if (!sslResponse.ok || sslData.status !== 'SUCCESS' || !sslData.GatewayPageURL) {
    order.status = 'failed';
    await order.save();
    throw new AppError(
      502,
      sslData.failedreason || 'Failed to initiate SSLCommerz payment session.'
    );
  }

  return {
    order,
    GatewayPageURL: sslData.GatewayPageURL,
  };
}

export async function listMyOrders(buyerEmail: string, statusFilter?: string) {
  const query: Record<string, unknown> = { buyerEmail: buyerEmail.toLowerCase() };
  if (statusFilter && statusFilter !== 'all') {
    query.status = statusFilter;
  }
  return OrderModel.find(query).sort({ createdAt: -1 }).lean();
}

export async function getOrderByTranId(tranId: string, buyerEmail: string) {
  const order = await OrderModel.findOne({
    tranId,
    buyerEmail: buyerEmail.toLowerCase(),
  }).lean();
  if (!order) {
    throw new AppError(404, 'Order not found.');
  }
  const payment = await PaymentModel.findOne({ tranId }).sort({ createdAt: -1 }).lean();
  return { order, payment };
}

export async function addOrderReview(
  orderId: string,
  buyerEmail: string,
  rating: number,
  reviewText: string
) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, 'Invalid order identifier.');
  }

  const numRating = Number(rating);
  if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
    throw new AppError(400, 'Rating must be between 1 and 5.');
  }

  const order = await OrderModel.findById(orderId);
  if (!order) {
    throw new AppError(404, 'Order not found.');
  }
  if (order.buyerEmail !== buyerEmail.toLowerCase()) {
    throw new AppError(403, 'Forbidden: You can only review your own orders.');
  }
  if (order.status !== 'delivered') {
    throw new AppError(400, 'You can review a batch only after the order is delivered.');
  }

  order.rating = Math.round(numRating);
  order.review = reviewText?.trim() || '';
  order.reviewedAt = new Date();
  await order.save();

  const [agg] = await OrderModel.aggregate<{ avgRating: number; reviewCount: number }>([
    {
      $match: {
        batchId: new mongoose.Types.ObjectId(order.batchId),
        rating: { $gte: 1 },
      },
    },
    {
      $group: {
        _id: '$batchId',
        avgRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  if (agg) {
    await BatchModel.updateOne(
      { _id: order.batchId },
      {
        $set: {
          avgRating: Number(agg.avgRating.toFixed(1)),
          reviewCount: agg.reviewCount,
        },
      }
    );
  }

  return order;
}

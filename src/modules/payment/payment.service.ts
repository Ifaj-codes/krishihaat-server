import { env } from '../../config/env.js';
import { BatchModel } from '../batch/batch.model.js';
import { OrderModel } from '../order/order.model.js';
import { PaymentModel } from './payment.model.js';

interface SSLCommerzCallbackPayload {
  tran_id?: string;
  val_id?: string;
  card_type?: string;
  amount?: string;
  status?: string;
}

interface SSLCommerzValidationResponse {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string;
  card_type?: string;
}

async function validateWithSSLCommerz(valId: string): Promise<SSLCommerzValidationResponse> {
  const sslBaseUrl = env.sslcommerzIsLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';

  const url = `${sslBaseUrl}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(
    valId
  )}&store_id=${encodeURIComponent(env.sslcommerzStoreId)}&store_passwd=${encodeURIComponent(
    env.sslcommerzStorePasswd
  )}&format=json`;

  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    throw new Error('Failed to reach SSLCommerz validation server.');
  }
  return (await response.json()) as SSLCommerzValidationResponse;
}

export async function handlePaymentSuccess(payload: SSLCommerzCallbackPayload): Promise<string> {
  const tranId = payload.tran_id || '';
  const valId = payload.val_id || '';

  if (!tranId || !valId) {
    return `${env.clientUrl}/payment/fail?reason=missing_params`;
  }

  const order = await OrderModel.findOne({ tranId });
  if (!order) {
    return `${env.clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&reason=order_not_found`;
  }

  if (order.paymentStatus === 'paid') {
    return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=confirmed`;
  }
  if (order.paymentStatus === 'refund_pending') {
    return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=refund_pending`;
  }

  let validation: SSLCommerzValidationResponse;
  try {
    validation = await validateWithSSLCommerz(valId);
  } catch {
    return `${env.clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&reason=validation_error`;
  }

  const validStatus = validation.status === 'VALID' || validation.status === 'VALIDATED';
  const amountMatches = Math.abs(Number(validation.amount) - order.totalAmount) < 0.01;
  const tranMatches = validation.tran_id === order.tranId;

  if (!validStatus || !amountMatches || !tranMatches) {
    const failedOrder = await OrderModel.findOneAndUpdate(
      { _id: order._id, status: 'pending', paymentStatus: 'unpaid' },
      { $set: { status: 'failed' } },
      { returnDocument: 'after' }
    );
    if (failedOrder) {
      const existingFailed = await PaymentModel.exists({ tranId: order.tranId, status: 'FAILED' });
      if (!existingFailed) {
        await PaymentModel.create({
          orderId: order._id,
          batchId: order.batchId,
          tranId: order.tranId,
          valId,
          amount: order.totalAmount,
          currency: 'BDT',
          status: 'FAILED',
          cardType: validation.card_type || payload.card_type || '',
          buyerEmail: order.buyerEmail,
          operatorEmail: order.operatorEmail,
          cropName: order.cropName,
        });
      }
    }
    return `${env.clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&reason=validation_failed`;
  }

  // Atomically claim the pending/unpaid order so concurrent callbacks (success + IPN) cannot double-process
  const claimedOrder = await OrderModel.findOneAndUpdate(
    { _id: order._id, status: 'pending', paymentStatus: 'unpaid' },
    { $set: { paymentStatus: 'paid' } },
    { returnDocument: 'after' }
  );

  if (!claimedOrder) {
    const latest = await OrderModel.findById(order._id).lean();
    const outcome = latest?.paymentStatus === 'refund_pending' ? 'refund_pending' : 'confirmed';
    return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=${outcome}`;
  }

  try {
    await PaymentModel.create({
      orderId: claimedOrder._id,
      batchId: claimedOrder.batchId,
      tranId: claimedOrder.tranId,
      valId: validation.val_id || valId,
      amount: claimedOrder.totalAmount,
      currency: 'BDT',
      status: 'VALID',
      cardType: validation.card_type || payload.card_type || 'SSLCommerz',
      buyerEmail: claimedOrder.buyerEmail,
      operatorEmail: claimedOrder.operatorEmail,
      cropName: claimedOrder.cropName,
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
      const latest = await OrderModel.findById(claimedOrder._id).lean();
      const outcome = latest?.paymentStatus === 'refund_pending' ? 'refund_pending' : 'confirmed';
      return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=${outcome}`;
    }
    // Roll back provisional claim if unexpected DB error before stock decrement
    await OrderModel.updateOne(
      { _id: claimedOrder._id, status: 'pending' },
      { $set: { paymentStatus: 'unpaid' } }
    );
    throw err;
  }

  // Challenge 4: Atomic conditional decrement prevents overselling
  const updatedBatch = await BatchModel.findOneAndUpdate(
    {
      _id: claimedOrder.batchId,
      status: 'open',
      availableKg: { $gte: claimedOrder.quantityKg },
    },
    { $inc: { availableKg: -claimedOrder.quantityKg } },
    { returnDocument: 'after' }
  );

  if (!updatedBatch) {
    await OrderModel.updateOne(
      { _id: claimedOrder._id },
      { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
    );
    return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=refund_pending`;
  }

  await OrderModel.updateOne(
    { _id: claimedOrder._id },
    { $set: { status: 'confirmed', paymentStatus: 'paid' } }
  );
  return `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&outcome=confirmed`;
}

export async function handlePaymentFailOrCancel(
  payload: SSLCommerzCallbackPayload,
  kind: 'FAILED' | 'CANCELLED'
): Promise<string> {
  const tranId = payload.tran_id || '';
  const targetPath = kind === 'FAILED' ? '/payment/fail' : '/payment/cancel';

  if (tranId) {
    const order = await OrderModel.findOneAndUpdate(
      { tranId, status: 'pending', paymentStatus: 'unpaid' },
      { $set: { status: 'failed' } },
      { returnDocument: 'after' }
    );

    if (order) {
      const existing = await PaymentModel.exists({ tranId, status: kind });
      if (!existing) {
        await PaymentModel.create({
          orderId: order._id,
          batchId: order.batchId,
          tranId: order.tranId,
          valId: '',
          amount: order.totalAmount,
          currency: 'BDT',
          status: kind,
          cardType: payload.card_type || '',
          buyerEmail: order.buyerEmail,
          operatorEmail: order.operatorEmail,
          cropName: order.cropName,
        });
      }
    }
  }

  return `${env.clientUrl}${targetPath}${tranId ? `?tranId=${encodeURIComponent(tranId)}` : ''}`;
}

export async function listMyPayments(buyerEmail: string) {
  return PaymentModel.find({ buyerEmail: buyerEmail.toLowerCase() })
    .sort({ createdAt: -1 })
    .lean();
}

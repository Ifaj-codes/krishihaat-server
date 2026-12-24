import mongoose from 'mongoose';
import { AppError } from '../../utils/apiError.js';
import { CropModel } from '../crop/crop.model.js';
import { OrderModel } from '../order/order.model.js';
import type { IUser } from '../user/user.model.js';
import { BATCH_STATUSES, BatchModel, type BatchStatus } from './batch.model.js';

interface BatchListParams {
  search?: string;
  category?: string;
  district?: string;
  status?: string;
  availableOnly?: string;
  sort?: string;
  page?: string | number;
  limit?: string | number;
}

interface BatchCreateInput {
  cropId: string;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: string;
  totalKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/.+/i.test(url.trim());
}

const VALID_SORTS = ['newest', 'price-asc', 'price-desc', 'harvest-asc'] as const;

export async function listBatches(params: BatchListParams) {
  const query: Record<string, unknown> = {};

  if (params.status && params.status !== 'all') {
    if (!BATCH_STATUSES.includes(params.status as BatchStatus)) {
      throw new AppError(400, 'Invalid batch status filter.');
    }
    query.status = params.status;
  } else if (!params.status) {
    query.status = 'open';
  }

  if (params.availableOnly === 'true') {
    query.availableKg = { $gt: 0 };
  }

  if (params.search && params.search.trim()) {
    const rx = new RegExp(escapeRegex(params.search.trim()), 'i');
    query.$or = [{ title: rx }, { cropName: rx }];
  }

  if (params.category && params.category.trim() && params.category !== 'all') {
    query.category = params.category.trim();
  }

  if (params.district && params.district.trim() && params.district !== 'all') {
    query.district = new RegExp(`^${escapeRegex(params.district.trim())}$`, 'i');
  }

  if (params.sort && !VALID_SORTS.includes(params.sort as (typeof VALID_SORTS)[number])) {
    throw new AppError(400, 'Invalid sort parameter.');
  }

  let sortBy: Record<string, 1 | -1> = { createdAt: -1 };
  if (params.sort === 'price-asc') {
    sortBy = { pricePerKg: 1, createdAt: -1 };
  } else if (params.sort === 'price-desc') {
    sortBy = { pricePerKg: -1, createdAt: -1 };
  } else if (params.sort === 'harvest-asc') {
    sortBy = { harvestDate: 1, createdAt: -1 };
  }

  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit)) || 9));

  const [batches, total] = await Promise.all([
    BatchModel.find(query)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BatchModel.countDocuments(query),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getBatchById(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  const batch = await BatchModel.findById(id).lean();
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }

  const reviews = await OrderModel.find({
    batchId: batch._id,
    rating: { $gte: 1 },
  })
    .select('buyerName rating review reviewedAt quantityKg')
    .sort({ reviewedAt: -1 })
    .limit(20)
    .lean();

  return { batch, reviews };
}

export async function listMyBatches(operatorEmail: string) {
  return BatchModel.find({ operatorEmail: operatorEmail.toLowerCase() })
    .sort({ createdAt: -1 })
    .lean();
}

export async function createBatch(input: BatchCreateInput, operator: IUser) {
  if (!mongoose.isValidObjectId(input.cropId)) {
    throw new AppError(400, 'Invalid crop identifier.');
  }
  const crop = await CropModel.findById(input.cropId);
  if (!crop) {
    throw new AppError(404, 'Selected crop does not exist.');
  }
  if (!crop.isActive) {
    throw new AppError(400, 'Inactive crops cannot be used for new harvest batches.');
  }

  const harvestDate = new Date(input.harvestDate);
  if (Number.isNaN(harvestDate.getTime()) || harvestDate.getTime() <= Date.now()) {
    throw new AppError(400, 'Harvest date must be a valid future date.');
  }

  const totalKg = Number(input.totalKg);
  const pricePerKg = Number(input.pricePerKg);
  const minOrderKg = Number(input.minOrderKg);
  const deliveryCharge = Number(input.deliveryCharge);

  if (!Number.isInteger(totalKg) || totalKg <= 0) {
    throw new AppError(400, 'Total kg must be a positive whole number.');
  }
  if (Number.isNaN(pricePerKg) || pricePerKg <= 0) {
    throw new AppError(400, 'Price per kg must be a positive number.');
  }
  if (!Number.isInteger(minOrderKg) || minOrderKg <= 0 || minOrderKg > totalKg) {
    throw new AppError(400, 'Minimum order must be a positive whole number not exceeding total kg.');
  }
  if (Number.isNaN(deliveryCharge) || deliveryCharge < 0) {
    throw new AppError(400, 'Delivery charge must be 0 or greater.');
  }

  if (!input.title?.trim() || !input.description?.trim() || !input.image?.trim() || !input.district?.trim()) {
    throw new AppError(400, 'Title, description, image, and district are required.');
  }
  if (!isSafeHttpUrl(input.image)) {
    throw new AppError(400, 'Batch image must be a valid http or https URL.');
  }

  return BatchModel.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: input.title.trim(),
    description: input.description.trim(),
    image: input.image.trim(),
    district: input.district.trim(),
    harvestDate,
    totalKg,
    availableKg: totalKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status: 'open',
    operatorName: operator.name,
    operatorEmail: operator.email.toLowerCase(),
    farmName: operator.farmName?.trim() || operator.name,
  });
}

export async function updateBatch(
  id: string,
  input: Partial<BatchCreateInput>,
  operatorEmail: string
) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid batch identifier.');
  }
  const batch = await BatchModel.findById(id);
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new AppError(403, 'Forbidden: You can only edit your own batches.');
  }
  if (batch.status !== 'open') {
    throw new AppError(400, 'Only open batches can be edited.');
  }

  const soldKg = batch.totalKg - batch.availableKg;

  if (typeof input.title === 'string' && input.title.trim()) batch.title = input.title.trim();
  if (typeof input.description === 'string' && input.description.trim()) {
    batch.description = input.description.trim();
  }
  if (typeof input.image === 'string' && input.image.trim()) {
    if (!isSafeHttpUrl(input.image)) {
      throw new AppError(400, 'Batch image must be a valid http or https URL.');
    }
    batch.image = input.image.trim();
  }
  if (typeof input.district === 'string' && input.district.trim()) {
    batch.district = input.district.trim();
  }
  if (typeof input.harvestDate === 'string') {
    const dt = new Date(input.harvestDate);
    if (Number.isNaN(dt.getTime()) || dt.getTime() <= Date.now()) {
      throw new AppError(400, 'Harvest date must be a valid future date.');
    }
    batch.harvestDate = dt;
  }
  if (input.pricePerKg !== undefined) {
    const p = Number(input.pricePerKg);
    if (Number.isNaN(p) || p <= 0) throw new AppError(400, 'Price per kg must be positive.');
    batch.pricePerKg = p;
  }
  if (input.deliveryCharge !== undefined) {
    const d = Number(input.deliveryCharge);
    if (Number.isNaN(d) || d < 0) throw new AppError(400, 'Delivery charge must be 0 or greater.');
    batch.deliveryCharge = d;
  }
  if (input.totalKg !== undefined) {
    const nextTotal = Number(input.totalKg);
    if (!Number.isInteger(nextTotal) || nextTotal < soldKg || nextTotal <= 0) {
      throw new AppError(
        400,
        `Total kg cannot be set lower than already sold kg (${soldKg} kg).`
      );
    }
    batch.totalKg = nextTotal;
    batch.availableKg = nextTotal - soldKg;
  }
  if (input.minOrderKg !== undefined) {
    const minKg = Number(input.minOrderKg);
    if (!Number.isInteger(minKg) || minKg <= 0 || minKg > batch.totalKg) {
      throw new AppError(400, 'Minimum order must be positive and not exceed total kg.');
    }
    batch.minOrderKg = minKg;
  }

  await batch.save();
  return batch;
}

export async function deleteBatch(id: string, operatorEmail: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid batch identifier.');
  }
  const batch = await BatchModel.findById(id);
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new AppError(403, 'Forbidden: You can only delete your own batches.');
  }

  const hasConfirmedOrders = await OrderModel.exists({
    batchId: batch._id,
    status: { $in: ['confirmed', 'dispatched', 'delivered'] },
  });
  if (hasConfirmedOrders) {
    throw new AppError(
      400,
      'Cannot delete a batch that already has confirmed, dispatched, or delivered orders.'
    );
  }

  await BatchModel.deleteOne({ _id: batch._id });
  return { deleted: true };
}

export async function updateBatchStatus(
  id: string,
  nextStatus: BatchStatus,
  operatorEmail: string
) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid batch identifier.');
  }
  const batch = await BatchModel.findById(id);
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new AppError(403, 'Forbidden: You can only manage status of your own batches.');
  }

  const current = batch.status as BatchStatus;
  const allowed: Record<BatchStatus, BatchStatus[]> = {
    open: ['dispatched', 'cancelled'],
    dispatched: ['delivered'],
    delivered: [],
    cancelled: [],
  };

  if (!allowed[current]?.includes(nextStatus)) {
    throw new AppError(400, `Cannot change batch status from "${current}" to "${nextStatus}".`);
  }

  batch.status = nextStatus;
  await batch.save();

  if (nextStatus === 'dispatched') {
    await OrderModel.updateMany(
      { batchId: batch._id, status: 'confirmed' },
      { $set: { status: 'dispatched' } }
    );
  } else if (nextStatus === 'cancelled') {
    await OrderModel.updateMany(
      { batchId: batch._id, status: 'confirmed' },
      { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
    );
  } else if (nextStatus === 'delivered') {
    await OrderModel.updateMany(
      { batchId: batch._id, status: 'dispatched' },
      { $set: { status: 'delivered' } }
    );
  }

  return batch;
}

export async function getBatchOrdersForOperator(id: string, operatorEmail: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid batch identifier.');
  }
  const batch = await BatchModel.findById(id).lean();
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new AppError(403, 'Forbidden: You can only view orders for your own batches.');
  }

  const orders = await OrderModel.find({ batchId: batch._id }).sort({ createdAt: -1 }).lean();

  const summary = orders.reduce(
    (acc, order) => {
      if (['confirmed', 'dispatched', 'delivered'].includes(order.status)) {
        acc.totalOrders += 1;
        acc.totalKgSold += order.quantityKg;
        if (order.paymentStatus === 'paid') {
          acc.revenue += order.totalAmount;
        }
      }
      return acc;
    },
    { totalOrders: 0, totalKgSold: 0, kgLeft: batch.availableKg, revenue: 0 }
  );

  return { batch, orders, summary };
}

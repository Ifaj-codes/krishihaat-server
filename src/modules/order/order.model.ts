import mongoose, { Schema, type Document, type Types } from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'dispatched',
  'delivered',
  'failed',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refund_pending'] as const;
export type OrderPaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IOrder extends Document {
  batchId: Types.ObjectId;
  batchTitle: string;
  cropName: string;
  image: string;
  harvestDate: Date;
  operatorEmail: string;
  farmName: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
  pricePerKg: number;
  deliveryCharge: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  tranId: string;
  rating?: number;
  review?: string;
  reviewedAt?: Date;
  createdAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    batchTitle: { type: String, required: true },
    cropName: { type: String, required: true },
    image: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    farmName: { type: String, required: true },
    buyerName: { type: String, required: true },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    buyerPhone: { type: String, required: true, trim: true },
    deliveryAddress: { type: String, required: true, trim: true },
    deliveryDistrict: { type: String, required: true, trim: true },
    quantityKg: { type: Number, required: true, min: 1 },
    pricePerKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    tranId: { type: String, required: true, unique: true, trim: true },
    rating: { type: Number, min: 1, max: 5 },
    review: { type: String, trim: true },
    reviewedAt: { type: Date },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'orders',
  }
);

orderSchema.index({ buyerEmail: 1, createdAt: -1 });
orderSchema.index({ batchId: 1, status: 1 });

export const OrderModel = mongoose.models.Order || mongoose.model<IOrder>('Order', orderSchema);

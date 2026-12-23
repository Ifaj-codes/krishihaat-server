import mongoose, { Schema, type Document, type Types } from 'mongoose';

export const BATCH_STATUSES = ['open', 'dispatched', 'delivered', 'cancelled'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface IBatch extends Document {
  cropId: Types.ObjectId;
  cropName: string;
  category: string;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: Date;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: BatchStatus;
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  avgRating: number;
  reviewCount: number;
  createdAt: Date;
}

const batchSchema = new Schema<IBatch>(
  {
    cropId: { type: Schema.Types.ObjectId, ref: 'Crop', required: true },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BATCH_STATUSES, default: 'open' },
    operatorName: { type: String, required: true, trim: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    farmName: { type: String, required: true, trim: true },
    avgRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'batches',
  }
);

batchSchema.index({ status: 1, createdAt: -1 });
batchSchema.index({ category: 1, district: 1, harvestDate: 1 });
batchSchema.index({ operatorEmail: 1 });

export const BatchModel = mongoose.models.Batch || mongoose.model<IBatch>('Batch', batchSchema);

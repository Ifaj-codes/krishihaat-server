import mongoose, { Schema, type Document, type Types } from 'mongoose';

export const PAYMENT_RECORD_STATUSES = ['VALID', 'FAILED', 'CANCELLED'] as const;
export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  batchId: Types.ObjectId;
  tranId: string;
  valId?: string;
  amount: number;
  currency: string;
  status: PaymentRecordStatus;
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    tranId: { type: String, required: true, trim: true },
    valId: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'BDT' },
    status: { type: String, enum: PAYMENT_RECORD_STATUSES, required: true },
    cardType: { type: String, default: '' },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    cropName: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'payments',
  }
);

paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ tranId: 1 });
paymentSchema.index(
  { tranId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'VALID' } }
);

export const PaymentModel =
  mongoose.models.Payment || mongoose.model<IPayment>('Payment', paymentSchema);

import mongoose, { Schema, type Document } from 'mongoose';

export type UserRole = 'user' | 'operator' | 'admin';

export interface IUser extends Document {
  name: string;
  email: string;
  image?: string;
  emailVerified?: boolean;
  role: UserRole;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  isVerified: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    image: { type: String, default: '' },
    emailVerified: { type: Boolean, default: false },
    role: { type: String, enum: ['user', 'operator', 'admin'], default: 'user' },
    phone: { type: String, default: '', trim: true },
    district: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    farmName: { type: String, default: '', trim: true },
    isVerified: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', userSchema);

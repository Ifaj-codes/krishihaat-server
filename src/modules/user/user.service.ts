import mongoose from 'mongoose';
import { AppError } from '../../utils/apiError.js';
import { UserModel } from './user.model.js';

export async function findUserByEmail(email: string) {
  const user = await UserModel.findOne({ email: email.toLowerCase() }).lean();
  if (!user) {
    throw new AppError(404, 'User not found.');
  }
  return user;
}

export async function updateUserProfile(
  email: string,
  updates: {
    name?: string;
    image?: string;
    phone?: string;
    district?: string;
    address?: string;
    farmName?: string;
  }
) {
  const user = await UserModel.findOne({ email: email.toLowerCase() });
  if (!user) {
    throw new AppError(404, 'User not found.');
  }

  if (typeof updates.name === 'string' && updates.name.trim()) {
    user.name = updates.name.trim().slice(0, 100);
  }
  if (typeof updates.image === 'string') {
    const trimmed = updates.image.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      throw new AppError(400, 'Profile image must be a valid http or https URL.');
    }
    user.image = trimmed;
  }
  if (typeof updates.phone === 'string') {
    user.phone = updates.phone.trim().slice(0, 30);
  }
  if (typeof updates.district === 'string') {
    user.district = updates.district.trim().slice(0, 60);
  }
  if (typeof updates.address === 'string') {
    user.address = updates.address.trim().slice(0, 300);
  }
  if (user.role === 'operator' && typeof updates.farmName === 'string' && updates.farmName.trim()) {
    user.farmName = updates.farmName.trim().slice(0, 120);
  }

  await user.save();
  return user;
}

export async function listUsersAdmin(roleFilter?: string) {
  const query: Record<string, unknown> = {};
  if (roleFilter && ['user', 'operator', 'admin'].includes(roleFilter)) {
    query.role = roleFilter;
  }
  return UserModel.find(query).sort({ createdAt: -1 }).lean();
}

export async function setOperatorVerificationAdmin(id: string, isVerified?: boolean) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid user identifier.');
  }
  const user = await UserModel.findById(id);
  if (!user) {
    throw new AppError(404, 'User not found.');
  }
  if (user.role !== 'operator') {
    throw new AppError(400, 'Only operator accounts can be verified or unverified.');
  }

  user.isVerified = typeof isVerified === 'boolean' ? isVerified : !user.isVerified;
  await user.save();
  return user;
}

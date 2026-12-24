import mongoose from 'mongoose';
import { AppError } from '../../utils/apiError.js';
import { BatchModel } from '../batch/batch.model.js';
import { CropModel, CROP_CATEGORIES, type CropCategory } from './crop.model.js';

interface CropInput {
  name: string;
  category: CropCategory;
  image: string;
  season: string;
  description: string;
  isActive?: boolean;
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/.+/i.test(url.trim());
}

export async function listCrops(includeInactive: boolean) {
  const query = includeInactive ? {} : { isActive: true };
  return CropModel.find(query).sort({ createdAt: -1 }).lean();
}

export async function createCrop(input: CropInput) {
  if (
    !input.name?.trim() ||
    !input.category ||
    !input.image?.trim() ||
    !input.season?.trim() ||
    !input.description?.trim()
  ) {
    throw new AppError(
      400,
      'All crop fields (name, category, image, season, description) are required.'
    );
  }
  if (!CROP_CATEGORIES.includes(input.category)) {
    throw new AppError(400, 'Invalid crop category.');
  }
  if (!isSafeHttpUrl(input.image)) {
    throw new AppError(400, 'Crop image must be a valid http or https URL.');
  }

  return CropModel.create({
    name: input.name.trim(),
    category: input.category,
    image: input.image.trim(),
    season: input.season.trim(),
    description: input.description.trim(),
    isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
  });
}

export async function updateCrop(id: string, input: Partial<CropInput>) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid crop identifier.');
  }
  const crop = await CropModel.findById(id);
  if (!crop) {
    throw new AppError(404, 'Crop not found.');
  }

  if (typeof input.name === 'string' && input.name.trim()) crop.name = input.name.trim();
  if (typeof input.category === 'string') {
    if (!CROP_CATEGORIES.includes(input.category as CropCategory)) {
      throw new AppError(400, 'Invalid crop category.');
    }
    crop.category = input.category as CropCategory;
  }
  if (typeof input.image === 'string' && input.image.trim()) {
    if (!isSafeHttpUrl(input.image)) {
      throw new AppError(400, 'Crop image must be a valid http or https URL.');
    }
    crop.image = input.image.trim();
  }
  if (typeof input.season === 'string' && input.season.trim()) crop.season = input.season.trim();
  if (typeof input.description === 'string' && input.description.trim()) {
    crop.description = input.description.trim();
  }
  if (typeof input.isActive === 'boolean') crop.isActive = input.isActive;

  await crop.save();
  return crop;
}

export async function deleteCrop(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid crop identifier.');
  }
  const crop = await CropModel.findById(id);
  if (!crop) {
    throw new AppError(404, 'Crop not found.');
  }

  const usedInBatch = await BatchModel.exists({ cropId: crop._id });
  if (usedInBatch) {
    throw new AppError(
      400,
      'Cannot delete this crop because it is used by existing harvest batches. Deactivate it instead.'
    );
  }

  await CropModel.deleteOne({ _id: crop._id });
  return { deleted: true };
}

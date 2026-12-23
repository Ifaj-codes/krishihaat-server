import type { Request, Response } from 'express';
import { AppError } from '../../utils/apiError.js';
import * as userService from './user.service.js';

export async function getMyProfile(req: Request, res: Response) {
  const email = req.user?.email;
  if (!email) throw new AppError(401, 'Unauthorized');
  const user = await userService.findUserByEmail(email);
  res.json({ success: true, user });
}

export async function updateMyProfile(req: Request, res: Response) {
  const email = req.user?.email;
  if (!email) throw new AppError(401, 'Unauthorized');
  const user = await userService.updateUserProfile(email, req.body);
  res.json({ success: true, message: 'Profile updated successfully.', user });
}

export async function getAllUsersAdmin(req: Request, res: Response) {
  const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : undefined;
  const users = await userService.listUsersAdmin(roleFilter);
  res.json({ success: true, users });
}

export async function toggleVerifyOperatorAdmin(req: Request, res: Response) {
  const bodyIsVerified =
    typeof req.body?.isVerified === 'boolean' ? req.body.isVerified : undefined;
  const user = await userService.setOperatorVerificationAdmin(
    String(req.params.id),
    bodyIsVerified
  );
  res.json({
    success: true,
    message: user.isVerified ? 'Operator verified successfully.' : 'Operator verification revoked.',
    user,
  });
}

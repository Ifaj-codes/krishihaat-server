import { BatchModel } from '../batch/batch.model.js';
import { OrderModel } from '../order/order.model.js';
import { PaymentModel } from '../payment/payment.model.js';
import { UserModel } from '../user/user.model.js';

export async function getUserStats(buyerEmail: string) {
  const email = buyerEmail.toLowerCase();

  const [stats] = await OrderModel.aggregate<{
    totalOrders: number;
    activeOrders: number;
    totalKgPurchased: number;
    totalSpent: number;
  }>([
    { $match: { buyerEmail: email } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        activeOrders: {
          $sum: {
            $cond: [{ $in: ['$status', ['confirmed', 'dispatched']] }, 1, 0],
          },
        },
        totalKgPurchased: {
          $sum: {
            $cond: [
              { $in: ['$status', ['confirmed', 'dispatched', 'delivered']] },
              '$quantityKg',
              0,
            ],
          },
        },
        totalSpent: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0],
          },
        },
      },
    },
  ]);

  return (
    stats || {
      totalOrders: 0,
      activeOrders: 0,
      totalKgPurchased: 0,
      totalSpent: 0,
    }
  );
}

export async function getOperatorStats(operatorEmail: string) {
  const email = operatorEmail.toLowerCase();

  const [batchStats] = await BatchModel.aggregate<{
    totalBatches: number;
    openBatches: number;
    totalKgSold: number;
  }>([
    { $match: { operatorEmail: email } },
    {
      $group: {
        _id: null,
        totalBatches: { $sum: 1 },
        openBatches: {
          $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] },
        },
        totalKgSold: {
          $sum: { $subtract: ['$totalKg', '$availableKg'] },
        },
      },
    },
  ]);

  const [paymentStats] = await PaymentModel.aggregate<{ totalRevenue: number }>([
    { $match: { operatorEmail: email, status: 'VALID' } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$amount' },
      },
    },
  ]);

  return {
    totalBatches: batchStats?.totalBatches ?? 0,
    openBatches: batchStats?.openBatches ?? 0,
    totalKgSold: batchStats?.totalKgSold ?? 0,
    totalRevenue: paymentStats?.totalRevenue ?? 0,
  };
}

export async function getAdminStats() {
  const [userGroups, totalBatches, revenueAgg, categoryChart] = await Promise.all([
    UserModel.aggregate<{
      _id: string;
      count: number;
      pendingVerification: number;
    }>([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          pendingVerification: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$role', 'operator'] }, { $eq: ['$isVerified', false] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    BatchModel.countDocuments({}),
    PaymentModel.aggregate<{ totalRevenue: number }>([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
    OrderModel.aggregate<{ category: string; revenue: number; orders: number }>([
      { $match: { paymentStatus: 'paid' } },
      {
        $lookup: {
          from: 'batches',
          localField: 'batchId',
          foreignField: '_id',
          as: 'batch',
        },
      },
      { $unwind: '$batch' },
      {
        $group: {
          _id: '$batch.category',
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          category: '$_id',
          revenue: 1,
          orders: 1,
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  let totalUsers = 0;
  let totalOperators = 0;
  let pendingOperators = 0;

  for (const grp of userGroups) {
    totalUsers += grp.count;
    if (grp._id === 'operator') {
      totalOperators = grp.count;
      pendingOperators = grp.pendingVerification;
    }
  }

  return {
    totalUsers,
    totalOperators,
    pendingOperators,
    totalBatches,
    totalRevenue: revenueAgg[0]?.totalRevenue ?? 0,
    revenueByCategory: categoryChart,
  };
}

export async function listAllBatchesAdmin(statusFilter?: string) {
  const query: Record<string, unknown> = {};
  if (statusFilter && statusFilter !== 'all') {
    query.status = statusFilter;
  }
  return BatchModel.find(query).sort({ createdAt: -1 }).lean();
}

export async function listAllPaymentsAdmin(statusFilter?: string) {
  const query: Record<string, unknown> = {};
  if (statusFilter && statusFilter !== 'all') {
    query.status = statusFilter;
  }

  const [payments, [revAgg]] = await Promise.all([
    PaymentModel.find(query).sort({ createdAt: -1 }).lean(),
    PaymentModel.aggregate<{ totalValidRevenue: number }>([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalValidRevenue: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    payments,
    totalValidRevenue: revAgg?.totalValidRevenue ?? 0,
  };
}

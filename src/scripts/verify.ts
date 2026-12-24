import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { initAuth } from '../config/auth.js';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { signJwtToken } from '../middlewares/auth.middleware.js';
import { BatchModel } from '../modules/batch/batch.model.js';
import { CropModel } from '../modules/crop/crop.model.js';
import { OrderModel } from '../modules/order/order.model.js';
import { PaymentModel } from '../modules/payment/payment.model.js';
import {
  handlePaymentFailOrCancel,
  handlePaymentSuccess,
} from '../modules/payment/payment.service.js';
import { UserModel } from '../modules/user/user.model.js';

async function runTests() {
  const { db, client } = await connectDB();
  initAuth(db, client);

  // Sync indexes (including partial unique VALID payment index)
  await Promise.all([
    UserModel.syncIndexes(),
    CropModel.syncIndexes(),
    BatchModel.syncIndexes(),
    OrderModel.syncIndexes(),
    PaymentModel.syncIndexes(),
  ]);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const createdBatchIds: mongoose.Types.ObjectId[] = [];
  const createdOrderIds: mongoose.Types.ObjectId[] = [];
  const createdTranIds: string[] = [];

  try {
    const buyerToken = signJwtToken({ email: 'buyer@krishihaat.com', role: 'user' });
    const op1Token = signJwtToken({ email: 'operator1@krishihaat.com', role: 'operator' });
    const op2Token = signJwtToken({ email: 'operator2@krishihaat.com', role: 'operator' });
    const pendOpToken = signJwtToken({
      email: 'operator.pending@krishihaat.com',
      role: 'operator',
    });
    const adminToken = signJwtToken({ email: 'admin@krishihaat.com', role: 'admin' });
    const expiredToken = jwt.sign({ email: 'buyer@krishihaat.com' }, env.jwtSecret, {
      expiresIn: -10,
    });

    const api = async (path: string, init: RequestInit = {}, token?: string) => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // 1. Auth & Role Authorization (Challenge 2)
    assert.equal((await api('/api/orders/my')).status, 401, 'Missing token must return 401');
    assert.equal(
      (await api('/api/orders/my', {}, 'bad-token')).status,
      401,
      'Invalid token must return 401'
    );
    assert.equal(
      (await api('/api/orders/my', {}, expiredToken)).status,
      401,
      'Expired token must return 401'
    );
    assert.equal(
      (await api('/api/admin/stats', {}, buyerToken)).status,
      403,
      'Buyer accessing admin route must return 403'
    );
    assert.equal(
      (await api('/api/admin/stats', {}, op1Token)).status,
      403,
      'Operator accessing admin route must return 403'
    );
    assert.equal(
      (await api('/api/operator/stats', {}, buyerToken)).status,
      403,
      'Buyer accessing operator route must return 403'
    );
    assert.equal(
      (
        await api(
          '/api/batches',
          { method: 'POST', body: JSON.stringify({ title: 'Blocked' }) },
          pendOpToken
        )
      ).status,
      403,
      'Unverified operator creating batch must return 403'
    );

    // Role escalation check on profile update
    const profRes = await api(
      '/api/users/profile',
      {
        method: 'PATCH',
        body: JSON.stringify({ role: 'admin', isVerified: true, phone: '01615000005' }),
      },
      buyerToken
    );
    assert.equal(profRes.status, 200);
    assert.equal(profRes.data.user.role, 'user', 'User cannot escalate own role');
    assert.equal(profRes.data.user.isVerified, false, 'User cannot self-verify');

    // 2. Challenge 1 & 3: Search, Filter, Sort, Pagination & Invalid query handling
    const page1 = await api('/api/batches?status=open&page=1&limit=9');
    assert.equal(page1.status, 200);
    assert.ok(page1.data.batches.length <= 9 && page1.data.batches.length > 0);
    const emptyPage = await api('/api/batches?status=open&page=99&limit=9');
    assert.equal(emptyPage.status, 200);
    assert.equal(emptyPage.data.batches.length, 0);
    assert.equal(
      (await api('/api/batches?status=invalid_status')).status,
      400,
      'Invalid status filter should return 400'
    );
    assert.equal(
      (await api('/api/batches?sort=invalid_sort')).status,
      400,
      'Invalid sort param should return 400'
    );
    assert.equal(
      (await api('/api/batches/not-an-object-id')).status,
      404,
      'Invalid batch ObjectId should return 404'
    );

    // 3. Crop delete protection (crop used by existing batches cannot be deleted)
    const cropsRes = await api('/api/crops');
    assert.equal(cropsRes.status, 200);
    const activeCrop = cropsRes.data.crops[0];
    const delUsedCrop = await api(
      `/api/crops/${activeCrop._id}`,
      { method: 'DELETE' },
      adminToken
    );
    assert.equal(delUsedCrop.status, 400, 'Crop used in batches cannot be deleted');

    // 4. Cross-operator isolation + Batch creation & validation
    const createBatchRes = await api(
      '/api/batches',
      {
        method: 'POST',
        body: JSON.stringify({
          cropId: activeCrop._id,
          title: 'TEST_VERIFY_BATCH_ATOMIC',
          description: 'Automated verification batch for concurrency and lifecycle checks.',
          image: activeCrop.image,
          district: 'Rajshahi',
          harvestDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
          totalKg: 10,
          pricePerKg: 100,
          minOrderKg: 3,
          deliveryCharge: 50,
        }),
      },
      op1Token
    );
    assert.equal(createBatchRes.status, 201);
    const testBatch = createBatchRes.data.batch;
    createdBatchIds.push(new mongoose.Types.ObjectId(testBatch._id));

    // Operator 2 cannot edit or change status of Operator 1's batch
    assert.equal(
      (
        await api(
          `/api/batches/${testBatch._id}`,
          { method: 'PATCH', body: JSON.stringify({ title: 'Hijack' }) },
          op2Token
        )
      ).status,
      403,
      'Cross-operator edit must return 403'
    );
    assert.equal(
      (await api(`/api/batches/${testBatch._id}/orders`, {}, op2Token)).status,
      403,
      'Cross-operator order list must return 403'
    );

    // 5. Order validation (invalid qty, below minOrderKg, above availableKg)
    for (const badQty of [0, -2, 2.5, 2, 11]) {
      const badOrder = await api(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            batchId: testBatch._id,
            quantityKg: badQty,
            buyerPhone: '01700000000',
            deliveryDistrict: 'Dhaka',
            deliveryAddress: 'Test Address',
          }),
        },
        buyerToken
      );
      assert.equal(badOrder.status, 400, `Order qty ${badQty} must be rejected with 400`);
    }

    // 6. Live SSLCommerz init + Server-side totalAmount + Fail/Cancel Idempotency
    const liveInit = await api(
      '/api/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          batchId: testBatch._id,
          quantityKg: 4,
          totalAmount: 1, // tampered client total must be ignored
          buyerPhone: '01700000000',
          deliveryDistrict: 'Dhaka',
          deliveryAddress: 'Test Address',
        }),
      },
      buyerToken
    );
    assert.equal(liveInit.status, 201, 'Valid order should init SSLCommerz');
    assert.equal(liveInit.data.order.totalAmount, 450, 'Server must compute 4*100+50=450');
    assert.ok(liveInit.data.GatewayPageURL.startsWith('https://sandbox.sslcommerz.com/'));
    createdOrderIds.push(new mongoose.Types.ObjectId(liveInit.data.order._id));
    createdTranIds.push(liveInit.data.order.tranId);

    // Repeated fail callbacks must not create duplicate FAILED payments or touch stock
    await handlePaymentFailOrCancel({ tran_id: liveInit.data.order.tranId }, 'FAILED');
    await handlePaymentFailOrCancel({ tran_id: liveInit.data.order.tranId }, 'FAILED');
    const failPayments = await PaymentModel.countDocuments({
      tranId: liveInit.data.order.tranId,
      status: 'FAILED',
    });
    assert.equal(failPayments, 1, 'Duplicate fail callback must create only 1 FAILED payment');

    // 7. Challenge 4 + Concurrent Payment Callback Idempotency (mocking SSLCommerz validator for controlled concurrency test)
    const tA = `KH-TEST-A-${Date.now()}`;
    const tB = `KH-TEST-B-${Date.now()}`;
    createdTranIds.push(tA, tB);

    const [orderA, orderB] = await OrderModel.create([
      {
        batchId: testBatch._id,
        batchTitle: testBatch.title,
        cropName: testBatch.cropName,
        image: testBatch.image,
        harvestDate: testBatch.harvestDate,
        operatorEmail: testBatch.operatorEmail,
        farmName: testBatch.farmName,
        buyerName: 'Buyer A',
        buyerEmail: 'buyer@krishihaat.com',
        buyerPhone: '01700000001',
        deliveryAddress: 'Dhaka',
        deliveryDistrict: 'Dhaka',
        quantityKg: 6,
        pricePerKg: 100,
        deliveryCharge: 50,
        totalAmount: 650,
        status: 'pending',
        paymentStatus: 'unpaid',
        tranId: tA,
      },
      {
        batchId: testBatch._id,
        batchTitle: testBatch.title,
        cropName: testBatch.cropName,
        image: testBatch.image,
        harvestDate: testBatch.harvestDate,
        operatorEmail: testBatch.operatorEmail,
        farmName: testBatch.farmName,
        buyerName: 'Buyer B',
        buyerEmail: 'buyer@krishihaat.com',
        buyerPhone: '01700000002',
        deliveryAddress: 'Dhaka',
        deliveryDistrict: 'Dhaka',
        quantityKg: 6,
        pricePerKg: 100,
        deliveryCharge: 50,
        totalAmount: 650,
        status: 'pending',
        paymentStatus: 'unpaid',
        tranId: tB,
      },
    ]);
    createdOrderIds.push(orderA._id, orderB._id);

    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);
      if (urlStr.includes('validationserverAPI.php')) {
        const u = new URL(urlStr);
        const valId = u.searchParams.get('val_id') || '';
        const tranId = valId.replace('VAL-', '');
        return new Response(
          JSON.stringify({
            status: 'VALID',
            tran_id: tranId,
            val_id: valId,
            amount: '650.00',
            card_type: 'bKash-BKash',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    try {
      // Fire 2 simultaneous callbacks for orderA (duplicate callback race) + 1 for orderB (last-kg race)
      await Promise.all([
        handlePaymentSuccess({ tran_id: tA, val_id: `VAL-${tA}`, card_type: 'bKash' }),
        handlePaymentSuccess({ tran_id: tA, val_id: `VAL-${tA}`, card_type: 'bKash' }),
        handlePaymentSuccess({ tran_id: tB, val_id: `VAL-${tB}`, card_type: 'bKash' }),
      ]);
    } finally {
      globalThis.fetch = originalFetch;
    }

    const batchAfterRace = await BatchModel.findById(testBatch._id).lean();
    assert.equal(batchAfterRace?.availableKg, 4, 'Stock must decrement once from 10 to 4 (no oversell, no double deduction)');
    const validPaymentsA = await PaymentModel.countDocuments({ tranId: tA, status: 'VALID' });
    assert.equal(validPaymentsA, 1, 'Concurrent duplicate callback must create exactly 1 VALID payment');

    const [freshA, freshB] = await Promise.all([
      OrderModel.findById(orderA._id).lean(),
      OrderModel.findById(orderB._id).lean(),
    ]);
    const outcomes = [freshA?.paymentStatus, freshB?.paymentStatus].sort();
    assert.deepEqual(outcomes, ['paid', 'refund_pending'], 'One concurrent buyer gets paid, the other gets refund_pending');

    // 8. Batch status rule enforcement (invalid open -> delivered rejected; open -> cancelled sets paid orders to refund_pending)
    const badStatusJump = await api(
      `/api/batches/${testBatch._id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: 'delivered' }) },
      op1Token
    );
    assert.equal(badStatusJump.status, 400, 'Cannot skip dispatched and jump open -> delivered');

    const cancelBatchRes = await api(
      `/api/batches/${testBatch._id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) },
      op1Token
    );
    assert.equal(cancelBatchRes.status, 200);
    const confirmedAfterCancel = await OrderModel.countDocuments({
      batchId: testBatch._id,
      status: 'confirmed',
    });
    assert.equal(confirmedAfterCancel, 0, 'Cancelling batch must move confirmed orders to cancelled + refund_pending');

    console.log('ALL_AUTOMATED_VERIFICATION_TESTS_PASSED');
  } finally {
    // Cleanup temporary test records
    if (createdTranIds.length) {
      await PaymentModel.deleteMany({ tranId: { $in: createdTranIds } });
    }
    if (createdOrderIds.length) {
      await OrderModel.deleteMany({ _id: { $in: createdOrderIds } });
    }
    if (createdBatchIds.length) {
      await BatchModel.deleteMany({ _id: { $in: createdBatchIds } });
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});

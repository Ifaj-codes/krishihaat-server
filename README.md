# KrishiHaat — API Server

Modular Express.js + TypeScript + Mongoose backend powering **KrishiHaat**, a Farm-to-Home Harvest Pre-Order Platform for Bangladesh.

- **Live Server URL:** https://krishihaat-server-six.vercel.app
- **Live Client URL:** https://krishihaat-client-liard.vercel.app
- **Client Repository:** https://github.com/Ifaj-codes/krishihaat-client

## Technology Stack

- **Runtime & Framework:** Node.js, Express 5 (`express`), TypeScript
- **Database & ODM:** MongoDB Atlas + Mongoose (`mongoose`, `mongodb`)
- **Authentication & Authorization:** BetterAuth (`better-auth` + MongoDB adapter) + JWT (`jsonwebtoken`)
- **Payments:** SSLCommerz v4 Sandbox API (`gwprocess/v4/api.php` + `validationserverAPI.php`)
- **AI Integration:** Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`)

## Project Structure (Feature-Based Modules)

```text
src/
├── config/
│   ├── auth.ts            # BetterAuth setup, MongoDB adapter, additionalFields, role hooks
│   ├── db.ts              # Cached Mongoose + MongoClient connection
│   └── env.ts             # Environment validation (dev vs production URL guards)
├── middlewares/
│   ├── auth.middleware.ts # verifyToken, optionalVerifyToken, verifyUser, verifyOperator, verifyVerifiedOperator, verifyAdmin
│   ├── error.middleware.ts# AppError handling & 404 handler
│   └── rateLimit.middleware.ts
├── modules/
│   ├── user/              # users collection (shared with BetterAuth), profile & admin verification
│   ├── crop/              # crops collection CRUD + batch dependency delete guard
│   ├── batch/             # batches collection CRUD, search/filter/sort/pagination, status machine
│   ├── order/             # orders collection, server-calculated totals, reviews
│   ├── payment/           # payments collection, SSLCommerz validation, atomic stock & idempotency
│   ├── ai/                # Server-only Gemini AI (assistant, batch writer, crop guide)
│   └── analytics/         # MongoDB aggregation pipelines ($match, $group, $sum, $lookup)
└── scripts/
    ├── seed.ts            # Idempotent database seed script
    └── verify.ts          # Automated API, RBAC, order, payment & concurrency test suite
```

## MongoDB Architecture (5 Business Collections)

1. `users` (shared with BetterAuth `modelName: 'users'` + `role`, `phone`, `district`, `address`, `farmName`, `isVerified`)
2. `crops` (master produce catalog managed by Admin)
3. `batches` (upcoming harvests managed by verified Operators)
4. `orders` (buyer pre-orders with server-computed `totalAmount`)
5. `payments` (SSLCommerz transaction logs with unique partial index on `tranId` where `status: 'VALID'`)

*(BetterAuth also manages its internal `session`, `account`, and `verification` collections.)*

## API Endpoints

| Route | Access | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Server health check |
| `ALL /api/auth/*` | Public / Session | BetterAuth endpoints (Email/Password, Google OAuth, `/api/auth/token`) |
| `GET /api/crops` | Public | List active crops (`?all=true` for Admin) |
| `POST / PATCH / DELETE /api/crops/:id` | Admin | Master crop CRUD (blocks delete if linked to batches) |
| `GET /api/batches` | Public | Server-side search, category/district filter, sort & pagination (`limit=9`) |
| `GET /api/batches/:id` | Public | Batch details + delivered buyer reviews |
| `GET /api/batches/my`, `GET /api/batches/:id/orders` | Operator | Operator's own batches and buyer manifest |
| `POST / PATCH / DELETE /api/batches/:id`, `PATCH /api/batches/:id/status` | Verified Operator | Create/edit/delete own batches and advance lifecycle (`open -> dispatched -> delivered | cancelled`) |
| `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/by-tran/:tranId`, `PATCH /api/orders/:id/review` | User | Pre-order checkout, order tracking, and post-delivery reviews |
| `GET /api/payments/my` | User | Buyer's SSLCommerz payment history |
| `POST / GET /api/payments/success | fail | cancel`, `POST /api/payments/ipn` | Gateway | SSLCommerz validation, idempotent order claim, and atomic stock decrement |
| `POST /api/ai/harvest-assistant` | Public / Optional User | Multilingual Gemini assistant (private orders only for authenticated Buyer) |
| `POST /api/ai/crop-guide` | User | Crop storage tips & recipes |
| `POST /api/ai/batch-writer` | Verified Operator | AI listing copy & fair price suggestion |
| `GET /api/user/stats`, `GET /api/operator/stats`, `GET /api/admin/stats` | Role-scoped | MongoDB aggregation dashboard metrics |
| `GET /api/admin/users`, `PATCH /api/admin/users/:id/verify`, `GET /api/admin/batches`, `GET /api/admin/payments` | Admin | Platform oversight & operator verification |

## Setup, Environment Variables & Testing

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in `MONGODB_URI`, `CLIENT_URL`, `SERVER_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWD`, `SSLCOMMERZ_IS_LIVE=false`, and `GEMINI_API_KEY`.
3. Seed sample data: `npm run seed`
4. Run development server: `npm run dev`
5. Build TypeScript: `npm run build`
6. Run automated verification suite: `npm test`

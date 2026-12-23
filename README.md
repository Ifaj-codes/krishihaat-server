# KrishiHaat — API Server

Modular Express.js + TypeScript + Mongoose backend powering **KrishiHaat**, a Farm-to-Home Harvest Pre-Order Platform.

- **Live Server URL:** https://krishihaat-server-six.vercel.app
- **Live Client URL:** https://krishihaat-client-liard.vercel.app
- **Client Repository:** https://github.com/Ifaj-codes/krishihaat-client

## Architecture (Feature-Based Modules)

- `src/modules/user` — User Mongoose model (`users` collection shared with BetterAuth), profile endpoints, admin user & verification controls.
- `src/modules/crop` — Master crop CRUD (`crops` collection) with batch-dependency delete protection.
- `src/modules/batch` — Harvest batch CRUD (`batches` collection), server-side search/filter/sort/pagination, status state machine (`open → dispatched → delivered | cancelled`), and operator buyer manifests.
- `src/modules/order` — Server-side total calculation, SSLCommerz v4 session initiation (`orders` collection), and post-delivery rating & review aggregation.
- `src/modules/payment` — SSLCommerz validation server verification (`payments` collection) with atomic conditional `BatchModel.findOneAndUpdate` to prevent overselling.
- `src/modules/ai` — Server-only Google Gemini (`@google/genai`) assistant, operator copy/price advisor, and produce care guide.
- `src/modules/analytics` — MongoDB aggregation pipelines (`$match`, `$group`, `$sum`, `$lookup`) for User, Operator, and Admin dashboards.

## NPM Packages Used

- `express`, `cors`, `dotenv`
- `mongoose`, `mongodb`
- `better-auth`
- `jsonwebtoken`
- `@google/genai`
- `typescript`, `tsx`

## Environment Variables (`.env`)

See `.env.example` for all required variables (`MONGODB_URI`, `CLIENT_URL`, `SERVER_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWD`, `GEMINI_API_KEY`).

## Scripts

- `npm run dev` — Run development server with `tsx watch`
- `npm run build` — Compile TypeScript to `dist/`
- `npm run start` — Start compiled server
- `npm run seed` — Seed 5 role users, 10 crops, 12 harvest batches, and sample paid orders/payments

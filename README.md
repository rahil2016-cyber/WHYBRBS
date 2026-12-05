# JUSTBRB — Warm Pastel Accommodation Marketplace (INR)

JUSTBRB is a full-stack, Airbnb-style accommodation marketplace built with **React, Vite, TypeScript, Tailwind CSS, Node.js, Express, MySQL, and Prisma**, designed around a warm pastel palette (cream, peach, lavender, and white) and strict **INR (`₹`, `en-IN`) integer paise** accounting.

## Key Capabilities
- **Guest Experience**: Registration/login, destination & date search, filters (property type, max ₹/night, instant book), property detail gallery & availability calendar, wishlist, trip management, cancellation with policy-based refunds, verified stay reviews, and support tickets.
- **Booking Engine & Double-Booking Prevention**: `Serializable` Prisma transactions with unique `(propertyId, date)` `AvailabilityBlock` locks and overlapping-booking checks. Supports both **Instant Book** and **Host Approval** (`AWAITING_HOST_APPROVAL`).
- **INR Integer Paise Accounting**: All prices, fees, Indian accommodation GST (12% for ≤ ₹7,500/night, 18% for > ₹7,500/night), 18% GST on platform service fee, host commissions, TDS (u/s 194-O), refunds, and payouts are stored and computed in exact integer paise (`100 paise = ₹1`).
- **Razorpay Integration (Test Mode)**: Server-side order creation (`POST /api/bookings`), HMAC-SHA256 payment signature verification (`POST /api/payments/verify`), and raw-body HMAC-SHA256 webhook verification (`POST /api/payments/webhook`).
- **Host Studio**: KYC onboarding (`/host/onboarding`), property creation, protected local photo uploads, draft-to-approval submission, reservation approve/reject, calendar date blocking & custom nightly pricing, iCal import/export, and payouts ledger.
- **Private Admin Console (`/parkerdays`)**: Dedicated login (`/parkerdays/login`) and RBAC-gated dashboard (`/parkerdays`) with 13 modules: Analytics, Hosts KYC, Properties Moderation, Bookings, Payments, Refunds, Commissions, Payouts, Coupons, Reviews, Support Desk, CMS, and Audit Logs.

## Quick Start
1. Copy `server/.env.example` to `server/.env` and configure `DATABASE_URL` (MySQL 8+) and Razorpay Test Mode keys.
2. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
3. Generate Prisma client, run migrations, and seed initial data:
   ```bash
   npm run db:generate
   npm --prefix server run db:migrate:dev
   npm run db:seed
   ```
4. Start both API (`:4000`) and Web (`:5173`):
   ```bash
   npm run dev
   ```
5. Run automated tests:
   ```bash
   npm test
   ```

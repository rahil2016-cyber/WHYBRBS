# JUSTBRB Deployment, Credentials & Operations Guide

## 1. External Credentials Required
No live credentials are hardcoded. Configure the following in `server/.env`:

- **MySQL 8+**:
  - `DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/justbrb"`
- **JWT Secrets**:
  - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (minimum 32-character cryptographically random strings).
- **Razorpay (Test Mode by default)**:
  - `RAZORPAY_KEY_ID="rzp_test_..."`
  - `RAZORPAY_KEY_SECRET="..."`
  - `RAZORPAY_WEBHOOK_SECRET="..."`
  - In Razorpay Dashboard (Test Mode) -> **Webhooks**, register `https://<your-domain>/api/payments/webhook` and subscribe to `payment.captured`, `payment.failed`, and `refund.processed`.
  - **Note**: If Razorpay keys are not configured (`REPLACE_ME`), `POST /api/bookings` will reject order creation with a configuration error rather than faking payment success.

## 2. Database Migrations & Seeding
```bash
cd server
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
```
Default seeded admin credentials (override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env` before seeding):
- Login URL: `/parkerdays/login`
- Email: `admin@justbrb.in`
- Password: `ChangeMeAdmin!2026` (change immediately in production)

## 3. Manual Approval Workflows
1. **Host KYC**: New hosts submit PAN/bank/UPI details at `/host/onboarding`. Status becomes `UNDER_REVIEW` until an admin approves them in `/parkerdays` -> **Hosts**.
2. **Property Listings**: Hosts create `DRAFT` listings, upload photos, and click **Submit for Approval** (`PENDING_APPROVAL`). Admins publish listings in `/parkerdays` -> **Properties**.
3. **Request-to-Book**: For properties with `instantBook = false`, guest payment puts the booking in `AWAITING_HOST_APPROVAL`. The host must approve or decline in Host Studio -> **Reservations** (declining releases the dates and triggers a 100% refund).

## 4. iCal Sync Limitations (Documented)
- **Polling, not real-time push**: External `.ics` calendars (Airbnb, Booking.com, Vrbo) are fetched on demand when the host clicks **Sync** (or via an external cron hitting the sync service). Changes on external platforms are not reflected instantaneously.
- **Date-only granularity**: RFC 5545 `VALUE=DATE` events block full nights (`[DTSTART, DTEND)`). Check-in/check-out hours are governed by the property's `checkInTime` and `checkOutTime`.
- **Conflict safety**: External iCal imports **never** overwrite an existing JUSTBRB `BOOKED` night; conflicts are skipped and reported in the sync summary.

## 5. Database Backups
- **Windows (PowerShell)**: `./scripts/backup-db.ps1 -Database justbrb -User root`
- **Linux/macOS (Bash)**: `./scripts/backup-db.sh`
Dumps are written to `backups/justbrb-YYYYMMDD-HHMMSS.sql` using `--single-transaction`.

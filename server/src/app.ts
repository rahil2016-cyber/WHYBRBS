import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { uploadRoot } from './middleware/upload.js';
import authRoutes from './routes/auth.routes.js';
import propertiesRoutes from './routes/properties.routes.js';
import bookingsRoutes from './routes/bookings.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import icalRoutes from './routes/ical.routes.js';
import hostRoutes from './routes/host.routes.js';
import guestRoutes from './routes/guest.routes.js';
import adminRoutes from './routes/admin.routes.js';
import messagesRoutes from './routes/messages.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            "'unsafe-eval'",
            'https://*.google.com',
            'https://*.gstatic.com',
            'https://*.googleapis.com',
            'https://*.googletagmanager.com',
            'https://recaptcha.net',
            'https://www.recaptcha.net',
            'https://checkout.razorpay.com',
          ],
          scriptSrcElem: [
            "'self'",
            "'unsafe-inline'",
            'https://*.google.com',
            'https://*.gstatic.com',
            'https://*.googleapis.com',
            'https://*.googletagmanager.com',
            'https://recaptcha.net',
            'https://www.recaptcha.net',
            'https://checkout.razorpay.com',
          ],
          connectSrc: [
            "'self'",
            'https://*.googleapis.com',
            'https://*.google.com',
            'https://*.gstatic.com',
            'https://*.google-analytics.com',
            'https://analytics.google.com',
            'https://recaptcha.net',
            'https://www.recaptcha.net',
            'https://api.razorpay.com',
            'https://lumberjack.razorpay.com',
            'https://nominatim.openstreetmap.org',
          ],
          frameSrc: [
            "'self'",
            'https://*.google.com',
            'https://recaptcha.google.com',
            'https://recaptcha.net',
            'https://www.recaptcha.net',
            'https://*.firebaseapp.com',
            'https://api.razorpay.com',
          ],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        },
      },
    })
  );
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(cookieParser());

  // Raw body required for Razorpay webhook HMAC-SHA256 verification
  app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));

  app.use(express.json({ limit: '2mb' }));
  app.use('/api', apiLimiter);

  // Serve protected uploads
  app.use('/uploads', express.static(uploadRoot));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'JUSTBRB API',
      currency: 'INR',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/properties', propertiesRoutes);
  app.use('/api/bookings', bookingsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/ical', icalRoutes);
  app.use('/api/host', hostRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api', guestRoutes);
  app.use('/api/parkerdays', adminRoutes);

  // Serve built React frontend in production if client/dist exists
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(currentDir, '../../client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ];
  const clientDist = candidates.find((p) => fs.existsSync(p));
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}

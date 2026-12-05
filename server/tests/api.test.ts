import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/middleware/auth.js';

const app = createApp();

describe('API Health & RBAC Guards', () => {
  it('returns INR health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.currency).toBe('INR');
  });

  it('rejects unauthenticated access to /api/parkerdays/analytics', async () => {
    const res = await request(app).get('/api/parkerdays/analytics');
    expect(res.status).toBe(401);
  });

  it('rejects invalid / forged bearer token on /api/parkerdays/analytics', async () => {
    const res = await request(app)
      .get('/api/parkerdays/analytics')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('validates booking quote input format', async () => {
    const res = await request(app).post('/api/bookings/quote').send({
      propertyId: 'prop_1',
      checkIn: 'invalid-date',
      checkOut: '2026-12-20',
      guestsCount: 2,
    });
    expect(res.status).toBe(400);
  });

  it('signs valid JWT access token for role checks', () => {
    const token = signAccessToken({
      id: 'user_1',
      email: 'guest@justbrb.in',
      role: 'GUEST',
      fullName: 'Test Guest',
    });
    expect(token.split('.')).toHaveLength(3);
  });
});

import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { logAudit } from '../services/audit.service.js';
import { env } from '../config/env.js';
import { isFirebaseConfigured, verifyFirebaseIdToken } from '../services/firebase.service.js';
import { isSmtpConfigured, sendSmtpEmail, sendWelcomeEmail } from '../services/email.service.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(100),
  phone: z.string().min(8).max(20).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setAuthCookies(
  res: import('express').Response,
  accessToken: string,
  refreshToken: string
) {
  const isProd = env.NODE_ENV === 'production';
  res.cookie('justbrb_access', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('justbrb_refresh', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', authLimiter, async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: data.fullName.trim(),
        phone: data.phone?.trim() ?? null,
        role: 'GUEST',
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isHost: true,
        avatarUrl: true,
        isVerified: true,
      },
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    setAuthCookies(res, accessToken, refreshToken);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      req,
    });

    void sendWelcomeEmail({
      to: user.email,
      fullName: user.fullName,
      authMethod: 'email',
    });

    res.status(201).json({ user, accessToken });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid input' });
      return;
    }
    res.status(500).json({ error: 'Failed to register user' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const authUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    const accessToken = signAccessToken(authUser);
    const refreshToken = signRefreshToken(authUser);
    setAuthCookies(res, accessToken, refreshToken);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      req,
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        isHost: user.isHost,
        avatarUrl: user.avatarUrl,
        isVerified: user.isVerified,
      },
      accessToken,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid email or password format' });
      return;
    }
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.justbrb_refresh;
    if (!token) {
      res.status(401).json({ error: 'No refresh token' });
      return;
    }
    const payload = verifyRefreshToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, fullName: true, isActive: true },
    });
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'User not found or inactive' });
      return;
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('justbrb_access');
  res.clearCookie('justbrb_refresh');
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isHost: true,
      avatarUrl: true,
      isVerified: true,
      createdAt: true,
      hostProfile: true,
    },
  });
  res.json({ user });
});

router.patch('/me', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(100).optional(),
      phone: z.string().min(8).max(20).optional(),
    });
    const data = schema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        avatarUrl: true,
      },
    });
    res.json({ user });
  } catch {
    res.status(400).json({ error: 'Invalid profile update' });
  }
});

router.get('/providers', (_req, res) => {
  res.json({
    firebaseEnabled: isFirebaseConfigured(),
    smtpEnabled: isSmtpConfigured(),
  });
});

router.post('/firebase', authLimiter, async (req, res) => {
  try {
    const schema = z.object({
      idToken: z.string().min(20),
      fullName: z.string().min(2).max(100).optional(),
    });
    const { idToken, fullName } = schema.parse(req.body);

    const fbUser = await verifyFirebaseIdToken(idToken);
    const normalizedEmail = fbUser.email?.toLowerCase().trim() ?? null;
    const normalizedPhone = fbUser.phoneNumber?.trim() ?? null;

    if (!normalizedEmail && !normalizedPhone) {
      res.status(400).json({ error: 'Firebase token must include an email or phone number' });
      return;
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { firebaseUid: fbUser.uid },
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
          ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
        ],
      },
    });

    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const phoneDigits = (normalizedPhone ?? fbUser.uid).replace(/\D/g, '') || fbUser.uid;
      const fallbackEmail = normalizedEmail ?? `phone_${phoneDigits}@phone.justbrb.in`;
      const derivedName =
        fullName?.trim() ||
        fbUser.name?.trim() ||
        (normalizedEmail ? normalizedEmail.split('@')[0] : 'JUSTBRB Guest');
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomSecret, 10);

      user = await prisma.user.create({
        data: {
          firebaseUid: fbUser.uid,
          email: fallbackEmail,
          passwordHash,
          fullName: derivedName,
          phone: normalizedPhone,
          role: 'GUEST',
          isVerified: Boolean(fbUser.emailVerified || normalizedPhone),
          lastLoginAt: new Date(),
        },
      });
    } else {
      if (!user.isActive) {
        res.status(403).json({ error: 'Account is suspended or inactive' });
        return;
      }
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          firebaseUid: user.firebaseUid ?? fbUser.uid,
          phone: user.phone ?? normalizedPhone,
          isVerified: user.isVerified || fbUser.emailVerified || Boolean(normalizedPhone),
          lastLoginAt: new Date(),
        },
      });
    }

    const authUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    const accessToken = signAccessToken(authUser);
    const refreshToken = signRefreshToken(authUser);
    setAuthCookies(res, accessToken, refreshToken);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: isNewUser ? 'USER_FIREBASE_REGISTERED' : 'USER_FIREBASE_LOGIN',
      entityType: 'User',
      entityId: user.id,
      metadata: { authMethod: normalizedPhone ? 'otp' : 'email' },
      req,
    });

    if (isNewUser && normalizedEmail) {
      void sendWelcomeEmail({
        to: normalizedEmail,
        fullName: user.fullName,
        authMethod: normalizedPhone ? 'otp' : 'email',
      });
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        isHost: user.isHost,
        avatarUrl: user.avatarUrl,
        isVerified: user.isVerified,
      },
      accessToken,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid Firebase auth payload' });
      return;
    }
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Firebase authentication failed',
    });
  }
});

router.post('/smtp-test', requireAuth, async (req, res) => {
  if (req.user!.role !== 'ADMIN' && req.user!.role !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  const to = typeof req.body?.to === 'string' && req.body.to.includes('@')
    ? req.body.to.trim()
    : req.user!.email;
  try {
    const result = await sendSmtpEmail({
      to,
      subject: 'JUSTBRB SMTP Configuration Test',
      html: `<p>Your JUSTBRB SMTP server is configured and delivering emails properly.</p>`,
      text: 'Your JUSTBRB SMTP server is configured and delivering emails properly.',
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'SMTP test failed',
    });
  }
});

export default router;

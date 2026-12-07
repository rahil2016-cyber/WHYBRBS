import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from '../config/env.js';

let initialized = false;

function initFirebaseAdmin(): boolean {
  if (initialized || getApps().length > 0) {
    initialized = true;
    return true;
  }

  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccount;
      initializeApp({
        credential: cert(parsed),
      });
      initialized = true;
      return true;
    } catch (err) {
      console.error('[Firebase] Invalid FIREBASE_SERVICE_ACCOUNT_JSON:', err);
      return false;
    }
  }

  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    initializeApp({
      credential: cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    initialized = true;
    return true;
  }

  return false;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)
  );
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  phoneNumber: string | null;
  name: string | null;
  emailVerified: boolean;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  if (!initFirebaseAdmin()) {
    throw new Error('Firebase authentication is not configured on the server.');
  }

  const decoded = await getAuth().verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    phoneNumber: decoded.phone_number ?? null,
    name: typeof decoded.name === 'string' ? decoded.name : null,
    emailVerified: Boolean(decoded.email_verified),
  };
}

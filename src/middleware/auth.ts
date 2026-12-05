import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import {
  findUserById,
  getBusinessByOwnerId,
  upsertGoogleUserWithBusiness,
} from '../db/repository.ts';
import type { businesses, users } from '../db/schema.ts';

export interface AuthRequest extends Request {
  authUser?: typeof users.$inferSelect;
  authBusiness?: typeof businesses.$inferSelect;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    // 1. Server-signed HMAC Bearer token (for email/password accounts)
    if (token.startsWith('bt.')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      }
      const user = await findUserById(payload.sub);
      if (!user || user.tokenVersion !== payload.tv) {
        return res.status(401).json({ error: 'Session revoked. Please sign in again.' });
      }
      const business = await getBusinessByOwnerId(user.id);
      if (!business) {
        return res.status(404).json({ error: 'Business workspace not found.' });
      }
      req.authUser = user;
      req.authBusiness = business;
      return next();
    }

    // 2. Firebase Auth ID Token (for Google Sign-In)
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || !decoded.email) {
      return res.status(401).json({ error: 'Invalid Google sign-in token.' });
    }

    const { user, business } = await upsertGoogleUserWithBusiness({
      uid: decoded.uid,
      email: decoded.email,
      fullName: decoded.name || decoded.email.split('@')[0],
    });

    req.authUser = user;
    req.authBusiness = business;
    return next();
  } catch (error) {
    console.error('Authentication verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: invalid or expired credentials.' });
  }
};

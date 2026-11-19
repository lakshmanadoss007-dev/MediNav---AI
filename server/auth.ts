import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import db from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'mednav-ai-local-dev-secret-change-in-prod';

export interface AuthUser {
  id: number;
  email: string;
  role: 'patient' | 'doctor';
  full_name: string;
  preferred_language: 'en' | 'ta' | 'hi';
  avatar_url?: string;
  phone?: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      preferred_language: user.preferred_language,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = cookieHeader.match(/(?:^|;\s*)mednav_token=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET) as AuthUser;
      const row = db
        .prepare('SELECT id, email, role, full_name, preferred_language, avatar_url, phone, is_active FROM users WHERE id = ?')
        .get(payload.id) as (AuthUser & { is_active: number }) | undefined;
      if (row && row.is_active === 1) {
        req.user = {
          id: row.id,
          email: row.email,
          role: row.role as 'patient' | 'doctor',
          full_name: row.full_name,
          preferred_language: (row.preferred_language || 'en') as 'en' | 'ta' | 'hi',
          avatar_url: row.avatar_url,
          phone: row.phone,
        };
      }
    } catch {
      // Invalid token
    }
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  optionalAuth(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    next();
  });
}

export function requireRole(...roles: Array<'patient' | 'doctor'>) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role.' });
    }
    next();
  };
}

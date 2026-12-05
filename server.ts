import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { and, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { businesses, users } from './src/db/schema.ts';
import {
  clearDemoData,
  createCategory,
  createEmailUserWithBusiness,
  createTransaction,
  deleteCategorySafely,
  deleteTransaction,
  findUserByEmail,
  getBusinessByOwnerId,
  getBusinessSubscription,
  getDashboardSummary,
  getReportSummary,
  getSubscriptionPlans,
  hasDemoTransactions,
  listCategories,
  mapBusinessProfile,
  mapUserProfile,
  queryTransactions,
  seedDemoData,
  selectBusinessPlan,
  updateCategory,
  updateTransaction,
  upsertGoogleUserWithBusiness,
} from './src/db/repository.ts';
import {
  generateResetToken,
  hashPassword,
  hashResetToken,
  isValidSafeLogoUrl,
  signSessionToken,
  verifyPassword,
} from './src/lib/security.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { formatDateDisplay, isValidISODate } from './src/lib/dates.ts';
import { streamFinancialReportPdf } from './src/server/pdf.ts';
import type { EntryStatus, PaymentMethod, PlanCode, TransactionType } from './src/shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (iframe-compatible; avoids X-Frame-Options: DENY)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Validation schemas
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(140),
  businessType: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const googleAuthSchema = z.object({
  idToken: z.string().min(10),
  businessName: z.string().trim().max(140).optional(),
  businessType: z.string().trim().max(80).optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email(),
  resetToken: z.string().trim().min(16),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const transactionSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  type: z.enum(['income', 'expense']),
  amount: z
    .union([z.number(), z.string()])
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v > 0 && v <= 999999999.99, {
      message: 'Amount must be greater than 0 and under 100 crore.',
    }),
  description: z.string().trim().min(1, 'Description is required').max(240),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other']),
  transactionDate: z.string().refine((d) => isValidISODate(d), 'Invalid date format (YYYY-MM-DD)'),
  entryStatus: z.enum(['settled', 'unpaid_invoice', 'loan', 'transfer']).default('settled'),
  isDemo: z.boolean().optional().default(false),
});

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(60),
  type: z.enum(['income', 'expense']),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code')
    .default('#0B1F3A'),
});

const businessUpdateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  businessType: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(320).optional().nullable(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).default('INR'),
  dateFormat: z.enum(['DD-MM-YYYY', 'MM-DD-YYYY', 'YYYY-MM-DD']).default('DD-MM-YYYY'),
  timezone: z.string().trim().min(2).max(64).default('Asia/Kolkata'),
  logoUrl: z.string().optional().nullable(),
  notifyDailySummary: z.boolean().optional(),
  notifyLimitAlerts: z.boolean().optional(),
  notifyMonthlyReport: z.boolean().optional(),
});

const userProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().nullable(),
});

const selectPlanSchema = z.object({
  planCode: z.enum(['FREE', 'BASIC', 'PRO']),
});

// ========================
// PUBLIC ROUTES
// ========================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'BizzNest' });
});

app.get('/api/plans', async (_req, res) => {
  try {
    const plans = await getSubscriptionPlans();
    res.json({ plans });
  } catch (error: unknown) {
    console.error('Failed to load plans:', error);
    res.status(500).json({ error: 'Unable to load subscription plans right now.' });
  }
});

// ========================
// AUTHENTICATION ROUTES
// ========================

app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
  }

  try {
    const existing = await findUserByEmail(parsed.data.email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = hashPassword(parsed.data.password);
    const { user, business } = await createEmailUserWithBusiness({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash,
      businessName: parsed.data.businessName,
      businessType: parsed.data.businessType,
      phone: parsed.data.phone,
    });

    const subscription = await getBusinessSubscription(business.id, user.id);
    const token = signSessionToken({
      sub: user.id,
      uid: user.uid,
      email: user.email,
      tv: user.tokenVersion,
    });

    return res.status(201).json({
      token,
      user: mapUserProfile(user),
      business: mapBusinessProfile(business),
      subscription,
      hasDemoData: false,
    });
  } catch (error: unknown) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide a valid email and password.' });
  }

  try {
    const user = await findUserByEmail(parsed.data.email);
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const business = await getBusinessByOwnerId(user.id);
    if (!business) {
      return res.status(404).json({ error: 'Business workspace not found for this account.' });
    }

    const subscription = await getBusinessSubscription(business.id, user.id);
    const demoExists = await hasDemoTransactions(business.id);
    const token = signSessionToken({
      sub: user.id,
      uid: user.uid,
      email: user.email,
      tv: user.tokenVersion,
    });

    return res.json({
      token,
      user: mapUserProfile(user),
      business: mapBusinessProfile(business),
      subscription,
      hasDemoData: demoExists,
    });
  } catch (error: unknown) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

app.post('/api/auth/google', async (req, res) => {
  const parsed = googleAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid Google authentication payload.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(parsed.data.idToken);
    if (!decoded.uid || !decoded.email) {
      return res.status(401).json({ error: 'Google token did not include a verified email.' });
    }

    const { user, business } = await upsertGoogleUserWithBusiness({
      uid: decoded.uid,
      email: decoded.email,
      fullName: decoded.name || decoded.email.split('@')[0],
      businessName: parsed.data.businessName,
      businessType: parsed.data.businessType,
    });

    const subscription = await getBusinessSubscription(business.id, user.id);
    const demoExists = await hasDemoTransactions(business.id);

    return res.json({
      token: parsed.data.idToken,
      user: mapUserProfile(user),
      business: mapBusinessProfile(business),
      subscription,
      hasDemoData: demoExists,
    });
  } catch (error: unknown) {
    console.error('Google sign-in verification failed:', error);
    return res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
  }

  try {
    const user = await findUserByEmail(parsed.data.email);
    if (!user || user.authProvider === 'google' && !user.passwordHash) {
      return res.json({
        message: 'If a password-based account exists for that email, a reset code has been generated.',
        resetAvailable: false,
      });
    }

    const { rawToken, tokenHash } = generateResetToken();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db
      .update(users)
      .set({
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return res.json({
      message: 'A 15-minute password reset code has been generated (email delivery is not configured in preview mode).',
      resetAvailable: true,
      previewResetToken: rawToken,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: unknown) {
    console.error('Forgot password failed:', error);
    return res.status(500).json({ error: 'Unable to initiate password reset.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
  }

  try {
    const user = await findUserByEmail(parsed.data.email);
    if (
      !user ||
      !user.resetTokenHash ||
      !user.resetTokenExpiresAt ||
      user.resetTokenExpiresAt < new Date()
    ) {
      return res.status(400).json({ error: 'Reset code is invalid or has expired.' });
    }

    const providedHash = hashResetToken(parsed.data.resetToken);
    if (providedHash !== user.resetTokenHash) {
      return res.status(400).json({ error: 'Reset code does not match.' });
    }

    const newHash = hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({
        passwordHash: newHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        tokenVersion: user.tokenVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return res.json({ message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (error: unknown) {
    console.error('Reset password failed:', error);
    return res.status(500).json({ error: 'Unable to reset password.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subscription = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    const demoExists = await hasDemoTransactions(req.authBusiness!.id);
    return res.json({
      user: mapUserProfile(req.authUser!),
      business: mapBusinessProfile(req.authBusiness!),
      subscription,
      hasDemoData: demoExists,
    });
  } catch (error: unknown) {
    console.error('Failed to load session:', error);
    return res.status(500).json({ error: 'Unable to load workspace session.' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    // Rotate tokenVersion for local sessions so old Bearer tokens are invalidated
    if (req.authUser!.authProvider === 'email') {
      await db
        .update(users)
        .set({ tokenVersion: req.authUser!.tokenVersion + 1, updatedAt: new Date() })
        .where(eq(users.id, req.authUser!.id));
    }
    return res.json({ message: 'Signed out cleanly.' });
  } catch (error: unknown) {
    console.error('Logout error:', error);
    return res.status(500).json({ error: 'Failed to sign out.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password details.' });
  }

  try {
    const user = req.authUser!;
    if (!user.passwordHash) {
      return res.status(400).json({
        error: 'This account uses Google Sign-In. Manage your password directly in your Google Account.',
      });
    }
    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const nextVersion = user.tokenVersion + 1;
    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        tokenVersion: nextVersion,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const freshToken = signSessionToken({
      sub: user.id,
      uid: user.uid,
      email: user.email,
      tv: nextVersion,
    });

    return res.json({
      message: 'Password updated successfully.',
      token: freshToken,
    });
  } catch (error: unknown) {
    console.error('Change password error:', error);
    return res.status(500).json({ error: 'Unable to change password.' });
  }
});

// ========================
// PROFILE & BUSINESS ROUTES
// ========================

app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = userProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
  }

  try {
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.authUser!.id))
      .returning();

    return res.json({ user: mapUserProfile(updated) });
  } catch (error: unknown) {
    console.error('Profile update failed:', error);
    return res.status(500).json({ error: 'Unable to update user profile.' });
  }
});

app.put('/api/business', requireAuth, async (req: AuthRequest, res) => {
  const parsed = businessUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid business details.' });
  }

  if (!isValidSafeLogoUrl(parsed.data.logoUrl)) {
    return res.status(400).json({ error: 'Logo must be a valid HTTPS image URL or PNG/JPEG upload under 250KB.' });
  }

  try {
    const [updated] = await db
      .update(businesses)
      .set({
        name: parsed.data.name,
        businessType: parsed.data.businessType,
        ownerName: parsed.data.ownerName,
        email: parsed.data.email,
        phone: parsed.data.phone?.trim() || null,
        address: parsed.data.address?.trim() || null,
        currency: parsed.data.currency,
        dateFormat: parsed.data.dateFormat,
        timezone: parsed.data.timezone,
        logoUrl: parsed.data.logoUrl || null,
        notifyDailySummary:
          parsed.data.notifyDailySummary ?? req.authBusiness!.notifyDailySummary,
        notifyLimitAlerts:
          parsed.data.notifyLimitAlerts ?? req.authBusiness!.notifyLimitAlerts,
        notifyMonthlyReport:
          parsed.data.notifyMonthlyReport ?? req.authBusiness!.notifyMonthlyReport,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(businesses.id, req.authBusiness!.id),
          eq(businesses.ownerUserId, req.authUser!.id)
        )
      )
      .returning();

    return res.json({ business: mapBusinessProfile(updated) });
  } catch (error: unknown) {
    console.error('Business update failed:', error);
    return res.status(500).json({ error: 'Unable to save business profile.' });
  }
});

// ========================
// DASHBOARD ROUTE
// ========================

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const preset = typeof req.query.preset === 'string' ? req.query.preset : 'this_month';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const isDemo = req.query.demo === 'true';

    const summary = await getDashboardSummary({
      businessId: req.authBusiness!.id,
      preset,
      customStart: startDate,
      customEnd: endDate,
      isDemo,
    });

    const subscription = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);

    return res.json({ summary, subscription });
  } catch (error: unknown) {
    console.error('Dashboard fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load dashboard analytics.' });
  }
});

// ========================
// CATEGORIES ROUTES
// ========================

app.get('/api/categories', requireAuth, async (req: AuthRequest, res) => {
  try {
    const typeParam = req.query.type;
    const type: TransactionType | undefined =
      typeParam === 'income' || typeParam === 'expense' ? typeParam : undefined;
    const items = await listCategories(req.authBusiness!.id, type);
    return res.json({ categories: items });
  } catch (error: unknown) {
    console.error('List categories error:', error);
    return res.status(500).json({ error: 'Unable to load categories.' });
  }
});

app.post('/api/categories', requireAuth, async (req: AuthRequest, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
  }

  try {
    const subscription = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    if (!subscription.plan.allowCustomCategories) {
      return res.status(403).json({
        error: 'Custom categories are available on the Pro plan (₹199/month). Upgrade in Subscription to create custom categories.',
        code: 'PLAN_UPGRADE_REQUIRED',
        requiredPlan: 'PRO',
      });
    }

    const created = await createCategory(req.authBusiness!.id, parsed.data);
    return res.status(201).json({ category: created });
  } catch (error: unknown) {
    console.error('Create category error:', error);
    return res.status(500).json({ error: 'Unable to create category.' });
  }
});

app.put('/api/categories/:id', requireAuth, async (req: AuthRequest, res) => {
  const categoryId = Number(req.params.id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category details.' });
  }

  try {
    const updated = await updateCategory(req.authBusiness!.id, categoryId, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    return res.json({ category: updated });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'CATEGORY_TYPE_LOCKED') {
      return res.status(409).json({
        error: 'Cannot switch category between Income and Expense while transactions are assigned to it.',
      });
    }
    console.error('Update category error:', error);
    return res.status(500).json({ error: 'Unable to update category.' });
  }
});

app.delete('/api/categories/:id', requireAuth, async (req: AuthRequest, res) => {
  const categoryId = Number(req.params.id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }
  const reassignRaw = req.query.reassignToCategoryId ?? req.body?.reassignToCategoryId;
  const reassignToCategoryId = reassignRaw ? Number(reassignRaw) : undefined;

  try {
    const result = await deleteCategorySafely(
      req.authBusiness!.id,
      categoryId,
      Number.isInteger(reassignToCategoryId) ? reassignToCategoryId : undefined
    );
    if (!result.deleted) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    return res.json({
      message:
        result.reassignedCount > 0
          ? `Category deleted and ${result.reassignedCount} transaction(s) safely reassigned.`
          : 'Category deleted.',
      reassignedCount: result.reassignedCount,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('CATEGORY_IN_USE:')) {
      const count = Number(error.message.split(':')[1] || 0);
      return res.status(409).json({
        error: `This category is used by ${count} transaction(s). Select another category of the same type to reassign them before deleting.`,
        code: 'CATEGORY_IN_USE',
        transactionCount: count,
      });
    }
    if (error instanceof Error && error.message === 'INVALID_REASSIGN_TARGET') {
      return res.status(400).json({ error: 'Please select a valid replacement category of the same type.' });
    }
    console.error('Delete category error:', error);
    return res.status(500).json({ error: 'Unable to delete category.' });
  }
});

// ========================
// TRANSACTIONS ROUTES
// ========================

app.get('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const typeParam = req.query.type;
    const type: TransactionType | undefined =
      typeParam === 'income' || typeParam === 'expense' ? typeParam : undefined;

    const categoryIdRaw = Number(req.query.categoryId);
    const categoryId = Number.isInteger(categoryIdRaw) && categoryIdRaw > 0 ? categoryIdRaw : undefined;

    const pmParam = req.query.paymentMethod;
    const allowedMethods: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Other'];
    const paymentMethod =
      typeof pmParam === 'string' && allowedMethods.includes(pmParam as PaymentMethod)
        ? (pmParam as PaymentMethod)
        : undefined;

    const startDate =
      typeof req.query.startDate === 'string' && isValidISODate(req.query.startDate)
        ? req.query.startDate
        : undefined;
    const endDate =
      typeof req.query.endDate === 'string' && isValidISODate(req.query.endDate)
        ? req.query.endDate
        : undefined;

    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const sortBy =
      req.query.sortBy === 'amount' || req.query.sortBy === 'category' ? req.query.sortBy : 'date';
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 15;
    const isDemo = req.query.demo === 'true';

    const result = await queryTransactions({
      businessId: req.authBusiness!.id,
      isDemo,
      type,
      categoryId,
      paymentMethod,
      search,
      startDate,
      endDate,
      sortBy,
      sortDir,
      page,
      pageSize,
    });

    return res.json(result);
  } catch (error: unknown) {
    console.error('Query transactions error:', error);
    return res.status(500).json({ error: 'Unable to load transactions.' });
  }
});

app.post('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
  const parsed = transactionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid transaction fields.' });
  }

  try {
    // Enforce monthly transaction limit on real ledger entries
    if (!parsed.data.isDemo) {
      const sub = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
      if (sub.plan.monthlyTxLimit !== null && sub.monthlyTransactionsUsed >= sub.plan.monthlyTxLimit) {
        return res.status(403).json({
          error: `Monthly limit reached (${sub.plan.monthlyTxLimit} transactions on ${sub.plan.name} plan). Upgrade your subscription to add more transactions.`,
          code: 'TX_LIMIT_REACHED',
          requiredPlan: sub.planCode === 'FREE' ? 'BASIC' : 'PRO',
        });
      }
    }

    const created = await createTransaction({
      businessId: req.authBusiness!.id,
      userId: req.authUser!.id,
      categoryId: parsed.data.categoryId,
      type: parsed.data.type,
      amount: parsed.data.amount.toFixed(2),
      description: parsed.data.description,
      paymentMethod: parsed.data.paymentMethod,
      transactionDate: parsed.data.transactionDate,
      entryStatus: parsed.data.entryStatus as EntryStatus,
      isDemo: parsed.data.isDemo,
    });

    const subscription = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    return res.status(201).json({ transaction: created, subscription });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'INVALID_CATEGORY') {
      return res.status(400).json({ error: 'Selected category does not match transaction type.' });
    }
    console.error('Create transaction error:', error);
    return res.status(500).json({ error: 'Unable to record transaction.' });
  }
});

app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
  const transactionId = Number(req.params.id);
  if (!Number.isInteger(transactionId) || transactionId <= 0) {
    return res.status(400).json({ error: 'Invalid transaction ID.' });
  }

  const parsed = transactionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid transaction fields.' });
  }

  try {
    const updated = await updateTransaction(req.authBusiness!.id, transactionId, {
      categoryId: parsed.data.categoryId,
      type: parsed.data.type,
      amount: parsed.data.amount.toFixed(2),
      description: parsed.data.description,
      paymentMethod: parsed.data.paymentMethod,
      transactionDate: parsed.data.transactionDate,
      entryStatus: parsed.data.entryStatus as EntryStatus,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    return res.json({ transaction: updated });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'INVALID_CATEGORY') {
      return res.status(400).json({ error: 'Selected category does not match transaction type.' });
    }
    console.error('Update transaction error:', error);
    return res.status(500).json({ error: 'Unable to update transaction.' });
  }
});

app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
  const transactionId = Number(req.params.id);
  if (!Number.isInteger(transactionId) || transactionId <= 0) {
    return res.status(400).json({ error: 'Invalid transaction ID.' });
  }

  try {
    const deleted = await deleteTransaction(req.authBusiness!.id, transactionId);
    if (!deleted) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    const subscription = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    return res.json({ message: 'Transaction deleted.', subscription });
  } catch (error: unknown) {
    console.error('Delete transaction error:', error);
    return res.status(500).json({ error: 'Unable to delete transaction.' });
  }
});

// ========================
// REPORTS & EXPORTS ROUTES
// ========================

app.get('/api/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const reportType = typeof req.query.reportType === 'string' ? req.query.reportType : 'monthly';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const isDemo = req.query.demo === 'true';

    const report = await getReportSummary({
      businessId: req.authBusiness!.id,
      reportType,
      customStart: startDate,
      customEnd: endDate,
      isDemo,
    });

    return res.json({ report });
  } catch (error: unknown) {
    console.error('Report summary error:', error);
    return res.status(500).json({ error: 'Unable to generate report.' });
  }
});

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Mitigate CSV formula injection in spreadsheet apps
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

app.get('/api/reports/export/csv', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sub = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    if (!sub.plan.allowCsvExport) {
      return res.status(403).json({
        error: 'CSV export requires the Basic (₹99/month) or Pro (₹199/month) plan.',
        code: 'PLAN_UPGRADE_REQUIRED',
        requiredPlan: 'BASIC',
      });
    }

    const reportType = typeof req.query.reportType === 'string' ? req.query.reportType : 'monthly';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const isDemo = req.query.demo === 'true';

    const report = await getReportSummary({
      businessId: req.authBusiness!.id,
      reportType,
      customStart: startDate,
      customEnd: endDate,
      isDemo,
    });

    const business = mapBusinessProfile(req.authBusiness!);
    const headers = [
      'Transaction ID',
      'Date',
      'Type',
      'Category',
      'Description',
      'Payment Method',
      'Status',
      `Amount (${business.currency})`,
      'Ledger',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const tx of report.transactions) {
      lines.push(
        [
          tx.transactionCode,
          formatDateDisplay(tx.transactionDate, business.dateFormat),
          tx.type === 'income' ? 'Income' : 'Expense',
          tx.categoryName,
          tx.description,
          tx.paymentMethod,
          tx.entryStatus,
          tx.amount.toFixed(2),
          tx.isDemo ? 'Demo' : 'Real',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    lines.push('');
    lines.push(['Summary', 'Total Income', report.totals.totalIncome.toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Summary', 'Total Expenses', report.totals.totalExpenses.toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Summary', 'Net Profit', report.totals.netProfit.toFixed(2)].map(escapeCsvCell).join(','));

    const filename = `bizznest-ledger-${report.dateRange.startDate}-to-${report.dateRange.endDate}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(lines.join('\n'));
  } catch (error: unknown) {
    console.error('CSV export error:', error);
    return res.status(500).json({ error: 'Unable to export CSV right now.' });
  }
});

app.get('/api/reports/export/pdf', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sub = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    if (!sub.plan.allowPdfExport) {
      return res.status(403).json({
        error: 'PDF financial reports require the Basic (₹99/month) or Pro (₹199/month) plan.',
        code: 'PLAN_UPGRADE_REQUIRED',
        requiredPlan: 'BASIC',
      });
    }

    const reportType = typeof req.query.reportType === 'string' ? req.query.reportType : 'monthly';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const isDemo = req.query.demo === 'true';

    const report = await getReportSummary({
      businessId: req.authBusiness!.id,
      reportType,
      customStart: startDate,
      customEnd: endDate,
      isDemo,
    });

    const business = mapBusinessProfile(req.authBusiness!);
    streamFinancialReportPdf(res, business, report);
  } catch (error: unknown) {
    console.error('PDF export error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to generate PDF report.' });
    }
  }
});

// ========================
// SUBSCRIPTIONS ROUTES
// ========================

app.get('/api/subscriptions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const plans = await getSubscriptionPlans();
    const current = await getBusinessSubscription(req.authBusiness!.id, req.authUser!.id);
    return res.json({ plans, current });
  } catch (error: unknown) {
    console.error('Get subscriptions error:', error);
    return res.status(500).json({ error: 'Unable to load subscription details.' });
  }
});

app.post('/api/subscriptions/select', requireAuth, async (req: AuthRequest, res) => {
  const parsed = selectPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid subscription plan.' });
  }

  try {
    const updated = await selectBusinessPlan(
      req.authBusiness!.id,
      req.authUser!.id,
      parsed.data.planCode as PlanCode
    );
    const notice =
      parsed.data.planCode === 'FREE'
        ? 'Switched to the Free plan (₹0/month).'
        : `${updated.plan.name} plan features unlocked in evaluation mode — no payment was charged (Razorpay billing gateway pending integration).`;

    return res.json({
      subscription: updated,
      paymentVerified: false,
      message: notice,
    });
  } catch (error: unknown) {
    console.error('Select plan error:', error);
    return res.status(500).json({ error: 'Unable to update subscription plan.' });
  }
});

// ========================
// DEMO DATA ROUTES (Strictly isolated from real ledger)
// ========================

app.post('/api/demo/seed', requireAuth, async (req: AuthRequest, res) => {
  try {
    const count = await seedDemoData(req.authBusiness!.id, req.authUser!.id);
    return res.json({
      message: `Loaded ${count} realistic sample transactions in the isolated Demo Ledger.`,
      count,
      hasDemoData: true,
    });
  } catch (error: unknown) {
    console.error('Seed demo data error:', error);
    return res.status(500).json({ error: 'Unable to load demo data.' });
  }
});

app.delete('/api/demo/clear', requireAuth, async (req: AuthRequest, res) => {
  try {
    const count = await clearDemoData(req.authBusiness!.id);
    return res.json({
      message: `Removed ${count} sample demo transaction(s). Your real ledger is untouched.`,
      removedCount: count,
      hasDemoData: false,
    });
  } catch (error: unknown) {
    console.error('Clear demo data error:', error);
    return res.status(500).json({ error: 'Unable to clear demo data.' });
  }
});

// Catch unknown /api routes with JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// ========================
// FRONTEND SERVING (Vite dev middleware in dev, dist/ static in production)
// ========================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BizzNest server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BizzNest server:', err);
  process.exit(1);
});

// Keep explicit sql export reference clean
void sql;

import crypto from 'crypto';
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  businesses,
  categories,
  subscriptionPlans,
  transactions,
  users,
  userSubscriptions,
} from './schema.ts';
import {
  addDaysISO,
  endOfMonthISO,
  formatMonthShort,
  fromPaise,
  getNowISTLabel,
  getPreviousPeriod,
  getTodayIST,
  resolveDatePreset,
  resolveReportRange,
  shiftMonthsISO,
  startOfMonthISO,
  toPaise,
} from '../lib/dates.ts';
import type {
  BusinessProfile,
  CategoryDTO,
  DashboardSummaryDTO,
  EntryStatus,
  PaymentMethod,
  PlanCode,
  ReportSummaryDTO,
  SubscriptionPlanDTO,
  TransactionDTO,
  TransactionType,
  UserProfile,
  UserSubscriptionDTO,
} from '../shared/types.ts';

const DEFAULT_EXPENSE_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Rent', color: '#0B1F3A' },
  { name: 'Electricity', color: '#D97706' },
  { name: 'Employee Salary', color: '#2563EB' },
  { name: 'Inventory', color: '#059669' },
  { name: 'Transportation', color: '#7C3AED' },
  { name: 'Marketing', color: '#DB2777' },
  { name: 'Maintenance', color: '#EA580C' },
  { name: 'Food', color: '#0D9488' },
  { name: 'Internet', color: '#4F46E5' },
  { name: 'Other', color: '#64748B' },
];

const DEFAULT_INCOME_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Sales Revenue', color: '#059669' },
  { name: 'Service Fees', color: '#0B1F3A' },
  { name: 'Online Orders', color: '#2563EB' },
  { name: 'Wholesale', color: '#0D9488' },
  { name: 'Commission', color: '#7C3AED' },
  { name: 'Other Income', color: '#64748B' },
];

const DEFAULT_PLANS: Array<{
  code: PlanCode;
  name: string;
  tagline: string;
  priceInr: string;
  monthlyTxLimit: number | null;
  allowAdvancedFilters: boolean;
  allowPdfExport: boolean;
  allowCsvExport: boolean;
  allowCustomCategories: boolean;
  allowAdvancedAnalytics: boolean;
}> = [
  {
    code: 'FREE',
    name: 'Free',
    tagline: 'For solo shops getting organized',
    priceInr: '0.00',
    monthlyTxLimit: 30,
    allowAdvancedFilters: false,
    allowPdfExport: false,
    allowCsvExport: false,
    allowCustomCategories: false,
    allowAdvancedAnalytics: false,
  },
  {
    code: 'BASIC',
    name: 'Basic',
    tagline: 'For growing retail & service businesses',
    priceInr: '99.00',
    monthlyTxLimit: 500,
    allowAdvancedFilters: true,
    allowPdfExport: true,
    allowCsvExport: true,
    allowCustomCategories: false,
    allowAdvancedAnalytics: false,
  },
  {
    code: 'PRO',
    name: 'Pro',
    tagline: 'For high-volume shops needing full analytics',
    priceInr: '199.00',
    monthlyTxLimit: null,
    allowAdvancedFilters: true,
    allowPdfExport: true,
    allowCsvExport: true,
    allowCustomCategories: true,
    allowAdvancedAnalytics: true,
  },
];

let plansEnsured = false;

export async function ensureSubscriptionPlans(): Promise<void> {
  if (plansEnsured) return;
  try {
    for (const plan of DEFAULT_PLANS) {
      await db
        .insert(subscriptionPlans)
        .values(plan)
        .onConflictDoNothing({ target: subscriptionPlans.code });
    }
    plansEnsured = true;
  } catch (error) {
    console.error('Database query failed in ensureSubscriptionPlans:', error);
    throw new Error('Failed to initialize subscription plans.', { cause: error });
  }
}

export async function seedDefaultCategoriesForBusiness(businessId: number): Promise<void> {
  try {
    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.businessId, businessId))
      .limit(1);

    if (existing.length > 0) return;

    const rows = [
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        businessId,
        name: c.name,
        type: 'expense' as const,
        isDefault: true,
        color: c.color,
      })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({
        businessId,
        name: c.name,
        type: 'income' as const,
        isDefault: true,
        color: c.color,
      })),
    ];

    await db.insert(categories).values(rows);
  } catch (error) {
    console.error('Database query failed in seedDefaultCategoriesForBusiness:', error);
    throw new Error('Failed to create default categories.', { cause: error });
  }
}

export function mapUserProfile(row: typeof users.$inferSelect): UserProfile {
  return {
    id: row.id,
    uid: row.uid,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    authProvider: row.authProvider === 'google' ? 'google' : 'email',
  };
}

export function mapBusinessProfile(row: typeof businesses.$inferSelect): BusinessProfile {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    name: row.name,
    businessType: row.businessType,
    ownerName: row.ownerName,
    email: row.email,
    phone: row.phone,
    address: row.address,
    currency: row.currency,
    dateFormat: row.dateFormat,
    timezone: row.timezone,
    logoUrl: row.logoUrl,
    notifyDailySummary: row.notifyDailySummary,
    notifyLimitAlerts: row.notifyLimitAlerts,
    notifyMonthlyReport: row.notifyMonthlyReport,
  };
}

export function mapPlanDTO(row: typeof subscriptionPlans.$inferSelect): SubscriptionPlanDTO {
  return {
    id: row.id,
    code: row.code as PlanCode,
    name: row.name,
    tagline: row.tagline,
    priceInr: Number(row.priceInr),
    monthlyTxLimit: row.monthlyTxLimit,
    allowAdvancedFilters: row.allowAdvancedFilters,
    allowPdfExport: row.allowPdfExport,
    allowCsvExport: row.allowCsvExport,
    allowCustomCategories: row.allowCustomCategories,
    allowAdvancedAnalytics: row.allowAdvancedAnalytics,
  };
}

export async function findUserByEmail(email: string) {
  try {
    const normalized = email.trim().toLowerCase();
    const rows = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in findUserByEmail:', error);
    throw new Error('Unable to look up account.', { cause: error });
  }
}

export async function findUserById(id: number) {
  try {
    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in findUserById:', error);
    throw new Error('Unable to load user profile.', { cause: error });
  }
}

export async function createEmailUserWithBusiness(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  businessName: string;
  businessType: string;
  phone?: string | null;
}) {
  await ensureSubscriptionPlans();
  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const uid = `local_${crypto.randomUUID()}`;

    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        fullName: input.fullName.trim(),
        email: normalizedEmail,
        passwordHash: input.passwordHash,
        authProvider: 'email',
        phone: input.phone?.trim() || null,
      })
      .returning();

    const [createdBusiness] = await db
      .insert(businesses)
      .values({
        ownerUserId: createdUser.id,
        name: input.businessName.trim(),
        businessType: input.businessType.trim(),
        ownerName: input.fullName.trim(),
        email: normalizedEmail,
        phone: input.phone?.trim() || null,
        currency: 'INR',
        dateFormat: 'DD-MM-YYYY',
        timezone: 'Asia/Kolkata',
      })
      .returning();

    await seedDefaultCategoriesForBusiness(createdBusiness.id);

    await db
      .insert(userSubscriptions)
      .values({
        userId: createdUser.id,
        businessId: createdBusiness.id,
        planCode: 'FREE',
        status: 'active',
        billingProvider: 'razorpay_ready',
      })
      .onConflictDoNothing({ target: userSubscriptions.businessId });

    return { user: createdUser, business: createdBusiness };
  } catch (error) {
    console.error('Database query failed in createEmailUserWithBusiness:', error);
    throw new Error('Unable to create account. Please try again.', { cause: error });
  }
}

export async function upsertGoogleUserWithBusiness(input: {
  uid: string;
  email: string;
  fullName: string;
  businessName?: string;
  businessType?: string;
}) {
  await ensureSubscriptionPlans();
  try {
    const normalizedEmail = input.email.trim().toLowerCase();

    // Check if an account already exists with this email (link Firebase UID safely)
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    let userRow: typeof users.$inferSelect;
    if (existingByEmail.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          uid: input.uid,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      userRow = updated;
    } else {
      const [upserted] = await db
        .insert(users)
        .values({
          uid: input.uid,
          fullName: input.fullName.trim() || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          authProvider: 'google',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: normalizedEmail,
            updatedAt: new Date(),
          },
        })
        .returning();
      userRow = upserted;
    }

    const existingBusiness = await db
      .select()
      .from(businesses)
      .where(eq(businesses.ownerUserId, userRow.id))
      .limit(1);

    let businessRow: typeof businesses.$inferSelect;
    if (existingBusiness.length > 0) {
      businessRow = existingBusiness[0];
    } else {
      const defaultBizName = input.businessName?.trim() || `${userRow.fullName}'s Business`;
      const [createdBiz] = await db
        .insert(businesses)
        .values({
          ownerUserId: userRow.id,
          name: defaultBizName,
          businessType: input.businessType?.trim() || 'Retail Shop',
          ownerName: userRow.fullName,
          email: normalizedEmail,
          currency: 'INR',
          dateFormat: 'DD-MM-YYYY',
          timezone: 'Asia/Kolkata',
        })
        .onConflictDoNothing({ target: businesses.ownerUserId })
        .returning();

      if (createdBiz) {
        businessRow = createdBiz;
      } else {
        const refetched = await db
          .select()
          .from(businesses)
          .where(eq(businesses.ownerUserId, userRow.id))
          .limit(1);
        businessRow = refetched[0];
      }
    }

    await seedDefaultCategoriesForBusiness(businessRow.id);

    await db
      .insert(userSubscriptions)
      .values({
        userId: userRow.id,
        businessId: businessRow.id,
        planCode: 'FREE',
        status: 'active',
        billingProvider: 'razorpay_ready',
      })
      .onConflictDoNothing({ target: userSubscriptions.businessId });

    return { user: userRow, business: businessRow };
  } catch (error) {
    console.error('Database query failed in upsertGoogleUserWithBusiness:', error);
    throw new Error('Unable to sign in with Google right now.', { cause: error });
  }
}

export async function getBusinessByOwnerId(userId: number) {
  try {
    const rows = await db
      .select()
      .from(businesses)
      .where(eq(businesses.ownerUserId, userId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getBusinessByOwnerId:', error);
    throw new Error('Unable to load business profile.', { cause: error });
  }
}

export async function getSubscriptionPlans(): Promise<SubscriptionPlanDTO[]> {
  await ensureSubscriptionPlans();
  try {
    const rows = await db
      .select()
      .from(subscriptionPlans)
      .orderBy(asc(subscriptionPlans.priceInr));
    return rows.map(mapPlanDTO);
  } catch (error) {
    console.error('Database query failed in getSubscriptionPlans:', error);
    throw new Error('Unable to load subscription plans.', { cause: error });
  }
}

export async function getBusinessSubscription(businessId: number, userId: number): Promise<UserSubscriptionDTO> {
  await ensureSubscriptionPlans();
  try {
    let subRows = await db
      .select()
      .from(userSubscriptions)
      .where(eq(userSubscriptions.businessId, businessId))
      .limit(1);

    if (subRows.length === 0) {
      await db
        .insert(userSubscriptions)
        .values({
          userId,
          businessId,
          planCode: 'FREE',
          status: 'active',
          billingProvider: 'razorpay_ready',
        })
        .onConflictDoNothing({ target: userSubscriptions.businessId });
      subRows = await db
        .select()
        .from(userSubscriptions)
        .where(eq(userSubscriptions.businessId, businessId))
        .limit(1);
    }

    const sub = subRows[0];
    const planRows = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, sub.planCode))
      .limit(1);

    const today = getTodayIST();
    const monthStart = startOfMonthISO(today);
    const monthEnd = endOfMonthISO(today);

    const [usageRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(
        and(
          eq(transactions.businessId, businessId),
          eq(transactions.isDemo, false),
          gte(transactions.transactionDate, monthStart),
          lte(transactions.transactionDate, monthEnd)
        )
      );

    return {
      planCode: sub.planCode as PlanCode,
      status: sub.status,
      billingProvider: sub.billingProvider,
      currentPeriodStart: sub.currentPeriodStart.toISOString(),
      currentPeriodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
      plan: mapPlanDTO(planRows[0]),
      monthlyTransactionsUsed: usageRow?.count ?? 0,
    };
  } catch (error) {
    console.error('Database query failed in getBusinessSubscription:', error);
    throw new Error('Unable to load subscription status.', { cause: error });
  }
}

export async function selectBusinessPlan(
  businessId: number,
  userId: number,
  planCode: PlanCode
): Promise<UserSubscriptionDTO> {
  await ensureSubscriptionPlans();
  try {
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);

    await db
      .insert(userSubscriptions)
      .values({
        userId,
        businessId,
        planCode,
        status: planCode === 'FREE' ? 'active' : 'preview_trial',
        billingProvider: 'razorpay_ready',
        currentPeriodStart: new Date(),
        currentPeriodEnd: planCode === 'FREE' ? null : nextMonth,
      })
      .onConflictDoUpdate({
        target: userSubscriptions.businessId,
        set: {
          planCode,
          status: planCode === 'FREE' ? 'active' : 'preview_trial',
          currentPeriodStart: new Date(),
          currentPeriodEnd: planCode === 'FREE' ? null : nextMonth,
          updatedAt: new Date(),
        },
      });

    return await getBusinessSubscription(businessId, userId);
  } catch (error) {
    console.error('Database query failed in selectBusinessPlan:', error);
    throw new Error('Unable to update subscription plan.', { cause: error });
  }
}

export async function hasDemoTransactions(businessId: number): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.businessId, businessId), eq(transactions.isDemo, true)))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    console.error('Database query failed in hasDemoTransactions:', error);
    return false;
  }
}

export async function listCategories(businessId: number, type?: TransactionType): Promise<CategoryDTO[]> {
  try {
    const conditions = [eq(categories.businessId, businessId)];
    if (type) conditions.push(eq(categories.type, type));

    const catRows = await db
      .select()
      .from(categories)
      .where(and(...conditions))
      .orderBy(asc(categories.type), desc(categories.isDefault), asc(categories.name));

    const counts = await db
      .select({
        categoryId: transactions.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(transactions)
      .where(eq(transactions.businessId, businessId))
      .groupBy(transactions.categoryId);

    const countMap = new Map<number, number>(counts.map((c) => [c.categoryId, c.count]));

    return catRows.map((c) => ({
      id: c.id,
      businessId: c.businessId,
      name: c.name,
      type: c.type as TransactionType,
      isDefault: c.isDefault,
      color: c.color,
      transactionCount: countMap.get(c.id) ?? 0,
    }));
  } catch (error) {
    console.error('Database query failed in listCategories:', error);
    throw new Error('Unable to load categories.', { cause: error });
  }
}

export async function createCategory(
  businessId: number,
  input: { name: string; type: TransactionType; color: string }
): Promise<CategoryDTO> {
  try {
    const [created] = await db
      .insert(categories)
      .values({
        businessId,
        name: input.name.trim(),
        type: input.type,
        isDefault: false,
        color: input.color,
      })
      .returning();

    return {
      id: created.id,
      businessId: created.businessId,
      name: created.name,
      type: created.type as TransactionType,
      isDefault: created.isDefault,
      color: created.color,
      transactionCount: 0,
    };
  } catch (error) {
    console.error('Database query failed in createCategory:', error);
    throw new Error('Unable to create category.', { cause: error });
  }
}

export async function updateCategory(
  businessId: number,
  categoryId: number,
  input: { name: string; type: TransactionType; color: string }
): Promise<CategoryDTO | null> {
  try {
    const existing = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.businessId, businessId)))
      .limit(1);

    if (existing.length === 0) return null;

    // Prevent changing type if transactions already exist under this category
    if (existing[0].type !== input.type) {
      const [used] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(transactions)
        .where(and(eq(transactions.businessId, businessId), eq(transactions.categoryId, categoryId)));
      if ((used?.count ?? 0) > 0) {
        throw new Error('CATEGORY_TYPE_LOCKED');
      }
    }

    const [updated] = await db
      .update(categories)
      .set({
        name: input.name.trim(),
        type: input.type,
        color: input.color,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, categoryId), eq(categories.businessId, businessId)))
      .returning();

    return {
      id: updated.id,
      businessId: updated.businessId,
      name: updated.name,
      type: updated.type as TransactionType,
      isDefault: updated.isDefault,
      color: updated.color,
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'CATEGORY_TYPE_LOCKED') {
      throw error;
    }
    console.error('Database query failed in updateCategory:', error);
    throw new Error('Unable to update category.', { cause: error });
  }
}

export async function deleteCategorySafely(
  businessId: number,
  categoryId: number,
  reassignToCategoryId?: number
): Promise<{ deleted: boolean; reassignedCount: number }> {
  try {
    const existing = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.businessId, businessId)))
      .limit(1);

    if (existing.length === 0) {
      return { deleted: false, reassignedCount: 0 };
    }

    const [usage] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(and(eq(transactions.businessId, businessId), eq(transactions.categoryId, categoryId)));

    const usedCount = usage?.count ?? 0;

    if (usedCount > 0) {
      if (!reassignToCategoryId || reassignToCategoryId === categoryId) {
        throw new Error(`CATEGORY_IN_USE:${usedCount}`);
      }

      const targetRows = await db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.id, reassignToCategoryId),
            eq(categories.businessId, businessId),
            eq(categories.type, existing[0].type)
          )
        )
        .limit(1);

      if (targetRows.length === 0) {
        throw new Error('INVALID_REASSIGN_TARGET');
      }

      await db
        .update(transactions)
        .set({ categoryId: reassignToCategoryId, updatedAt: new Date() })
        .where(and(eq(transactions.businessId, businessId), eq(transactions.categoryId, categoryId)));
    }

    await db
      .delete(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.businessId, businessId)));

    return { deleted: true, reassignedCount: usedCount };
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      (error.message.startsWith('CATEGORY_IN_USE:') || error.message === 'INVALID_REASSIGN_TARGET')
    ) {
      throw error;
    }
    console.error('Database query failed in deleteCategorySafely:', error);
    throw new Error('Unable to delete category.', { cause: error });
  }
}

function generateTransactionCode(type: TransactionType, dateStr: string): string {
  const prefix = type === 'income' ? 'INC' : 'EXP';
  const compact = dateStr.replace(/-/g, '').slice(2);
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${compact}-${rand}`;
}

export async function createTransaction(input: {
  businessId: number;
  userId: number;
  categoryId: number;
  type: TransactionType;
  amount: string;
  description: string;
  paymentMethod: PaymentMethod;
  transactionDate: string;
  entryStatus: EntryStatus;
  isDemo?: boolean;
}): Promise<TransactionDTO> {
  try {
    const catRows = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.businessId, input.businessId),
          eq(categories.type, input.type)
        )
      )
      .limit(1);

    if (catRows.length === 0) {
      throw new Error('INVALID_CATEGORY');
    }

    const code = generateTransactionCode(input.type, input.transactionDate);
    const [created] = await db
      .insert(transactions)
      .values({
        transactionCode: code,
        businessId: input.businessId,
        userId: input.userId,
        categoryId: input.categoryId,
        type: input.type,
        amount: Number(input.amount).toFixed(2),
        description: input.description.trim(),
        paymentMethod: input.paymentMethod,
        transactionDate: input.transactionDate,
        entryStatus: input.entryStatus,
        isDemo: Boolean(input.isDemo),
      })
      .returning();

    return {
      id: created.id,
      transactionCode: created.transactionCode,
      businessId: created.businessId,
      categoryId: created.categoryId,
      categoryName: catRows[0].name,
      categoryColor: catRows[0].color,
      type: created.type as TransactionType,
      amount: fromPaise(toPaise(created.amount)),
      description: created.description,
      paymentMethod: created.paymentMethod as PaymentMethod,
      transactionDate: created.transactionDate,
      entryStatus: created.entryStatus as EntryStatus,
      isDemo: created.isDemo,
      createdAt: created.createdAt.toISOString(),
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'INVALID_CATEGORY') {
      throw error;
    }
    console.error('Database query failed in createTransaction:', error);
    throw new Error('Unable to save transaction.', { cause: error });
  }
}

export async function updateTransaction(
  businessId: number,
  transactionId: number,
  input: {
    categoryId: number;
    type: TransactionType;
    amount: string;
    description: string;
    paymentMethod: PaymentMethod;
    transactionDate: string;
    entryStatus: EntryStatus;
  }
): Promise<TransactionDTO | null> {
  try {
    const catRows = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.businessId, businessId),
          eq(categories.type, input.type)
        )
      )
      .limit(1);

    if (catRows.length === 0) {
      throw new Error('INVALID_CATEGORY');
    }

    const [updated] = await db
      .update(transactions)
      .set({
        categoryId: input.categoryId,
        type: input.type,
        amount: Number(input.amount).toFixed(2),
        description: input.description.trim(),
        paymentMethod: input.paymentMethod,
        transactionDate: input.transactionDate,
        entryStatus: input.entryStatus,
        updatedAt: new Date(),
      })
      .where(and(eq(transactions.id, transactionId), eq(transactions.businessId, businessId)))
      .returning();

    if (!updated) return null;

    return {
      id: updated.id,
      transactionCode: updated.transactionCode,
      businessId: updated.businessId,
      categoryId: updated.categoryId,
      categoryName: catRows[0].name,
      categoryColor: catRows[0].color,
      type: updated.type as TransactionType,
      amount: fromPaise(toPaise(updated.amount)),
      description: updated.description,
      paymentMethod: updated.paymentMethod as PaymentMethod,
      transactionDate: updated.transactionDate,
      entryStatus: updated.entryStatus as EntryStatus,
      isDemo: updated.isDemo,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'INVALID_CATEGORY') {
      throw error;
    }
    console.error('Database query failed in updateTransaction:', error);
    throw new Error('Unable to update transaction.', { cause: error });
  }
}

export async function deleteTransaction(businessId: number, transactionId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(transactions)
      .where(and(eq(transactions.id, transactionId), eq(transactions.businessId, businessId)))
      .returning({ id: transactions.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteTransaction:', error);
    throw new Error('Unable to delete transaction.', { cause: error });
  }
}

export async function queryTransactions(params: {
  businessId: number;
  isDemo: boolean;
  type?: TransactionType;
  categoryId?: number;
  paymentMethod?: PaymentMethod;
  search?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: 'date' | 'amount' | 'category';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}): Promise<{
  items: TransactionDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  periodIncome: number;
  periodExpense: number;
  periodNet: number;
}> {
  try {
    const conditions = [
      eq(transactions.businessId, params.businessId),
      eq(transactions.isDemo, params.isDemo),
    ];

    if (params.type) conditions.push(eq(transactions.type, params.type));
    if (params.categoryId) conditions.push(eq(transactions.categoryId, params.categoryId));
    if (params.paymentMethod) conditions.push(eq(transactions.paymentMethod, params.paymentMethod));
    if (params.startDate) conditions.push(gte(transactions.transactionDate, params.startDate));
    if (params.endDate) conditions.push(lte(transactions.transactionDate, params.endDate));
    if (params.search && params.search.trim()) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(transactions.description, pattern),
          ilike(transactions.transactionCode, pattern),
          ilike(categories.name, pattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const allMatching = await db
      .select({
        id: transactions.id,
        transactionCode: transactions.transactionCode,
        businessId: transactions.businessId,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        categoryColor: categories.color,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        paymentMethod: transactions.paymentMethod,
        transactionDate: transactions.transactionDate,
        entryStatus: transactions.entryStatus,
        isDemo: transactions.isDemo,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .innerJoin(categories, eq(transactions.categoryId, categories.id))
      .where(whereClause)
      .orderBy(
        params.sortBy === 'amount'
          ? params.sortDir === 'asc'
            ? asc(transactions.amount)
            : desc(transactions.amount)
          : params.sortBy === 'category'
            ? params.sortDir === 'asc'
              ? asc(categories.name)
              : desc(categories.name)
            : params.sortDir === 'asc'
              ? asc(transactions.transactionDate)
              : desc(transactions.transactionDate),
        desc(transactions.id)
      );

    let incomePaise = 0;
    let expensePaise = 0;
    for (const row of allMatching) {
      if (row.entryStatus !== 'settled') continue;
      const p = toPaise(row.amount);
      if (row.type === 'income') incomePaise += p;
      else expensePaise += p;
    }

    const total = allMatching.length;
    const pageSize = Math.min(100, Math.max(5, params.pageSize || 15));
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(totalPages, Math.max(1, params.page || 1));
    const slice = allMatching.slice((page - 1) * pageSize, page * pageSize);

    return {
      items: slice.map((r) => ({
        id: r.id,
        transactionCode: r.transactionCode,
        businessId: r.businessId,
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        categoryColor: r.categoryColor,
        type: r.type as TransactionType,
        amount: fromPaise(toPaise(r.amount)),
        description: r.description,
        paymentMethod: r.paymentMethod as PaymentMethod,
        transactionDate: r.transactionDate,
        entryStatus: r.entryStatus as EntryStatus,
        isDemo: r.isDemo,
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages,
      periodIncome: fromPaise(incomePaise),
      periodExpense: fromPaise(expensePaise),
      periodNet: fromPaise(incomePaise - expensePaise),
    };
  } catch (error) {
    console.error('Database query failed in queryTransactions:', error);
    throw new Error('Unable to load transactions.', { cause: error });
  }
}

function calcGrowthPct(currentPaise: number, prevPaise: number): number | null {
  if (prevPaise === 0) {
    return currentPaise > 0 ? 100 : null;
  }
  return Math.round(((currentPaise - prevPaise) / Math.abs(prevPaise)) * 1000) / 10;
}

export async function getDashboardSummary(params: {
  businessId: number;
  preset: string;
  customStart?: string;
  customEnd?: string;
  isDemo: boolean;
}): Promise<DashboardSummaryDTO> {
  try {
    const dateRange = resolveDatePreset(params.preset, params.customStart, params.customEnd);
    const { prevStart, prevEnd } = getPreviousPeriod(dateRange.startDate, dateRange.endDate);
    const today = getTodayIST();
    const weekStart = addDaysISO(today, -6);
    const monthStart = startOfMonthISO(today);
    const yearStart = `${today.slice(0, 4)}-01-01`;
    const sixMonthsStart = startOfMonthISO(shiftMonthsISO(today, -5));

    // Earliest date needed for all dashboard widgets & 6-month trend
    const earliestDate = [dateRange.startDate, prevStart, yearStart, sixMonthsStart].sort()[0];
    const latestDate = [dateRange.endDate, today].sort().reverse()[0];

    const allRows = await db
      .select({
        id: transactions.id,
        transactionCode: transactions.transactionCode,
        businessId: transactions.businessId,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        categoryColor: categories.color,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        paymentMethod: transactions.paymentMethod,
        transactionDate: transactions.transactionDate,
        entryStatus: transactions.entryStatus,
        isDemo: transactions.isDemo,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .innerJoin(categories, eq(transactions.categoryId, categories.id))
      .where(
        and(
          eq(transactions.businessId, params.businessId),
          eq(transactions.isDemo, params.isDemo),
          gte(transactions.transactionDate, earliestDate),
          lte(transactions.transactionDate, latestDate)
        )
      )
      .orderBy(desc(transactions.transactionDate), desc(transactions.id));

    const demoExists = await hasDemoTransactions(params.businessId);

    // Selected period KPIs
    let periodIncome = 0;
    let periodExpenses = 0;
    let periodCount = 0;
    let excludedCount = 0;
    let excludedTotal = 0;

    // Previous period for growth comparison
    let prevIncome = 0;
    let prevExpenses = 0;

    // Fixed time snapshots
    let todayIncome = 0;
    let todayExpenses = 0;
    let weekIncome = 0;
    let weekExpenses = 0;
    let monthIncome = 0;
    let monthExpenses = 0;
    let yearIncome = 0;
    let yearExpenses = 0;

    // Expense categories within selected period
    const expCatMap = new Map<string, { paise: number; color: string }>();

    // Daily income trends within selected period
    const dailyIncomeMap = new Map<string, number>();

    // 6-month monthly buckets
    const monthKeys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      monthKeys.push(shiftMonthsISO(today, -i).slice(0, 7));
    }
    const monthlyBuckets = new Map<string, { income: number; expenses: number }>(
      monthKeys.map((k) => [k, { income: 0, expenses: 0 }])
    );

    const recentTransactions: TransactionDTO[] = [];

    for (const row of allRows) {
      const p = toPaise(row.amount);
      const d = row.transactionDate;
      const inSelectedRange = d >= dateRange.startDate && d <= dateRange.endDate;
      const inPrevRange = d >= prevStart && d <= prevEnd;

      if (inSelectedRange) {
        if (recentTransactions.length < 8) {
          recentTransactions.push({
            id: row.id,
            transactionCode: row.transactionCode,
            businessId: row.businessId,
            categoryId: row.categoryId,
            categoryName: row.categoryName,
            categoryColor: row.categoryColor,
            type: row.type as TransactionType,
            amount: fromPaise(p),
            description: row.description,
            paymentMethod: row.paymentMethod as PaymentMethod,
            transactionDate: row.transactionDate,
            entryStatus: row.entryStatus as EntryStatus,
            isDemo: row.isDemo,
            createdAt: row.createdAt.toISOString(),
          });
        }

        if (row.entryStatus !== 'settled') {
          excludedCount += 1;
          excludedTotal += p;
          continue;
        }

        periodCount += 1;
        if (row.type === 'income') {
          periodIncome += p;
          dailyIncomeMap.set(d, (dailyIncomeMap.get(d) || 0) + p);
        } else {
          periodExpenses += p;
          const prevCat = expCatMap.get(row.categoryName) || { paise: 0, color: row.categoryColor };
          prevCat.paise += p;
          expCatMap.set(row.categoryName, prevCat);
        }
      }

      if (row.entryStatus !== 'settled') continue;

      if (inPrevRange) {
        if (row.type === 'income') prevIncome += p;
        else prevExpenses += p;
      }

      if (d === today) {
        if (row.type === 'income') todayIncome += p;
        else todayExpenses += p;
      }
      if (d >= weekStart && d <= today) {
        if (row.type === 'income') weekIncome += p;
        else weekExpenses += p;
      }
      if (d >= monthStart && d <= today) {
        if (row.type === 'income') monthIncome += p;
        else monthExpenses += p;
      }
      if (d >= yearStart && d <= today) {
        if (row.type === 'income') yearIncome += p;
        else yearExpenses += p;
      }

      const ym = d.slice(0, 7);
      const bucket = monthlyBuckets.get(ym);
      if (bucket) {
        if (row.type === 'income') bucket.income += p;
        else bucket.expenses += p;
      }
    }

    const netProfitPaise = periodIncome - periodExpenses;
    const expensePercentage =
      periodIncome > 0
        ? Math.round((periodExpenses / periodIncome) * 1000) / 10
        : periodExpenses > 0
          ? 100
          : 0;

    // Build income trend timeline for selected range
    const sortedTrendDates = Array.from(dailyIncomeMap.keys()).sort();
    const incomeTrendLabels =
      sortedTrendDates.length > 0
        ? sortedTrendDates.map((d) => `${d.slice(8, 10)}-${d.slice(5, 7)}`)
        : [dateRange.startDate.slice(8, 10) + '-' + dateRange.startDate.slice(5, 7)];
    const incomeTrendValues =
      sortedTrendDates.length > 0
        ? sortedTrendDates.map((d) => fromPaise(dailyIncomeMap.get(d) || 0))
        : [0];

    // Expense categories sorted descending
    const expSorted = Array.from(expCatMap.entries()).sort((a, b) => b[1].paise - a[1].paise);

    return {
      dateRange,
      isDemoMode: params.isDemo,
      hasDemoData: demoExists,
      kpis: {
        totalIncome: fromPaise(periodIncome),
        totalExpenses: fromPaise(periodExpenses),
        netProfit: fromPaise(netProfitPaise),
        totalTransactions: periodCount,
        expensePercentage,
        incomeGrowthPct: calcGrowthPct(periodIncome, prevIncome),
        expenseGrowthPct: calcGrowthPct(periodExpenses, prevExpenses),
        excludedEntriesCount: excludedCount,
        excludedEntriesTotal: fromPaise(excludedTotal),
      },
      snapshots: {
        todayIncome: fromPaise(todayIncome),
        todayExpenses: fromPaise(todayExpenses),
        todayProfit: fromPaise(todayIncome - todayExpenses),
        weeklyProfit: fromPaise(weekIncome - weekExpenses),
        monthlyIncome: fromPaise(monthIncome),
        monthlyExpenses: fromPaise(monthExpenses),
        monthlyProfit: fromPaise(monthIncome - monthExpenses),
        yearlyProfit: fromPaise(yearIncome - yearExpenses),
      },
      charts: {
        incomeVsExpenses: {
          labels: monthKeys.map(formatMonthShort),
          income: monthKeys.map((k) => fromPaise(monthlyBuckets.get(k)!.income)),
          expenses: monthKeys.map((k) => fromPaise(monthlyBuckets.get(k)!.expenses)),
        },
        monthlyProfit: {
          labels: monthKeys.map(formatMonthShort),
          profit: monthKeys.map((k) =>
            fromPaise(monthlyBuckets.get(k)!.income - monthlyBuckets.get(k)!.expenses)
          ),
        },
        expenseCategories: {
          labels: expSorted.map(([name]) => name),
          values: expSorted.map(([, v]) => fromPaise(v.paise)),
          colors: expSorted.map(([, v]) => v.color),
        },
        incomeTrends: {
          labels: incomeTrendLabels,
          values: incomeTrendValues,
        },
      },
      recentTransactions,
    };
  } catch (error) {
    console.error('Database query failed in getDashboardSummary:', error);
    throw new Error('Unable to calculate dashboard metrics.', { cause: error });
  }
}

export async function getReportSummary(params: {
  businessId: number;
  reportType: string;
  customStart?: string;
  customEnd?: string;
  isDemo: boolean;
}): Promise<ReportSummaryDTO> {
  try {
    const resolved = resolveReportRange(params.reportType, params.customStart, params.customEnd);
    const { prevStart, prevEnd } = getPreviousPeriod(resolved.startDate, resolved.endDate);

    const rows = await db
      .select({
        id: transactions.id,
        transactionCode: transactions.transactionCode,
        businessId: transactions.businessId,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        categoryColor: categories.color,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        paymentMethod: transactions.paymentMethod,
        transactionDate: transactions.transactionDate,
        entryStatus: transactions.entryStatus,
        isDemo: transactions.isDemo,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .innerJoin(categories, eq(transactions.categoryId, categories.id))
      .where(
        and(
          eq(transactions.businessId, params.businessId),
          eq(transactions.isDemo, params.isDemo),
          gte(transactions.transactionDate, prevStart),
          lte(transactions.transactionDate, resolved.endDate)
        )
      )
      .orderBy(desc(transactions.transactionDate), desc(transactions.id));

    let totalIncome = 0;
    let totalExpenses = 0;
    let prevIncome = 0;
    let prevExpenses = 0;
    let excludedCount = 0;

    const incomeByCat = new Map<
      number,
      { categoryId: number; categoryName: string; color: string; paise: number; count: number }
    >();
    const expenseByCat = new Map<
      number,
      { categoryId: number; categoryName: string; color: string; paise: number; count: number }
    >();
    const paymentMap = new Map<string, { income: number; expense: number; count: number }>();
    const trendBuckets = new Map<string, { income: number; expense: number }>();

    const useMonthlyBuckets = resolved.reportType === 'yearly';
    const reportTransactions: TransactionDTO[] = [];

    for (const row of rows) {
      const p = toPaise(row.amount);
      const d = row.transactionDate;
      const inCurrent = d >= resolved.startDate && d <= resolved.endDate;
      const inPrev = d >= prevStart && d <= prevEnd;

      if (inCurrent) {
        reportTransactions.push({
          id: row.id,
          transactionCode: row.transactionCode,
          businessId: row.businessId,
          categoryId: row.categoryId,
          categoryName: row.categoryName,
          categoryColor: row.categoryColor,
          type: row.type as TransactionType,
          amount: fromPaise(p),
          description: row.description,
          paymentMethod: row.paymentMethod as PaymentMethod,
          transactionDate: row.transactionDate,
          entryStatus: row.entryStatus as EntryStatus,
          isDemo: row.isDemo,
          createdAt: row.createdAt.toISOString(),
        });

        if (row.entryStatus !== 'settled') {
          excludedCount += 1;
          continue;
        }

        const bucketKey = useMonthlyBuckets ? d.slice(0, 7) : d;
        const tb = trendBuckets.get(bucketKey) || { income: 0, expense: 0 };
        const pm = paymentMap.get(row.paymentMethod) || { income: 0, expense: 0, count: 0 };
        pm.count += 1;

        if (row.type === 'income') {
          totalIncome += p;
          tb.income += p;
          pm.income += p;
          const c = incomeByCat.get(row.categoryId) || {
            categoryId: row.categoryId,
            categoryName: row.categoryName,
            color: row.categoryColor,
            paise: 0,
            count: 0,
          };
          c.paise += p;
          c.count += 1;
          incomeByCat.set(row.categoryId, c);
        } else {
          totalExpenses += p;
          tb.expense += p;
          pm.expense += p;
          const c = expenseByCat.get(row.categoryId) || {
            categoryId: row.categoryId,
            categoryName: row.categoryName,
            color: row.categoryColor,
            paise: 0,
            count: 0,
          };
          c.paise += p;
          c.count += 1;
          expenseByCat.set(row.categoryId, c);
        }

        trendBuckets.set(bucketKey, tb);
        paymentMap.set(row.paymentMethod, pm);
      } else if (inPrev && row.entryStatus === 'settled') {
        if (row.type === 'income') prevIncome += p;
        else prevExpenses += p;
      }
    }

    const sortedKeys = Array.from(trendBuckets.keys()).sort();

    return {
      reportType: resolved.reportType,
      dateRange: { startDate: resolved.startDate, endDate: resolved.endDate },
      generatedAt: getNowISTLabel(),
      isDemoMode: params.isDemo,
      totals: {
        totalIncome: fromPaise(totalIncome),
        totalExpenses: fromPaise(totalExpenses),
        netProfit: fromPaise(totalIncome - totalExpenses),
        expensePercentage:
          totalIncome > 0
            ? Math.round((totalExpenses / totalIncome) * 1000) / 10
            : totalExpenses > 0
              ? 100
              : 0,
        transactionCount: reportTransactions.filter((t) => t.entryStatus === 'settled').length,
        incomeGrowthPct: calcGrowthPct(totalIncome, prevIncome),
        expenseGrowthPct: calcGrowthPct(totalExpenses, prevExpenses),
        excludedCount,
      },
      incomeBreakdown: Array.from(incomeByCat.values())
        .sort((a, b) => b.paise - a.paise)
        .map((c) => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          color: c.color,
          total: fromPaise(c.paise),
          count: c.count,
          percentage: totalIncome > 0 ? Math.round((c.paise / totalIncome) * 1000) / 10 : 0,
        })),
      expenseBreakdown: Array.from(expenseByCat.values())
        .sort((a, b) => b.paise - a.paise)
        .map((c) => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          color: c.color,
          total: fromPaise(c.paise),
          count: c.count,
          percentage: totalExpenses > 0 ? Math.round((c.paise / totalExpenses) * 1000) / 10 : 0,
        })),
      paymentMethodBreakdown: Array.from(paymentMap.entries()).map(([method, v]) => ({
        method,
        income: fromPaise(v.income),
        expense: fromPaise(v.expense),
        count: v.count,
      })),
      trends: {
        labels: sortedKeys.map((k) =>
          useMonthlyBuckets ? formatMonthShort(k) : `${k.slice(8, 10)}-${k.slice(5, 7)}`
        ),
        income: sortedKeys.map((k) => fromPaise(trendBuckets.get(k)!.income)),
        expenses: sortedKeys.map((k) => fromPaise(trendBuckets.get(k)!.expense)),
        profit: sortedKeys.map((k) =>
          fromPaise(trendBuckets.get(k)!.income - trendBuckets.get(k)!.expense)
        ),
      },
      transactions: reportTransactions,
    };
  } catch (error) {
    console.error('Database query failed in getReportSummary:', error);
    throw new Error('Unable to build financial report.', { cause: error });
  }
}

export async function seedDemoData(businessId: number, userId: number): Promise<number> {
  try {
    // Clear existing demo rows first so seeding is idempotent
    await db
      .delete(transactions)
      .where(and(eq(transactions.businessId, businessId), eq(transactions.isDemo, true)));

    await seedDefaultCategoriesForBusiness(businessId);
    const cats = await listCategories(businessId);

    const findCatId = (name: string, type: TransactionType): number => {
      const exact = cats.find((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase());
      if (exact) return exact.id;
      const fallback = cats.find((c) => c.type === type);
      if (!fallback) throw new Error('Missing categories for business.');
      return fallback.id;
    };

    const today = getTodayIST();
    const m0 = today;
    const m1 = shiftMonthsISO(today, -1);
    const m2 = shiftMonthsISO(today, -2);
    const m3 = shiftMonthsISO(today, -3);

    const clampDate = (baseIso: string, day: number): string => {
      const ym = baseIso.slice(0, 7);
      const maxDay = Number(endOfMonthISO(baseIso).slice(8, 10));
      const safeDay = String(Math.min(day, maxDay)).padStart(2, '0');
      const candidate = `${ym}-${safeDay}`;
      return candidate > today ? today : candidate;
    };

    const sampleEntries: Array<{
      type: TransactionType;
      categoryName: string;
      amount: string;
      description: string;
      paymentMethod: PaymentMethod;
      date: string;
      entryStatus?: EntryStatus;
    }> = [
      // Current month realistic shop entries
      { type: 'income', categoryName: 'Sales Revenue', amount: '18450.00', description: 'Daily counter sales — weekday batch', paymentMethod: 'UPI', date: m0 },
      { type: 'income', categoryName: 'Online Orders', amount: '12600.00', description: 'WhatsApp & Instagram storefront orders', paymentMethod: 'Bank Transfer', date: addDaysISO(m0, -1) },
      { type: 'income', categoryName: 'Sales Revenue', amount: '24800.00', description: 'Weekend walk-in customer billing', paymentMethod: 'Card', date: addDaysISO(m0, -2) },
      { type: 'income', categoryName: 'Wholesale', amount: '36500.00', description: 'Bulk order from local partner shop', paymentMethod: 'Bank Transfer', date: addDaysISO(m0, -4) },
      { type: 'income', categoryName: 'Sales Revenue', amount: '15250.00', description: 'Cash counter collections', paymentMethod: 'Cash', date: addDaysISO(m0, -5) },
      { type: 'income', categoryName: 'Service Fees', amount: '9400.00', description: 'Custom packaging & delivery charges', paymentMethod: 'UPI', date: clampDate(m0, 2) },
      { type: 'income', categoryName: 'Sales Revenue', amount: '11500.00', description: 'Pending corporate invoice (unpaid)', paymentMethod: 'Bank Transfer', date: addDaysISO(m0, -3), entryStatus: 'unpaid_invoice' },
      { type: 'expense', categoryName: 'Rent', amount: '22000.00', description: 'Monthly commercial shop rent', paymentMethod: 'Bank Transfer', date: clampDate(m0, 1) },
      { type: 'expense', categoryName: 'Inventory', amount: '34800.00', description: 'Wholesale stock replenishment', paymentMethod: 'Bank Transfer', date: addDaysISO(m0, -3) },
      { type: 'expense', categoryName: 'Employee Salary', amount: '26000.00', description: 'Staff monthly salary payouts (2 staff)', paymentMethod: 'Bank Transfer', date: clampDate(m0, 2) },
      { type: 'expense', categoryName: 'Electricity', amount: '4850.00', description: 'BESCOM / Commercial power bill', paymentMethod: 'UPI', date: addDaysISO(m0, -2) },
      { type: 'expense', categoryName: 'Marketing', amount: '6200.00', description: 'Meta local reach campaign & flyers', paymentMethod: 'Card', date: addDaysISO(m0, -1) },
      { type: 'expense', categoryName: 'Internet', amount: '1499.00', description: 'Broadband & POS connectivity', paymentMethod: 'UPI', date: clampDate(m0, 3) },
      { type: 'expense', categoryName: 'Transportation', amount: '2450.00', description: 'Supplier goods delivery tempo', paymentMethod: 'Cash', date: m0 },

      // Previous month (M-1)
      { type: 'income', categoryName: 'Sales Revenue', amount: '68400.00', description: 'Monthly counter retail sales', paymentMethod: 'UPI', date: clampDate(m1, 18) },
      { type: 'income', categoryName: 'Online Orders', amount: '41200.00', description: 'Online catalog orders', paymentMethod: 'Bank Transfer', date: clampDate(m1, 24) },
      { type: 'expense', categoryName: 'Rent', amount: '22000.00', description: 'Monthly commercial shop rent', paymentMethod: 'Bank Transfer', date: clampDate(m1, 2) },
      { type: 'expense', categoryName: 'Inventory', amount: '31500.00', description: 'Monthly supplier restocking', paymentMethod: 'Bank Transfer', date: clampDate(m1, 10) },
      { type: 'expense', categoryName: 'Employee Salary', amount: '26000.00', description: 'Staff monthly salaries', paymentMethod: 'Bank Transfer', date: clampDate(m1, 5) },
      { type: 'expense', categoryName: 'Electricity', amount: '4620.00', description: 'Commercial electricity bill', paymentMethod: 'UPI', date: clampDate(m1, 14) },
      { type: 'expense', categoryName: 'Marketing', amount: '5400.00', description: 'Festive local ads & banners', paymentMethod: 'Card', date: clampDate(m1, 20) },

      // Two months ago (M-2)
      { type: 'income', categoryName: 'Sales Revenue', amount: '62900.00', description: 'Retail store billing', paymentMethod: 'UPI', date: clampDate(m2, 16) },
      { type: 'income', categoryName: 'Wholesale', amount: '35800.00', description: 'Regional wholesale supply', paymentMethod: 'Bank Transfer', date: clampDate(m2, 25) },
      { type: 'expense', categoryName: 'Rent', amount: '22000.00', description: 'Monthly shop rent', paymentMethod: 'Bank Transfer', date: clampDate(m2, 2) },
      { type: 'expense', categoryName: 'Inventory', amount: '29400.00', description: 'Stock purchase invoice', paymentMethod: 'Bank Transfer', date: clampDate(m2, 12) },
      { type: 'expense', categoryName: 'Employee Salary', amount: '24500.00', description: 'Staff payroll', paymentMethod: 'Bank Transfer', date: clampDate(m2, 5) },
      { type: 'expense', categoryName: 'Electricity', amount: '4300.00', description: 'Shop electricity charges', paymentMethod: 'UPI', date: clampDate(m2, 15) },

      // Three months ago (M-3)
      { type: 'income', categoryName: 'Sales Revenue', amount: '58200.00', description: 'Counter & UPI sales', paymentMethod: 'UPI', date: clampDate(m3, 19) },
      { type: 'income', categoryName: 'Online Orders', amount: '29600.00', description: 'Direct customer orders', paymentMethod: 'Card', date: clampDate(m3, 27) },
      { type: 'expense', categoryName: 'Rent', amount: '22000.00', description: 'Monthly shop rent', paymentMethod: 'Bank Transfer', date: clampDate(m3, 2) },
      { type: 'expense', categoryName: 'Inventory', amount: '27800.00', description: 'Initial inventory restock', paymentMethod: 'Bank Transfer', date: clampDate(m3, 11) },
      { type: 'expense', categoryName: 'Employee Salary', amount: '24500.00', description: 'Staff payroll', paymentMethod: 'Bank Transfer', date: clampDate(m3, 5) },
      { type: 'expense', categoryName: 'Marketing', amount: '4800.00', description: 'Local launch promotions', paymentMethod: 'UPI', date: clampDate(m3, 18) },
    ];

    const values = sampleEntries.map((item, idx) => ({
      transactionCode: `DEMO-${item.type === 'income' ? 'INC' : 'EXP'}-${String(idx + 1).padStart(3, '0')}`,
      businessId,
      userId,
      categoryId: findCatId(item.categoryName, item.type),
      type: item.type,
      amount: item.amount,
      description: item.description,
      paymentMethod: item.paymentMethod,
      transactionDate: item.date,
      entryStatus: item.entryStatus || 'settled',
      isDemo: true,
    }));

    await db.insert(transactions).values(values);
    return values.length;
  } catch (error) {
    console.error('Database query failed in seedDemoData:', error);
    throw new Error('Unable to load demo data.', { cause: error });
  }
}

export async function clearDemoData(businessId: number): Promise<number> {
  try {
    const deleted = await db
      .delete(transactions)
      .where(and(eq(transactions.businessId, businessId), eq(transactions.isDemo, true)))
      .returning({ id: transactions.id });
    return deleted.length;
  } catch (error) {
    console.error('Database query failed in clearDemoData:', error);
    throw new Error('Unable to remove demo data.', { cause: error });
  }
}

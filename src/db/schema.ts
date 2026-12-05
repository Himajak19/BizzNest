import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// Users table (supports both Firebase Google Auth UIDs and local email/password accounts)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('email'),
  phone: text('phone'),
  tokenVersion: integer('token_version').notNull().default(1),
  resetTokenHash: text('reset_token_hash'),
  resetTokenExpiresAt: timestamp('reset_token_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Businesses table (1:1 per user initially, architected for multi-branch expansion)
export const businesses = pgTable(
  'businesses',
  {
    id: serial('id').primaryKey(),
    ownerUserId: integer('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    name: text('name').notNull(),
    businessType: text('business_type').notNull().default('Retail Shop'),
    ownerName: text('owner_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    address: text('address'),
    currency: text('currency').notNull().default('INR'),
    dateFormat: text('date_format').notNull().default('DD-MM-YYYY'),
    timezone: text('timezone').notNull().default('Asia/Kolkata'),
    logoUrl: text('logo_url'),
    notifyDailySummary: boolean('notify_daily_summary').notNull().default(true),
    notifyLimitAlerts: boolean('notify_limit_alerts').notNull().default(true),
    notifyMonthlyReport: boolean('notify_monthly_report').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_businesses_owner').on(table.ownerUserId)]
);

// Categories table (scoped to each business; supports both income and expense categories)
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    businessId: integer('business_id')
      .references(() => businesses.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    type: text('type').notNull(), // 'income' | 'expense'
    isDefault: boolean('is_default').notNull().default(false),
    color: text('color').notNull().default('#0B1F3A'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_categories_business_type').on(table.businessId, table.type)]
);

// Transactions table (DECIMAL numeric(14,2) for exact currency arithmetic)
export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    transactionCode: text('transaction_code').notNull(),
    businessId: integer('business_id')
      .references(() => businesses.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    categoryId: integer('category_id')
      .references(() => categories.id, { onDelete: 'restrict' })
      .notNull(),
    type: text('type').notNull(), // 'income' | 'expense'
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    description: text('description').notNull(),
    paymentMethod: text('payment_method').notNull().default('UPI'), // Cash, UPI, Bank Transfer, Card, Other
    transactionDate: date('transaction_date').notNull(), // YYYY-MM-DD
    entryStatus: text('entry_status').notNull().default('settled'), // settled | unpaid_invoice | loan | transfer
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_transactions_business_date').on(table.businessId, table.transactionDate),
    index('idx_transactions_business_type_demo').on(table.businessId, table.type, table.isDemo),
    index('idx_transactions_category').on(table.categoryId),
  ]
);

// Subscription Plans catalog
export const subscriptionPlans = pgTable('subscription_plans', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // 'FREE' | 'BASIC' | 'PRO'
  name: text('name').notNull(),
  tagline: text('tagline').notNull(),
  priceInr: numeric('price_inr', { precision: 10, scale: 2 }).notNull(),
  monthlyTxLimit: integer('monthly_tx_limit'), // null means unlimited
  allowAdvancedFilters: boolean('allow_advanced_filters').notNull().default(false),
  allowPdfExport: boolean('allow_pdf_export').notNull().default(false),
  allowCsvExport: boolean('allow_csv_export').notNull().default(false),
  allowCustomCategories: boolean('allow_custom_categories').notNull().default(false),
  allowAdvancedAnalytics: boolean('allow_advanced_analytics').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// User Subscriptions (architected for future Razorpay billing integration)
export const userSubscriptions = pgTable(
  'user_subscriptions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    businessId: integer('business_id')
      .references(() => businesses.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    planCode: text('plan_code')
      .references(() => subscriptionPlans.code)
      .notNull()
      .default('FREE'),
    status: text('status').notNull().default('active'), // active | preview_trial | pending_payment | cancelled
    billingProvider: text('billing_provider').notNull().default('razorpay_ready'),
    externalSubscriptionId: text('external_subscription_id'),
    currentPeriodStart: timestamp('current_period_start').defaultNow().notNull(),
    currentPeriodEnd: timestamp('current_period_end'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_user_subscriptions_user').on(table.userId)]
);

// Drizzle Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  business: one(businesses, {
    fields: [users.id],
    references: [businesses.ownerUserId],
  }),
  transactions: many(transactions),
  subscriptions: many(userSubscriptions),
}));

export const businessesRelations = relations(businesses, ({ one, many }) => ({
  owner: one(users, {
    fields: [businesses.ownerUserId],
    references: [users.id],
  }),
  categories: many(categories),
  transactions: many(transactions),
  subscription: one(userSubscriptions, {
    fields: [businesses.id],
    references: [userSubscriptions.businessId],
  }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  business: one(businesses, {
    fields: [categories.businessId],
    references: [businesses.id],
  }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  business: one(businesses, {
    fields: [transactions.businessId],
    references: [businesses.id],
  }),
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
  category: one(categories, {
    fields: [transactions.categoryId],
    references: [categories.id],
  }),
}));

export const subscriptionPlansRelations = relations(subscriptionPlans, ({ many }) => ({
  userSubscriptions: many(userSubscriptions),
}));

export const userSubscriptionsRelations = relations(userSubscriptions, ({ one }) => ({
  user: one(users, {
    fields: [userSubscriptions.userId],
    references: [users.id],
  }),
  business: one(businesses, {
    fields: [userSubscriptions.businessId],
    references: [businesses.id],
  }),
  plan: one(subscriptionPlans, {
    fields: [userSubscriptions.planCode],
    references: [subscriptionPlans.code],
  }),
}));

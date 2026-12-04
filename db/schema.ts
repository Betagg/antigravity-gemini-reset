import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const resetEvents = sqliteTable("reset_events", {
  id: text("id").primaryKey(), announcedAt: text("announced_at").notNull(),
  sourceUrl: text("source_url").notNull(), text: text("text").notNull(),
  modelsJson: text("models_json").notNull(), product: text("product").notNull(),
  author: text("author").notNull(), recordedAt: text("recorded_at").notNull(),
});
export const candidates = sqliteTable("candidates", {
  id: text("id").primaryKey(), sourceUrl: text("source_url").notNull(),
  text: text("text").notNull(), announcedAt: text("announced_at").notNull(),
  decision: text("decision").notNull(), reason: text("reason").notNull(),
  firstSeenAt: text("first_seen_at").notNull(),
});
export const monitor = sqliteTable("monitor", {
  id: integer("id").primaryKey(), state: text("state").notNull(),
  lastCheckAt: text("last_check_at").notNull(), lastSuccessAt: text("last_success_at"),
  intervalSeconds: integer("interval_seconds").notNull(), errorCode: text("error_code"),
});

export const telegramDeliveries = sqliteTable("telegram_deliveries", {
  id: text("id").primaryKey(), eventId: text("event_id").notNull(),
  chatId: text("chat_id").notNull(), message: text("message").notNull(),
  sentAt: text("sent_at"), messageId: text("message_id"),
  attempts: integer("attempts").notNull().default(0),
  leaseUntil: integer("lease_until").notNull().default(0),
  nextAttemptAt: integer("next_attempt_at").notNull().default(0),
});

export const prayers = sqliteTable("prayers", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull(),
  country: text("country"),
  ipHash: text("ip_hash"),
  day: text("day"),
  dailySlot: integer("daily_slot"),
  createdAt: text("created_at").notNull(),
}, (table) => [index("prayers_event_idx").on(table.eventId), uniqueIndex("prayers_daily_slot_idx").on(table.day, table.ipHash, table.dailySlot)]);

export const prayerPosts = sqliteTable("prayer_posts", {
  id: text("id").primaryKey(),
  handle: text("handle").notNull(),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url").notNull(),
  text: text("text").notNull(),
  postedAt: text("posted_at").notNull(),
  verifiedAt: text("verified_at").notNull(),
}, (table) => [index("prayer_posts_date_idx").on(table.postedAt, table.id)]);

export const prayerPostLikes = sqliteTable("prayer_post_likes", {
  postId: text("post_id").notNull().references(() => prayerPosts.id, { onDelete: "cascade" }),
  ipHash: text("ip_hash").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [primaryKey({ columns: [table.postId, table.ipHash] })]);

// Explicit consent publishes a site prayer, never an unverified X post.
export const sitePrayers = sqliteTable("site_prayers", {
  id: text("id").primaryKey(), text: text("text").notNull(), language: text("language").notNull(),
  postedAt: text("posted_at").notNull(), consentVersion: text("consent_version").notNull(),
  ipHash: text("ip_hash").notNull(), day: text("day").notNull(), dailySlot: integer("daily_slot").notNull(),
}, table => [index("site_prayers_date_idx").on(table.postedAt, table.id),
  uniqueIndex("site_prayers_daily_idx").on(table.day, table.ipHash, table.dailySlot)]);

export const sitePrayerLikes = sqliteTable("site_prayer_likes", {
  postId: text("post_id").notNull().references(() => sitePrayers.id, { onDelete: "cascade" }),
  ipHash: text("ip_hash").notNull(),
  createdAt: text("created_at").notNull(),
}, table => [primaryKey({ columns: [table.postId, table.ipHash] })]);

// Visitor-submitted links stay private until the original public post is verified.
export const prayerSubmissions = sqliteTable("prayer_submissions", {
  id: text("id").primaryKey(),
  handle: text("handle").notNull(),
  sourceUrl: text("source_url").notNull(),
  submittedAt: text("submitted_at").notNull(),
  consentVersion: text("consent_version").notNull(),
  status: text("status").notNull().default("pending"),
  ipHash: text("ip_hash").notNull(),
  day: text("day").notNull(),
  dailySlot: integer("daily_slot").notNull(),
}, (table) => [
  index("prayer_submissions_review_idx").on(table.status, table.submittedAt),
  uniqueIndex("prayer_submissions_daily_idx").on(table.day, table.ipHash, table.dailySlot),
]);

// One daily community prediction per network; never store the raw IP address.
export const resetVotes = sqliteTable("reset_votes", {
  day: text("day").notNull(),
  ipHash: text("ip_hash").notNull(),
  choice: integer("choice").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [primaryKey({ columns: [table.day, table.ipHash] })]);

export const emailSubscriptions = sqliteTable("email_subscriptions", {
  locale: text("locale").notNull().default("en"),
  confirmedAt: integer("confirmed_at"),
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  status: text("status").notNull(),
  confirmTokenHash: text("confirm_token_hash"),
  confirmExpiresAt: integer("confirm_expires_at"),
  unsubscribeTokenHash: text("unsubscribe_token_hash"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
export const emailSettings = sqliteTable("email_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const emailDeliveries = sqliteTable(
  "email_deliveries",
  {
    id: text("id").primaryKey(),
    subscriberId: text("subscriber_id").notNull(),
    resetId: text("reset_id").notNull(),
    occurredAt: integer("occurred_at").notNull(),
    fromAddress: text("from_address").notNull(),
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: integer("next_attempt_at").notNull(),
    firstAttemptAt: integer("first_attempt_at"),
    lastError: text("last_error"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("email_delivery_due").on(t.status, t.nextAttemptAt)],
);
export const emailRateLimits = sqliteTable("email_rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const sponsorOrders = sqliteTable("sponsor_orders", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  destinationUrl: text("destination_url").notNull(),
  logo: text("logo").notNull(),
  email: text("email").notNull(),
  plan: text("plan").notNull(),
  language: text("language").notNull(),
  status: text("status").notNull().default("pending_payment"),
  createdAt: text("created_at").notNull(),
  startsAt: text("starts_at"),
  endsAt: text("ends_at"),
  reviewedAt: text("reviewed_at"),
  reviewNote: text("review_note").notNull().default(""),
});

export const sponsorCheckouts = sqliteTable("sponsor_checkouts", {
  id: text("id").primaryKey(), sessionHash: text("session_hash").unique(), sessionId: text("session_id"),
  plan: text("plan").notNull(), language: text("language").notNull(), email: text("email"),
  liveMode: integer("live_mode").notNull().default(0), slot: integer("slot"),
  status: text("status").notNull().default("pending"), expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(), paidAt: text("paid_at"), endsAt: text("ends_at"), paymentIntent: text("payment_intent"),
}, t => [index('sponsor_checkout_inventory').on(t.liveMode, t.slot, t.status, t.endsAt, t.expiresAt), index('sponsor_checkout_intent').on(t.paymentIntent)]);
export const sponsorRefunds = sqliteTable('sponsor_refunds', {
  paymentIntent: text('payment_intent').primaryKey(), createdAt: text('created_at').notNull(),
});

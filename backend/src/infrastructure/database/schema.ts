import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { Period, Sport } from "../../modules/agenda/agenda.model.js";

const binary = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });
export const siteAssets = pgTable("site_assets", {
  id: uuid("id").primaryKey(),
  mime: text("mime").notNull(),
  content: binary("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const siteVideoAssets = pgTable("site_video_assets", {
  id: uuid("id").primaryKey(),
  mime: text("mime").notNull(),
  content: binary("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const siteEntries = pgTable("site_entries", {
  id: uuid("id").primaryKey(),
  segment: text("segment").$type<"sports" | "studio">().notNull(),
  title: text("title").notNull(),
  eventDate: date("event_date", { mode: "string" }).notNull(),
  city: text("city").notNull().default(""),
  category: text("category").notNull().default(""),
  externalUrl: text("external_url").notNull(),
  coverAssetId: uuid("cover_asset_id").references(() => siteAssets.id),
  coverRemoteUrl: text("cover_remote_url").notNull().default(""),
  published: boolean("published").notNull().default(false),
  availability: text("availability")
    .$type<"available" | "pending" | "unknown">()
    .notNull()
    .default("unknown"),
  availableAt: timestamp("available_at", { withTimezone: true }),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const siteCalendarEvents = pgTable("site_calendar_events", {
  id: uuid("id").primaryKey(),
  title: text("title").notNull(),
  eventDate: date("event_date", { mode: "string" }).notNull(),
  gatheringTime: text("gathering_time").notNull().default(""),
  startTime: text("start_time").notNull(),
  location: text("location").notNull(),
  city: text("city").notNull().default(""),
  modality: text("modality").notNull(),
  distances: text("distances").notNull(),
  whatsapp: text("whatsapp").notNull(),
  kitPriceCents: integer("kit_price_cents"),
  organizer: text("organizer").notNull().default(""),
  registrationStatus: text("registration_status")
    .$type<"open" | "soon" | "closed">()
    .notNull()
    .default("open"),
  coverAssetId: uuid("cover_asset_id").references(() => siteAssets.id),
  coverRemoteUrl: text("cover_remote_url").notNull().default(""),
  published: boolean("published").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  artworkEnabled: boolean("artwork_enabled").notNull().default(false),
  storyAssetId: uuid("story_asset_id").references(() => siteAssets.id),
  feedAssetId: uuid("feed_asset_id").references(() => siteAssets.id),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const siteConfiguration = pgTable("site_configuration", {
  id: text("id").primaryKey(),
  content: jsonb("content").$type<Record<string, string>>().notNull(),
  version: integer("version").notNull().default(1),
});

export const calendarOptions = pgTable("calendar_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").$type<"category" | "modality" | "status" | "work_type">().notNull(),
  name: text("name").notNull(),
  code: text("code").unique(),
  parentId: uuid("parent_id").references((): AnyPgColumn => calendarOptions.id),
  color: text("color").$type<"gray" | "blue" | "orange" | "green" | "purple" | "red">(),
  cardSport: text("card_sport").$type<Sport>(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    version: integer("version").notNull().default(1),
  },
  (table) => [index("clients_name").on(sql`lower(${table.name})`)],
);

export const calendarEvents = pgTable(
  "calendar_events",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    clientName: text("client_name").notNull().default(""),
    clientId: uuid("client_id").references(() => clients.id),
    date: date("date", { mode: "string" }).notNull(),
    time: text("time").notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    endTime: text("end_time"),
    allDay: boolean("all_day").notNull().default(false),
    seriesId: uuid("series_id"),
    location: text("location").notNull().default(""),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => calendarOptions.id),
    modalityId: uuid("modality_id").references(() => calendarOptions.id),
    statusId: uuid("status_id")
      .notNull()
      .references(() => calendarOptions.id),
    workTypeId: uuid("work_type_id")
      .notNull()
      .references(() => calendarOptions.id),
    distancesKm: numeric("distances_km", { mode: "number" })
      .array()
      .notNull()
      .default(sql`'{}'::numeric[]`),
    version: integer("version").notNull().default(1),
  },
  (table) => [index("calendar_events_date_time").on(table.date, table.time)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    time: text("time").notNull(),
    meetingTime: text("meeting_time"),
    distancesKm: numeric("distances_km", { mode: "number" })
      .array()
      .notNull()
      .default(sql`'{}'::numeric[]`),
    published: boolean("published").notNull().default(false),
    closed: boolean("closed").notNull().default(false),
    hasBeenPublished: boolean("has_been_published").notNull().default(false),
    audience: text("audience").$type<"team" | "selected">().notNull().default("team"),
    audienceVersion: integer("audience_version").notNull().default(1),
    period: text("period").$type<Period>().notNull(),
    sport: text("sport").$type<Sport>().notNull(),
    location: text("location"),
    dateRevision: integer("date_revision").notNull().default(1),
    calendarEventId: uuid("calendar_event_id")
      .unique()
      .references(() => calendarEvents.id),
  },
  (table) => [index("events_date_time").on(table.date, table.time)],
);

export const responses = pgTable(
  "responses",
  {
    id: uuid("id").notNull().unique().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id").notNull(),
    name: text("name").notNull(),
    available: boolean("available").notNull(),
    assignedByAdmin: boolean("assigned_by_admin").notNull().default(false),
    selection: text("selection").$type<"confirmed" | "declined">(),
    dateRevision: integer("date_revision").notNull().default(1),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.participantId] }),
    index("responses_confirmed_by_event_date")
      .on(table.eventId, table.dateRevision)
      .where(sql`${table.available}`),
  ],
);

export const manualPhotographerAssignments = pgTable("manual_photographer_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  dateRevision: integer("date_revision").notNull(),
  name: text("name").notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const dashboardUsers = pgTable("dashboard_users", {
  id: uuid("id").primaryKey(),
  usernameKey: text("username_key").notNull().unique(),
  permissions: text("permissions")
    .array()
    .notNull()
    .default(sql`ARRAY['agenda','clients']::text[]`),
  passwordSalt: text("password_salt").notNull(),
  passwordHash: text("password_hash").notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  passwordVersion: integer("password_version").notNull().default(1),
});

export const dashboardProfiles = pgTable("dashboard_profiles", {
  subject: text("subject").primaryKey(),
  displayName: text("display_name").notNull(),
  avatar: text("avatar"),
});

export const photographers = pgTable("photographers", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordSalt: text("password_salt").notNull(),
  passwordHash: text("password_hash").notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  onlySelectedEvents: boolean("only_selected_events").notNull().default(false),
});

export const eventRecipients = pgTable(
  "event_recipients",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    photographerId: uuid("photographer_id")
      .notNull()
      .references(() => photographers.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.photographerId] }),
    index("event_recipients_photographer").on(table.photographerId, table.eventId),
  ],
);

export const photographerSessions = pgTable(
  "photographer_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    photographerId: uuid("photographer_id")
      .notNull()
      .references(() => photographers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("photographer_sessions_account_expiry").on(table.photographerId, table.expiresAt),
  ],
);

export const dashboardSessions = pgTable("dashboard_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  role: text("role").$type<"master" | "operator">().notNull(),
  subject: text("subject").notNull(),
  credentialVersion: integer("credential_version").notNull().default(1),
  credentialStamp: text("credential_stamp").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});
export const registrationInvites = pgTable("registration_invites", {
  tokenHash: text("token_hash").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  email: text("email").notNull().default(""),
  onlySelectedEvents: boolean("only_selected_events").notNull().default(false),
});
export const adminFactors = pgTable("admin_factors", {
  subject: text("subject").primaryKey(),
  secretCiphertext: text("secret_ciphertext").notNull(),
  recoveryHashes: text("recovery_hashes").array().notNull(),
  lastCounter: integer("last_counter").notNull().default(0),
});
export const adminChallenges = pgTable("admin_challenges", {
  tokenHash: text("token_hash").primaryKey(),
  subject: text("subject").notNull().unique(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

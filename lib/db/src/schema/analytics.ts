import { pgTable, text, uuid, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const usageStatsTable = pgTable("usage_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  messageCount: integer("message_count").notNull().default(0),
  toolCallCount: integer("tool_call_count").notNull().default(0),
  date: text("date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUsageStatSchema = createInsertSchema(usageStatsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUsageStat = z.infer<typeof insertUsageStatSchema>;
export type UsageStat = typeof usageStatsTable.$inferSelect;

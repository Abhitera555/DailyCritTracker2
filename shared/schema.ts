import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  date,
  integer,
  boolean,
  serial,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").default("user"), // user, department_head, project_lead, management
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Departments table
export const departments = pgTable("departments", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Projects table
export const projects = pgTable("projects", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: varchar("name", { length: 200 }).notNull(),
  departmentId: integer("department_id").references(() => departments.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Critical Items table
export const criticalItems = pgTable("critical_items", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  leadName: varchar("lead_name", { length: 150 }),
  description: text("description").notNull(),
  projectId: integer("project_id").references(() => projects.id),
  whatIsDone: text("what_is_done"),
  whatIsPending: text("what_is_pending"),
  startDate: date("start_date"),
  completionDate: date("completion_date"),
  resourceRequirement: text("resource_requirement"),
  criticalityLevel: varchar("criticality_level").notNull().default("medium"), // low, medium, high, critical
  meetingDate: date("meeting_date").notNull(),
  status: varchar("status").notNull().default("pending"), // pending, in_progress, completed, cancelled
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Email recipients table
export const emailRecipients = pgTable("email_recipients", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Email logs table
export const emailLogs = pgTable("email_logs", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  recipients: text("recipients").notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  body: text("body").notNull(),
  sentBy: varchar("sent_by").references(() => users.id),
  sentAt: timestamp("sent_at").defaultNow(),
});

// Relations
export const departmentsRelations = relations(departments, ({ many }) => ({
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  department: one(departments, {
    fields: [projects.departmentId],
    references: [departments.id],
  }),
  criticalItems: many(criticalItems),
}));

export const criticalItemsRelations = relations(criticalItems, ({ one }) => ({
  project: one(projects, {
    fields: [criticalItems.projectId],
    references: [projects.id],
  }),
  creator: one(users, {
    fields: [criticalItems.createdBy],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  criticalItems: many(criticalItems),
  emailLogs: many(emailLogs),
}));

export const emailLogsRelations = relations(emailLogs, ({ one }) => ({
  sender: one(users, {
    fields: [emailLogs.sentBy],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertDepartmentSchema = createInsertSchema(departments).omit({
  id: true,
  createdAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
});

export const insertCriticalItemSchema = createInsertSchema(criticalItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  criticalityLevel: z.enum(["low", "medium", "high", "critical"]),
  status: z.enum(["pending", "in_progress", "completed", "blocked"]),
  startDate: z.string().optional().nullable().transform(val => val === "" ? null : val),
  completionDate: z.string().optional().nullable().transform(val => val === "" ? null : val),
});

export const insertEmailLogSchema = createInsertSchema(emailLogs).omit({
  id: true,
  sentAt: true,
});

export const insertEmailRecipientSchema = createInsertSchema(emailRecipients).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Lead names storage - using a simple JSON storage approach
export const leadNamesStorage = pgTable("lead_names_storage", {
  id: integer("id").primaryKey().default(1),
  names: text("names").notNull().default("[]"), // JSON array of lead names
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type LeadNamesStorage = typeof leadNamesStorage.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type CriticalItem = typeof criticalItems.$inferSelect;
export type InsertCriticalItem = z.infer<typeof insertCriticalItemSchema>;
export type EmailLog = typeof emailLogs.$inferSelect;
export type InsertEmailLog = z.infer<typeof insertEmailLogSchema>;
export type EmailRecipient = typeof emailRecipients.$inferSelect;
export type InsertEmailRecipient = z.infer<typeof insertEmailRecipientSchema>;

// Extended types with relations
export type CriticalItemWithProject = CriticalItem & {
  project?: Project & {
    department?: Department;
  };
};

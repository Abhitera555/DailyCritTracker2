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
  email: varchar("email").unique().notNull(),
  password: varchar("password"), // For custom auth
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").default("user"), // user, department_head, project_lead, management
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Departments table
export const departments = pgTable("departments", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: varchar("name", { length: 100 }).notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Projects table
export const projects = pgTable("projects", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: varchar("name", { length: 200 }).notNull(),
  departmentId: integer("department_id").references(() => departments.id),
  isActive: boolean("is_active").default(true),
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
  updatedBy: varchar("updated_by").references(() => users.id),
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
  updater: one(users, {
    fields: [criticalItems.updatedBy],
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

// Insert schemas with comprehensive validation
export const insertDepartmentSchema = createInsertSchema(departments).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string()
    .min(2, "Department name must be at least 2 characters")
    .max(100, "Department name must not exceed 100 characters")
    .regex(/^[a-zA-Z\s&-]+$/, "Department name can only contain letters, spaces, & and -")
    .transform(val => val.trim()),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string()
    .min(2, "Project name must be at least 2 characters")
    .max(200, "Project name must not exceed 200 characters")
    .regex(/^[a-zA-Z0-9\s&.,-]+$/, "Project name contains invalid characters")
    .transform(val => val.trim()),
  departmentId: z.number()
    .positive("Please select a valid department"),
});

export const insertCriticalItemSchema = createInsertSchema(criticalItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  description: z.string()
    .min(1, "Description is required")
    .max(1000, "Description must not exceed 1000 characters")
    .transform(val => val.trim()),
  leadName: z.string()
    .optional()
    .nullable()
    .refine(val => !val || (val.length >= 2 && val.length <= 150), {
      message: "Lead name must be between 2-150 characters",
    })
    .transform(val => val?.trim() || null),
  criticalityLevel: z.enum(["low", "medium", "high", "critical"], {
    errorMap: () => ({ message: "Please select a valid criticality level" })
  }),
  status: z.enum(["pending", "in_progress", "completed", "blocked"], {
    errorMap: () => ({ message: "Please select a valid status" })
  }),
  startDate: z.string()
    .optional()
    .nullable()
    .refine(val => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Start date must be in YYYY-MM-DD format"
    })
    .refine(val => !val || new Date(val) >= new Date('1900-01-01'), {
      message: "Start date cannot be before 1900"
    })
    .transform(val => val === "" ? null : val),
  completionDate: z.string()
    .optional()
    .nullable()
    .refine(val => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Completion date must be in YYYY-MM-DD format"
    })
    .refine(val => !val || new Date(val) >= new Date('1900-01-01'), {
      message: "Completion date cannot be before 1900"
    })
    .refine(val => !val || new Date(val) <= new Date(Date.now() + 365 * 24 * 60 * 60 * 1000 * 10), {
      message: "Completion date cannot be more than 10 years in the future"
    })
    .transform(val => val === "" ? null : val),
  meetingDate: z.string()
    .refine(val => /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Meeting date must be in YYYY-MM-DD format"
    })
    .refine(val => new Date(val) >= new Date('2020-01-01'), {
      message: "Meeting date cannot be before 2020"
    })
    .refine(val => new Date(val) <= new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), {
      message: "Meeting date cannot be more than 1 year in the future"
    }),
  whatIsDone: z.string()
    .optional()
    .nullable()
    .refine(val => !val || val.length <= 2000, {
      message: "What is done must not exceed 2000 characters"
    })
    .transform(val => val?.trim() || null),
  whatIsPending: z.string()
    .optional()
    .nullable()
    .refine(val => !val || val.length <= 2000, {
      message: "What is pending must not exceed 2000 characters"
    })
    .transform(val => val?.trim() || null),
  resourceRequirement: z.string()
    .optional()
    .nullable()
    .refine(val => !val || val.length <= 1000, {
      message: "Resource requirement must not exceed 1000 characters"
    })
    .transform(val => val?.trim() || null),
}).refine(data => {
  if (data.startDate && data.completionDate) {
    return new Date(data.startDate) <= new Date(data.completionDate);
  }
  return true;
}, {
  message: "Completion date must be after start date",
  path: ["completionDate"]
}).refine(data => {
  if (data.status === 'completed' && !data.completionDate) {
    return false;
  }
  return true;
}, {
  message: "Completion date is required when status is completed",
  path: ["completionDate"]
});

export const insertEmailLogSchema = createInsertSchema(emailLogs).omit({
  id: true,
  sentAt: true,
}).extend({
  recipients: z.string()
    .min(1, "Recipients are required")
    .max(2000, "Recipients list too long"),
  subject: z.string()
    .min(1, "Subject is required")
    .max(255, "Subject must not exceed 255 characters")
    .transform(val => val.trim()),
  body: z.string()
    .min(1, "Email body is required")
    .max(50000, "Email body too long"),
});

export const insertEmailRecipientSchema = createInsertSchema(emailRecipients).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters")
    .regex(/^[a-zA-Z\s.'-]+$/, "Name contains invalid characters")
    .transform(val => val.trim()),
  email: z.string()
    .email("Please enter a valid email address")
    .max(255, "Email must not exceed 255 characters")
    .transform(val => val.toLowerCase().trim()),
});

// Lead name validation schema
export const leadNameSchema = z.string()
  .min(2, "Lead name must be at least 2 characters")
  .max(150, "Lead name must not exceed 150 characters")
  .regex(/^[a-zA-Z\s.'-]+$/, "Lead name can only contain letters, spaces, periods, apostrophes, and hyphens")
  .transform(val => val.trim());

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

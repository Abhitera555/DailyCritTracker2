import {
  users,
  departments,
  projects,
  criticalItems,
  emailLogs,
  type User,
  type UpsertUser,
  type Department,
  type InsertDepartment,
  type Project,
  type InsertProject,
  type CriticalItem,
  type InsertCriticalItem,
  type CriticalItemWithProject,
  type EmailLog,
  type InsertEmailLog,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte, ilike, or, lt, isNotNull, asc } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Department operations
  getDepartments(): Promise<Department[]>;
  createDepartment(department: InsertDepartment): Promise<Department>;
  
  // Project operations
  getProjects(): Promise<Project[]>;
  getProjectsByDepartment(departmentId: number): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  
  // Critical Items operations
  getCriticalItems(filters?: {
    date?: string;
    departmentId?: number;
    projectId?: number;
    criticalityLevel?: string;
    leadName?: string;
    status?: string;
    search?: string;
  }): Promise<CriticalItemWithProject[]>;
  getCriticalItemById(id: number): Promise<CriticalItemWithProject | undefined>;
  createCriticalItem(item: InsertCriticalItem): Promise<CriticalItem>;
  updateCriticalItem(id: number, item: Partial<InsertCriticalItem>): Promise<CriticalItem>;
  deleteCriticalItem(id: number): Promise<void>;
  carryForwardPendingItems(fromDate: string, toDate: string): Promise<void>;
  
  // Lead name operations
  getLeadNames(): Promise<string[]>;
  getUsedLeadNamesForDate(date: string): Promise<string[]>;
  
  // Update methods
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project>;
  updateDepartment(id: number, department: Partial<InsertDepartment>): Promise<Department>;
  
  // Email operations
  createEmailLog(emailLog: InsertEmailLog): Promise<EmailLog>;
  getEmailLogs(userId?: string): Promise<EmailLog[]>;
  
  // Statistics
  getCriticalItemsStats(date?: string): Promise<{
    todayItems: number;
    highPriority: number;
    completed: number;
    overdue: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Department operations
  async getDepartments(): Promise<Department[]> {
    return await db.select().from(departments).orderBy(departments.name);
  }

  async createDepartment(department: InsertDepartment): Promise<Department> {
    const [created] = await db.insert(departments).values(department).returning();
    return created;
  }

  // Project operations
  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(projects.name);
  }

  async getProjectsByDepartment(departmentId: number): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.departmentId, departmentId))
      .orderBy(projects.name);
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [created] = await db.insert(projects).values(project).returning();
    return created;
  }

  async updateProject(id: number, project: Partial<InsertProject>): Promise<Project> {
    const [updated] = await db
      .update(projects)
      .set({ ...project, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return updated;
  }

  async updateDepartment(id: number, department: Partial<InsertDepartment>): Promise<Department> {
    const [updated] = await db
      .update(departments)
      .set({ ...department, updatedAt: new Date() })
      .where(eq(departments.id, id))
      .returning();
    return updated;
  }

  // Critical Items operations
  async getCriticalItems(filters?: {
    date?: string;
    departmentId?: number;
    projectId?: number;
    criticalityLevel?: string;
    leadName?: string;
    status?: string;
    search?: string;
  }): Promise<CriticalItemWithProject[]> {
    let query = db
      .select({
        id: criticalItems.id,
        leadName: criticalItems.leadName,
        description: criticalItems.description,
        projectId: criticalItems.projectId,
        whatIsDone: criticalItems.whatIsDone,
        whatIsPending: criticalItems.whatIsPending,
        startDate: criticalItems.startDate,
        completionDate: criticalItems.completionDate,
        resourceRequirement: criticalItems.resourceRequirement,
        criticalityLevel: criticalItems.criticalityLevel,
        meetingDate: criticalItems.meetingDate,
        status: criticalItems.status,
        createdBy: criticalItems.createdBy,
        createdAt: criticalItems.createdAt,
        updatedAt: criticalItems.updatedAt,
        project: {
          id: projects.id,
          name: projects.name,
          departmentId: projects.departmentId,
          createdAt: projects.createdAt,
          department: {
            id: departments.id,
            name: departments.name,
            createdAt: departments.createdAt,
          },
        },
      })
      .from(criticalItems)
      .leftJoin(projects, eq(criticalItems.projectId, projects.id))
      .leftJoin(departments, eq(projects.departmentId, departments.id));

    const conditions = [];

    if (filters?.date) {
      // Include items for the specified date OR pending items from previous days
      conditions.push(
        or(
          eq(criticalItems.meetingDate, filters.date),
          and(
            lt(criticalItems.meetingDate, filters.date),
            or(
              eq(criticalItems.status, 'pending'),
              eq(criticalItems.status, 'in_progress')
            )
          )
        )
      );
    }

    if (filters?.departmentId) {
      conditions.push(eq(departments.id, filters.departmentId));
    }

    if (filters?.projectId) {
      conditions.push(eq(criticalItems.projectId, filters.projectId));
    }

    if (filters?.criticalityLevel) {
      conditions.push(eq(criticalItems.criticalityLevel, filters.criticalityLevel));
    }

    if (filters?.status) {
      conditions.push(eq(criticalItems.status, filters.status));
    }

    if (filters?.leadName) {
      conditions.push(ilike(criticalItems.leadName, `%${filters.leadName}%`));
    }

    if (filters?.search) {
      conditions.push(
        or(
          ilike(criticalItems.description, `%${filters.search}%`),
          ilike(criticalItems.leadName, `%${filters.search}%`),
          ilike(projects.name, `%${filters.search}%`)
        )
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query.orderBy(desc(criticalItems.updatedAt));
    
    return results.map(row => ({
      ...row,
      project: row.project.id ? row.project : undefined,
    }));
  }

  async getLeadNames(): Promise<string[]> {
    // Predefined master lead names
    const masterLeadNames = [
      "Abhishek", "Divya", "Raj", "Vishal", "Jags", 
      "Vinod", "Naresh P", "Sanjay", "Swamy"
    ];
    
    // Get additional lead names from critical items
    const results = await db
      .selectDistinct({ leadName: criticalItems.leadName })
      .from(criticalItems)
      .where(isNotNull(criticalItems.leadName))
      .orderBy(asc(criticalItems.leadName));
    
    const uniqueNamesFromItems = results.map(r => r.leadName).filter(Boolean) as string[];
    
    // Combine and deduplicate
    const allNames = [...new Set([...masterLeadNames, ...uniqueNamesFromItems])];
    return allNames.sort();
  }

  async getUsedLeadNamesForDate(date: string): Promise<string[]> {
    const results = await db
      .selectDistinct({ leadName: criticalItems.leadName })
      .from(criticalItems)
      .where(
        and(
          eq(criticalItems.meetingDate, date),
          isNotNull(criticalItems.leadName)
        )
      );
    
    return results.map(r => r.leadName).filter(Boolean) as string[];
  }

  async getCriticalItemById(id: number): Promise<CriticalItemWithProject | undefined> {
    const [result] = await db
      .select({
        id: criticalItems.id,
        leadName: criticalItems.leadName,
        description: criticalItems.description,
        projectId: criticalItems.projectId,
        whatIsDone: criticalItems.whatIsDone,
        whatIsPending: criticalItems.whatIsPending,
        startDate: criticalItems.startDate,
        completionDate: criticalItems.completionDate,
        resourceRequirement: criticalItems.resourceRequirement,
        criticalityLevel: criticalItems.criticalityLevel,
        meetingDate: criticalItems.meetingDate,
        status: criticalItems.status,
        createdBy: criticalItems.createdBy,
        createdAt: criticalItems.createdAt,
        updatedAt: criticalItems.updatedAt,
        project: {
          id: projects.id,
          name: projects.name,
          departmentId: projects.departmentId,
          createdAt: projects.createdAt,
          department: {
            id: departments.id,
            name: departments.name,
            createdAt: departments.createdAt,
          },
        },
      })
      .from(criticalItems)
      .leftJoin(projects, eq(criticalItems.projectId, projects.id))
      .leftJoin(departments, eq(projects.departmentId, departments.id))
      .where(eq(criticalItems.id, id));

    if (!result) return undefined;

    return {
      ...result,
      project: result.project.id ? result.project : undefined,
    };
  }

  async createCriticalItem(item: InsertCriticalItem): Promise<CriticalItem> {
    const [created] = await db.insert(criticalItems).values(item).returning();
    return created;
  }

  async updateCriticalItem(id: number, item: Partial<InsertCriticalItem>): Promise<CriticalItem> {
    const [updated] = await db
      .update(criticalItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(criticalItems.id, id))
      .returning();
    return updated;
  }

  async deleteCriticalItem(id: number): Promise<void> {
    await db.delete(criticalItems).where(eq(criticalItems.id, id));
  }

  async carryForwardPendingItems(fromDate: string, toDate: string): Promise<void> {
    const pendingItems = await db
      .select()
      .from(criticalItems)
      .where(
        and(
          eq(criticalItems.meetingDate, fromDate),
          or(
            eq(criticalItems.status, "pending"),
            eq(criticalItems.status, "in_progress")
          )
        )
      );

    for (const item of pendingItems) {
      await db.insert(criticalItems).values({
        leadName: item.leadName,
        description: item.description,
        projectId: item.projectId,
        whatIsDone: item.whatIsDone,
        whatIsPending: item.whatIsPending,
        startDate: item.startDate,
        completionDate: item.completionDate,
        resourceRequirement: item.resourceRequirement,
        criticalityLevel: item.criticalityLevel,
        meetingDate: toDate,
        status: item.status,
        createdBy: item.createdBy,
      });
    }
  }

  // Email operations
  async createEmailLog(emailLog: InsertEmailLog): Promise<EmailLog> {
    const [created] = await db.insert(emailLogs).values(emailLog).returning();
    return created;
  }

  async getEmailLogs(userId?: string): Promise<EmailLog[]> {
    let query = db.select().from(emailLogs);
    
    if (userId) {
      query = query.where(eq(emailLogs.sentBy, userId));
    }

    return await query.orderBy(desc(emailLogs.sentAt));
  }

  // Statistics
  async getCriticalItemsStats(date?: string): Promise<{
    todayItems: number;
    highPriority: number;
    completed: number;
    overdue: number;
  }> {
    const targetDate = date || new Date().toISOString().split('T')[0];
    
    const items = await db
      .select()
      .from(criticalItems)
      .where(eq(criticalItems.meetingDate, targetDate));

    const todayItems = items.length;
    const highPriority = items.filter(item => item.criticalityLevel === 'high').length;
    const completed = items.filter(item => item.status === 'completed').length;
    
    // Overdue items are those with completion date in the past but not completed
    const today = new Date().toISOString().split('T')[0];
    const overdue = items.filter(item => 
      item.completionDate && 
      item.completionDate < today && 
      item.status !== 'completed'
    ).length;

    return {
      todayItems,
      highPriority,
      completed,
      overdue,
    };
  }
}

export const storage = new DatabaseStorage();

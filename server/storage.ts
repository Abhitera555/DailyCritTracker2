import {
  users,
  departments,
  projects,
  criticalItems,
  emailLogs,
  emailRecipients,
  leadNamesStorage,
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
  type EmailRecipient,
  type InsertEmailRecipient,
  type LeadNamesStorage,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte, ilike, or, lt, isNotNull, asc, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserDetails(userId: string): Promise<{ firstName: string | null, lastName: string | null, email: string | null } | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUserWithPassword(userData: { email: string; password: string; firstName: string; lastName: string; isVerified: boolean }): Promise<User>;
  
  // Department operations
  getDepartments(): Promise<Department[]>;
  createDepartment(department: InsertDepartment): Promise<Department>;
  
  // Project operations
  getProjects(): Promise<Project[]>;
  getProjectsByDepartment(departmentId: number): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project>;
  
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
  getAllCriticalItems(): Promise<CriticalItemWithProject[]>;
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
  
  // Lead name management
  createLeadName(name: string): Promise<void>;
  deleteLeadName(name: string): Promise<void>;
  
  // Email operations
  getEmailRecipients(): Promise<EmailRecipient[]>;
  createEmailRecipient(recipient: InsertEmailRecipient): Promise<EmailRecipient>;
  updateEmailRecipient(id: number, recipient: Partial<InsertEmailRecipient>): Promise<EmailRecipient>;
  deleteEmailRecipient(id: number): Promise<void>;
  getActiveEmailRecipients(): Promise<EmailRecipient[]>;
  logEmail(emailLog: InsertEmailLog): Promise<EmailLog>;
  getEmailLogs(userId?: string): Promise<EmailLog[]>;
  
  // Meeting summary helpers
  getCriticalItemsByDate(date: string): Promise<CriticalItem[]>;
  getCriticalItemsByCreatedDate(date: string): Promise<CriticalItemWithProject[]>;
  getEmailRecipientsByIds(ids: number[]): Promise<EmailRecipient[]>;
  
  // User password and verification updates
  updateUserVerification(userId: string, isVerified: boolean): Promise<User>;
  updateUserPasswordAndVerification(userId: string, password: string, isVerified: boolean): Promise<User>;
  
  // Statistics
  getCriticalItemsStats(date?: string): Promise<{
    todayItems: number;
    highPriority: number;
    completed: number;
    overdue: number;
  }>;

  // Historical data
  getHistoricalData(filters: {
    startDate?: string;
    endDate?: string;
  }): Promise<{
    criticalItems: CriticalItemWithProject[];
    emailLogs: EmailLog[];
    userActivities: any[];
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserDetails(userId: string): Promise<{ firstName: string | null, lastName: string | null, email: string | null } | undefined> {
    const [user] = await db.select({
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    }).from(users).where(eq(users.id, userId));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUserWithPassword(userData: { email: string; password: string; firstName: string; lastName: string; isVerified: boolean }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: userData.email,
        password: userData.password,
        firstName: userData.firstName,
        lastName: userData.lastName,
        isVerified: userData.isVerified,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return user;
  }

  async updateUserVerification(userId: string, isVerified: boolean): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ isVerified, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserPasswordAndVerification(userId: string, password: string, isVerified: boolean): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ password, isVerified, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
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
      .set(project)
      .where(eq(projects.id, id))
      .returning();
    return updated;
  }

  async updateDepartment(id: number, department: Partial<InsertDepartment>): Promise<Department> {
    const [updated] = await db
      .update(departments)
      .set(department)
      .where(eq(departments.id, id))
      .returning();
    return updated;
  }

  async createLeadName(name: string): Promise<void> {
    const currentNames = await this.getLeadNames();
    if (!currentNames.includes(name)) {
      const updatedNames = [...currentNames, name].sort();
      await this.saveLeadNames(updatedNames);
    }
  }

  async deleteLeadName(name: string): Promise<void> {
    // Check if lead name is used in any critical items
    const usedInItems = await db
      .select({ count: sql<number>`count(*)` })
      .from(criticalItems)
      .where(eq(criticalItems.leadName, name));

    if (usedInItems[0].count > 0) {
      throw new Error("Cannot delete lead name that is used in critical items");
    }

    const currentNames = await this.getLeadNames();
    const updatedNames = currentNames.filter(n => n !== name);
    await this.saveLeadNames(updatedNames);
  }

  private async saveLeadNames(names: string[]): Promise<void> {
    await db
      .insert(leadNamesStorage)
      .values({ names: JSON.stringify(names), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: leadNamesStorage.id,
        set: { names: JSON.stringify(names), updatedAt: new Date() }
      });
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
        updatedBy: criticalItems.updatedBy,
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
    
    return results as CriticalItemWithProject[];
  }

  async getAllCriticalItems(): Promise<CriticalItemWithProject[]> {
    const results = await db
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
        updatedBy: criticalItems.updatedBy,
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
      .orderBy(desc(criticalItems.createdAt));

    return results.map(result => ({
      ...result,
      projectName: result.project?.name || 'Unknown Project',
      departmentName: result.project?.department?.name || 'Unknown Department',
      resourcesRequired: result.resourceRequirement,
      targetDate: result.startDate,
      remarks: result.whatIsPending
    })) as CriticalItemWithProject[];
  }

  async getLeadNames(): Promise<string[]> {
    try {
      const result = await db
        .select()
        .from(leadNamesStorage)
        .where(eq(leadNamesStorage.id, 1))
        .limit(1);

      if (result.length > 0) {
        return JSON.parse(result[0].names);
      }
    } catch (error) {
      console.log("Lead names storage not found, initializing...");
    }

    // Initialize with default lead names
    const defaultLeadNames = [
      "Abhishek", "Divya", "Raj", "Vishal", "Jags", 
      "Vinod", "Naresh P", "Sanjay", "Swamy"
    ].sort();

    await this.saveLeadNames(defaultLeadNames);
    return defaultLeadNames;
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

    return result as CriticalItemWithProject;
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

  // Email recipient operations
  async getEmailRecipients(): Promise<EmailRecipient[]> {
    return await db.select().from(emailRecipients).orderBy(emailRecipients.name);
  }

  async createEmailRecipient(recipient: InsertEmailRecipient): Promise<EmailRecipient> {
    const [created] = await db.insert(emailRecipients).values(recipient).returning();
    return created;
  }

  async updateEmailRecipient(id: number, recipient: Partial<InsertEmailRecipient>): Promise<EmailRecipient> {
    const [updated] = await db
      .update(emailRecipients)
      .set({ ...recipient, updatedAt: new Date() })
      .where(eq(emailRecipients.id, id))
      .returning();
    return updated;
  }

  async deleteEmailRecipient(id: number): Promise<void> {
    await db.delete(emailRecipients).where(eq(emailRecipients.id, id));
  }

  async getActiveEmailRecipients(): Promise<EmailRecipient[]> {
    return await db
      .select()
      .from(emailRecipients)
      .where(eq(emailRecipients.isActive, true))
      .orderBy(emailRecipients.name);
  }

  async logEmail(emailLog: InsertEmailLog): Promise<EmailLog> {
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

  // Meeting summary helpers
  async getCriticalItemsByDate(date: string): Promise<CriticalItem[]> {
    return await db
      .select()
      .from(criticalItems)
      .where(eq(criticalItems.meetingDate, date))
      .orderBy(criticalItems.leadName, criticalItems.id);
  }

  // Get items created on specific date (for meeting summary)
  async getCriticalItemsByCreatedDate(date: string): Promise<CriticalItemWithProject[]> {
    const results = await db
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
      .where(
        sql`DATE(${criticalItems.createdAt}) = ${date}`
      )
      .orderBy(criticalItems.leadName, criticalItems.id);

    return results.map(result => ({
      ...result,
      projectName: result.project?.name || '',
      departmentName: result.project?.department?.name || '',
      criticality: result.criticalityLevel,
    })) as any;
  }

  async getEmailRecipientsByIds(ids: number[]): Promise<EmailRecipient[]> {
    if (ids.length === 0) return [];
    return await db
      .select()
      .from(emailRecipients)
      .where(or(...ids.map(id => eq(emailRecipients.id, id))))
      .orderBy(emailRecipients.name);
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

  // Historical data implementation
  async getHistoricalData(filters: {
    startDate?: string;
    endDate?: string;
  }): Promise<{
    criticalItems: any[];
    emailLogs: any[];
    userActivities: any[];
  }> {
    try {
      // Use the existing getCriticalItems method for consistency
      const itemFilters: any = {};
      
      // Get all items and filter based on available date filters
      const allItems = await this.getAllCriticalItems();
      const filteredItems = allItems.filter((item: any) => {
        // If no date filters, return all items
        if (!filters.startDate && !filters.endDate) return true;
        
        // Use meetingDate or createdAt for filtering
        const itemDate = item.meetingDate || (item.createdAt ? new Date(item.createdAt).toISOString().split('T')[0] : null);
        if (!itemDate) return false;
        
        // Apply start date filter if provided
        if (filters.startDate && itemDate < filters.startDate) return false;
        
        // Apply end date filter if provided
        if (filters.endDate && itemDate > filters.endDate) return false;
        
        return true;
      });
      
      // Get email logs for the date range
      const allEmailLogs = await this.getEmailLogs();
      const filteredEmailLogs = allEmailLogs.filter((log: any) => {
        if (!filters.startDate && !filters.endDate) return true;
        
        if (!log.sentAt) return false;
        const logDate = new Date(log.sentAt).toISOString().split('T')[0];
        
        // Apply start date filter if provided
        if (filters.startDate && logDate < filters.startDate) return false;
        
        // Apply end date filter if provided
        if (filters.endDate && logDate > filters.endDate) return false;
        
        return true;
      });

      // Generate user activities based on critical items
      const userActivities = filteredItems.map((item: any, index: number) => ({
        id: `activity_${item.id}_${index}`,
        userName: `User ${item.createdBy || 'Unknown'}`,
        action: 'Critical Item Activity',
        details: `Item: ${(item.description || '').substring(0, 50)}${item.description && item.description.length > 50 ? '...' : ''}`,
        createdAt: item.createdAt || new Date(),
      }));

      return {
        criticalItems: filteredItems,
        emailLogs: filteredEmailLogs,
        userActivities,
      };
    } catch (error) {
      console.error('Error in getHistoricalData:', error);
      return {
        criticalItems: [],
        emailLogs: [],
        userActivities: [],
      };
    }
  }
}

export const storage = new DatabaseStorage();

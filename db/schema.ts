import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import type { TitleEvaluationData } from "@contracts/titleEvaluation";
import type { DeepResearchData } from "@contracts/deepResearch";
import type { PptGenerationData } from "@contracts/pptGeneration";
import type { VideoAnimationData } from "@contracts/videoAnimation";
import type { MeetingMinutesData } from "@contracts/meetingMinutes";
import { workbuddyArtifactCaseTypes, type WorkbuddyArtifactData } from "@contracts/workbuddyArtifacts";

export const users = mysqlTable("users", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  username: varchar("username", { length: 32 }).notNull().unique(),
  phone: varchar("phone", { length: 20 }).unique(),
  name: varchar("name", { length: 50 }).notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  status: mysqlEnum("status", ["active", "disabled"]).default("active").notNull(),
  lastLoginAt: timestamp("lastLoginAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const loginChallenges = mysqlTable("login_challenges", {
  id: varchar("id", { length: 64 }).primaryKey(),
  answerHash: varchar("answerHash", { length: 64 }).notNull(),
  salt: varchar("salt", { length: 32 }).notNull(),
  attempts: int("attempts").default(0).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  consumedAt: timestamp("consumedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const loginAttempts = mysqlTable(
  "login_attempts",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    username: varchar("username", { length: 32 }).notNull(),
    ipHash: varchar("ipHash", { length: 64 }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("login_attempt_username_created").on(table.username, table.createdAt),
    index("login_attempt_ip_created").on(table.ipHash, table.createdAt),
  ],
);

export const trainingClasses = mysqlTable("training_classes", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  category: varchar("category", { length: 50 }).default("内部培训").notNull(),
  description: text("description"),
  accessPasswordHash: varchar("accessPasswordHash", { length: 255 }).notNull(),
  trainingDates: json("trainingDates").$type<string[]>(),
  materialsEnabled: boolean("materialsEnabled").default(true).notNull(),
  driveEnabled: boolean("driveEnabled").default(true).notNull(),
  status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const classAnnouncements = mysqlTable(
  "class_announcements",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    classId: bigint("classId", { mode: "number", unsigned: true }).notNull().references(() => trainingClasses.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }).references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("class_announcements_class_created").on(table.classId, table.createdAt)],
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    actorId: bigint("actorId", { mode: "number", unsigned: true }).references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("targetType", { length: 32 }).notNull(),
    targetId: bigint("targetId", { mode: "number", unsigned: true }),
    detail: text("detail"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [index("audit_logs_created").on(table.createdAt), index("audit_logs_actor_created").on(table.actorId, table.createdAt)],
);

export const classAccess = mysqlTable(
  "class_access",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    classId: bigint("classId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => trainingClasses.id, { onDelete: "cascade" }),
    userId: bigint("userId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    lastSeenAt: timestamp("lastSeenAt"),
  },
  (table) => [uniqueIndex("class_access_unique").on(table.classId, table.userId)],
);

export const materials = mysqlTable("materials", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  classId: bigint("classId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => trainingClasses.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 120 }).notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull().unique(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileSize: bigint("fileSize", { mode: "number", unsigned: true }).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  uploadedBy: bigint("uploadedBy", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const driveFolders = mysqlTable(
  "drive_folders",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    classId: bigint("classId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => trainingClasses.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    accessMode: mysqlEnum("accessMode", ["all", "selected"]).default("all").notNull(),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("drive_folder_class_name_unique").on(table.classId, table.name)],
);

export const driveFolderAccess = mysqlTable(
  "drive_folder_access",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    folderId: bigint("folderId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => driveFolders.id, { onDelete: "cascade" }),
    userId: bigint("userId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("drive_folder_access_unique").on(table.folderId, table.userId)],
);

export const driveFiles = mysqlTable("drive_files", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  classId: bigint("classId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => trainingClasses.id, { onDelete: "cascade" }),
  folderId: bigint("folderId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => driveFolders.id, { onDelete: "cascade" }),
  uploadedBy: bigint("uploadedBy", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id),
  fileKey: varchar("fileKey", { length: 512 }).notNull().unique(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileSize: bigint("fileSize", { mode: "number", unsigned: true }).notNull(),
  mimeType: varchar("mimeType", { length: 150 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type TrainingClass = typeof trainingClasses.$inferSelect;
export type Material = typeof materials.$inferSelect;

export const materialProgress = mysqlTable(
  "material_progress",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    userId: bigint("userId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    materialId: bigint("materialId", { mode: "number", unsigned: true })
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    page: int("page").default(1).notNull(),
    totalPages: int("totalPages").default(0).notNull(),
    completedAt: timestamp("completedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("material_progress_user_material_unique").on(table.userId, table.materialId)],
);

export type MaterialProgress = typeof materialProgress.$inferSelect;
export type DriveFolder = typeof driveFolders.$inferSelect;
export const caseTemplates = mysqlTable("case_templates", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  caseType: mysqlEnum("caseType", ["title_evaluation", "deep_research", "ppt_generation", "video_animation", "meeting_minutes", ...workbuddyArtifactCaseTypes]).notNull().unique(),
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  workbuddyDownloadUrl: varchar("workbuddyDownloadUrl", { length: 2048 }).notNull().default("https://www.workbuddy.cn/events/invite?inviteCode=8q42va432qe2461"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const trainingCases = mysqlTable(
  "training_cases",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    classId: bigint("classId", { mode: "number", unsigned: true }).notNull().references(() => trainingClasses.id, { onDelete: "cascade" }),
    templateId: bigint("templateId", { mode: "number", unsigned: true }).references(() => caseTemplates.id, { onDelete: "set null" }),
    caseType: mysqlEnum("caseType", ["title_evaluation", "deep_research", "ppt_generation", "video_animation", "meeting_minutes", ...workbuddyArtifactCaseTypes]).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    description: text("description"),
    workbuddyDownloadUrl: varchar("workbuddyDownloadUrl", { length: 2048 }).notNull().default("https://www.workbuddy.cn/events/invite?inviteCode=8q42va432qe2461"),
    sortOrder: int("sortOrder").notNull().default(0),
    dueAt: timestamp("dueAt"),
    status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }).notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("training_case_class_title_unique").on(table.classId, table.title)],
);

export const caseSubmissions = mysqlTable(
  "case_submissions",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    caseId: bigint("caseId", { mode: "number", unsigned: true }).notNull().references(() => trainingCases.id, { onDelete: "cascade" }),
    userId: bigint("userId", { mode: "number", unsigned: true }).notNull().references(() => users.id, { onDelete: "cascade" }),
    status: mysqlEnum("status", ["draft", "submitted", "reviewed", "returned"]).default("draft").notNull(),
    data: json("data").$type<TitleEvaluationData | DeepResearchData | PptGenerationData | VideoAnimationData | MeetingMinutesData | WorkbuddyArtifactData>().notNull(),
    progress: int("progress").default(0).notNull(),
    submittedAt: timestamp("submittedAt"),
    reviewComment: text("reviewComment"),
    reviewedAt: timestamp("reviewedAt"),
    reviewedBy: bigint("reviewedBy", { mode: "number", unsigned: true }).references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("case_submission_case_user_unique").on(table.caseId, table.userId)],
);

export type TrainingCase = typeof trainingCases.$inferSelect;
export type CaseTemplate = typeof caseTemplates.$inferSelect;
export type CaseSubmission = typeof caseSubmissions.$inferSelect;
export type DriveFile = typeof driveFiles.$inferSelect;

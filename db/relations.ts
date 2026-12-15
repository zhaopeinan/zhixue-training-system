import { relations } from "drizzle-orm";
import { caseSubmissions, classAccess, driveFiles, driveFolderAccess, driveFolders, materials, sessions, trainingCases, trainingClasses, users } from "./schema";

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  classAccess: many(classAccess),
  materials: many(materials),
  driveFolders: many(driveFolders),
  driveFolderAccess: many(driveFolderAccess),
  driveFiles: many(driveFiles),
  trainingCases: many(trainingCases),
  caseSubmissions: many(caseSubmissions),
}));

export const trainingClassesRelations = relations(trainingClasses, ({ many }) => ({
  materials: many(materials),
  classAccess: many(classAccess),
  driveFolders: many(driveFolders),
  driveFiles: many(driveFiles),
  trainingCases: many(trainingCases),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const classAccessRelations = relations(classAccess, ({ one }) => ({
  trainingClass: one(trainingClasses, {
    fields: [classAccess.classId],
    references: [trainingClasses.id],
  }),
  user: one(users, { fields: [classAccess.userId], references: [users.id] }),
}));

export const materialsRelations = relations(materials, ({ one }) => ({
  trainingClass: one(trainingClasses, {
    fields: [materials.classId],
    references: [trainingClasses.id],
  }),
  uploader: one(users, { fields: [materials.uploadedBy], references: [users.id] }),
}));

export const driveFoldersRelations = relations(driveFolders, ({ one, many }) => ({
  trainingClass: one(trainingClasses, { fields: [driveFolders.classId], references: [trainingClasses.id] }),
  creator: one(users, { fields: [driveFolders.createdBy], references: [users.id] }),
  access: many(driveFolderAccess),
  files: many(driveFiles),
}));

export const driveFolderAccessRelations = relations(driveFolderAccess, ({ one }) => ({
  folder: one(driveFolders, { fields: [driveFolderAccess.folderId], references: [driveFolders.id] }),
  user: one(users, { fields: [driveFolderAccess.userId], references: [users.id] }),
}));

export const driveFilesRelations = relations(driveFiles, ({ one }) => ({
  trainingClass: one(trainingClasses, { fields: [driveFiles.classId], references: [trainingClasses.id] }),
  folder: one(driveFolders, { fields: [driveFiles.folderId], references: [driveFolders.id] }),
  uploader: one(users, { fields: [driveFiles.uploadedBy], references: [users.id] }),
}));

export const trainingCasesRelations = relations(trainingCases, ({ one, many }) => ({
  trainingClass: one(trainingClasses, { fields: [trainingCases.classId], references: [trainingClasses.id] }),
  creator: one(users, { fields: [trainingCases.createdBy], references: [users.id] }),
  submissions: many(caseSubmissions),
}));

export const caseSubmissionsRelations = relations(caseSubmissions, ({ one }) => ({
  trainingCase: one(trainingCases, { fields: [caseSubmissions.caseId], references: [trainingCases.id] }),
  user: one(users, { fields: [caseSubmissions.userId], references: [users.id] }),
}));

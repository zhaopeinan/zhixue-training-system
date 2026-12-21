import { TRPCError } from "@trpc/server";

export type ClassSectionKey = "materials" | "drive";

export function canAccessClassSection(role: "user" | "admin", enabled: boolean) {
  return role === "admin" || enabled;
}

export function classSectionClosedMessage(section: ClassSectionKey) {
  return section === "materials" ? "本班培训课件尚未开放" : "本班班级网盘尚未开放";
}

export function assertClassSectionOpen(role: "user" | "admin", enabled: boolean, section: ClassSectionKey) {
  if (canAccessClassSection(role, enabled)) return;
  throw new TRPCError({ code: "FORBIDDEN", message: classSectionClosedMessage(section) });
}

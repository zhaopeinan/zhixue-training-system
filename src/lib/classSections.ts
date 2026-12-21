export type ClassSection = "materials" | "drive" | "cases" | "stats" | "members";

export function visibleClassSections(input: {
  isAdmin: boolean;
  materialsEnabled: boolean;
  driveEnabled: boolean;
}): ClassSection[] {
  const sections: ClassSection[] = [];
  if (input.isAdmin || input.materialsEnabled) sections.push("materials");
  sections.push("cases");
  if (input.isAdmin || input.driveEnabled) sections.push("drive");
  if (input.isAdmin) {
    sections.push("stats");
    sections.push("members");
  }
  return sections;
}

export function resolveClassSection(requested: string | null | undefined, visible: ClassSection[]): ClassSection {
  if (requested && visible.includes(requested as ClassSection)) return requested as ClassSection;
  return visible[0] ?? "cases";
}

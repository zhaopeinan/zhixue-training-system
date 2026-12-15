export type ClassFilter = "all" | "inProgress" | "completed" | "locked" | "archived";

export type ClassFilterItem = {
  name: string;
  category: string;
  description: string | null;
  status: "active" | "archived";
  unlocked: boolean;
  caseCount: number;
  submittedCaseCount: number;
};

export function filterClasses<T extends ClassFilterItem>(
  items: T[],
  options: { role: "admin" | "user"; filter: ClassFilter; search: string },
): T[] {
  const keyword = options.search.trim().toLowerCase();
  return items.filter((item) => {
    if (keyword && !`${item.name} ${item.category} ${item.description ?? ""}`.toLowerCase().includes(keyword)) return false;

    if (options.role === "admin") {
      if (options.filter === "inProgress") return item.status === "active";
      if (options.filter === "archived") return item.status === "archived";
      return true;
    }

    // Archived classes are administrator-only; never surface one to a student
    // even if a caller passes an unfiltered list.
    if (item.status === "archived") return false;
    if (options.filter === "locked") return !item.unlocked;
    if (options.filter === "completed") return item.caseCount > 0 && item.submittedCaseCount >= item.caseCount;
    if (options.filter === "inProgress") return item.unlocked && (item.caseCount === 0 || item.submittedCaseCount < item.caseCount);
    return true;
  });
}

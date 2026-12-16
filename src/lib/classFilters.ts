export type ClassFilter = "all" | "inProgress" | "archived";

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

    // Students see open classes and closed classes they already joined; the
    // class lifecycle is the only status dimension.
    if (options.filter === "archived") return item.status === "archived" && item.unlocked;
    if (options.filter === "inProgress") return item.status === "active";
    return true;
  });
}

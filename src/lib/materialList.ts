export function filterMaterials<T extends { title: string; fileName: string }>(materials: T[], search: string): T[] {
  const keyword = search.trim().toLowerCase();
  if (!keyword) return materials;
  return materials.filter((material) => `${material.title} ${material.fileName}`.toLowerCase().includes(keyword));
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items.slice();
  const next = items.slice();
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

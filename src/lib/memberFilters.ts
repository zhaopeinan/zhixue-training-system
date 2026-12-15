export type MemberFilterItem = {
  name: string;
  username: string;
  phone?: string | null;
};

export function filterMembers<T extends MemberFilterItem>(members: T[], search: string): T[] {
  const keyword = search.trim().toLowerCase();
  if (!keyword) return members;
  return members.filter((member) => `${member.name} ${member.username} ${member.phone ?? ""}`.toLowerCase().includes(keyword));
}

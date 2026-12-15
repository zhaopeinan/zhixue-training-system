import type { KeyboardEvent } from "react";

export function nextTabIndex(key: string, current: number, length: number): number | null {
  if (length <= 0 || current < 0) return null;
  if (key === "ArrowLeft") return (current - 1 + length) % length;
  if (key === "ArrowRight") return (current + 1) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

export function handleTabListKeyDown(event: KeyboardEvent<HTMLElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  const next = nextTabIndex(event.key, current, tabs.length);
  if (next === null) return;
  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
}

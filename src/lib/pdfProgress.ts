const KEY_PREFIX = "zhixue:pdf-progress";

export function pdfProgressKey(userId: number, materialId: number) {
  return `${KEY_PREFIX}:${userId}:${materialId}`;
}

// Stored as JSON so a later version can add metadata without breaking old
// entries. Only pages after the first are worth restoring; page 1 is the
// default and is treated as "no saved progress".
export function parsePdfProgress(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { page?: unknown };
    const page = Number(parsed.page);
    return Number.isInteger(page) && page > 1 ? page : null;
  } catch {
    return null;
  }
}

export function readPdfProgress(userId: number | undefined, materialId: number): number | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    return parsePdfProgress(window.localStorage.getItem(pdfProgressKey(userId, materialId)));
  } catch {
    return null;
  }
}

export function savePdfProgress(userId: number | undefined, materialId: number, page: number) {
  if (!userId || typeof window === "undefined") return;
  try {
    const key = pdfProgressKey(userId, materialId);
    if (!Number.isInteger(page) || page <= 1) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify({ page, updatedAt: Date.now() }));
  } catch {
    // Storage can be unavailable (private mode/quota). Reading still works
    // without resume; losing the bookmark must never break the reader.
  }
}

export function caseResultFileKeys(data: unknown): string[] {
  if (!data || typeof data !== "object") return [];
  const resultFile = (data as { resultFile?: unknown }).resultFile;
  if (!resultFile || typeof resultFile !== "object") return [];
  const fileKey = (resultFile as { fileKey?: unknown }).fileKey;
  return typeof fileKey === "string" && fileKey ? [fileKey] : [];
}

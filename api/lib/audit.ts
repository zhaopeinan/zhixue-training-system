import { auditLogs } from "@db/schema";
import { getDb } from "../queries/connection";
import { log } from "./logger";

type AuditInput = {
  actorId: number;
  action: string;
  targetType: string;
  targetId?: number | null;
  detail?: string | null;
};

// Audit writes must never break the business operation that triggered them.
export async function writeAuditLog(input: AuditInput) {
  try {
    await getDb().insert(auditLogs).values({
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      detail: input.detail?.slice(0, 2000) ?? null,
    });
  } catch (error) {
    log.error("audit log write failed", {
      action: input.action,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

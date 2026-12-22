import { pool } from "../config/db.js";

export type ApplicationStage =
  | "Applied"
  | "Screening"
  | "Interview"
  | "Selected"
  | "Offered";

export const APPLICATION_STAGES: ApplicationStage[] = [
  "Applied",
  "Screening",
  "Interview",
  "Selected",
  "Offered",
];

/**
 * Controlled pipeline transitions enforced on the server:
 * Applied -> Screening -> Interview -> Selected -> Offered
 */
export const ALLOWED_STAGE_TRANSITIONS: Record<
  ApplicationStage,
  ApplicationStage[]
> = {
  Applied: ["Screening"],
  Screening: ["Interview"],
  Interview: ["Selected"],
  Selected: ["Offered"],
  Offered: [],
};

export interface StageHistoryRow {
  id: string;
  application_id: string;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_by_role: string | null;
  from_stage: ApplicationStage | null;
  to_stage: ApplicationStage;
  notes: string | null;
  created_at: string;
}

export interface StageHistoryItem {
  id: string;
  applicationId: string;
  changedBy: string | null;
  changedByName: string | null;
  changedByRole: string | null;
  fromStage: ApplicationStage | null;
  toStage: ApplicationStage;
  notes: string | null;
  createdAt: string;
}

/** Fetches stage transition history grouped by application ID. */
export async function fetchStageHistoryByApplicationIds(
  applicationIds: string[]
): Promise<Map<string, StageHistoryItem[]>> {
  const map = new Map<string, StageHistoryItem[]>();
  if (applicationIds.length === 0) return map;

  const res = await pool.query<StageHistoryRow>(
    `SELECT
       h.id,
       h.application_id,
       h.changed_by,
       u.full_name AS changed_by_name,
       r.name AS changed_by_role,
       h.from_stage,
       h.to_stage,
       h.notes,
       h.created_at
     FROM application_stage_history h
     LEFT JOIN users u ON u.id = h.changed_by
     LEFT JOIN roles r ON r.id = u.role_id
     WHERE h.application_id = ANY($1::uuid[])
     ORDER BY h.created_at ASC`,
    [applicationIds]
  );

  for (const row of res.rows) {
    const item: StageHistoryItem = {
      id: row.id,
      applicationId: row.application_id,
      changedBy: row.changed_by,
      changedByName: row.changed_by_name,
      changedByRole: row.changed_by_role,
      fromStage: row.from_stage,
      toStage: row.to_stage,
      notes: row.notes,
      createdAt: row.created_at,
    };
    const existing = map.get(row.application_id) ?? [];
    existing.push(item);
    map.set(row.application_id, existing);
  }

  return map;
}

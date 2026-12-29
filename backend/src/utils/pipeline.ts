import type mongoose from "mongoose";
import {
  ApplicationStageHistory,
  type ApplicationStage,
  type IRole,
  type IUser,
} from "../models/index.js";

export type { ApplicationStage };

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
  applicationIds: Array<string | mongoose.Types.ObjectId>
): Promise<Map<string, StageHistoryItem[]>> {
  const map = new Map<string, StageHistoryItem[]>();
  if (applicationIds.length === 0) return map;

  const docs = await ApplicationStageHistory.find({
    applicationId: { $in: applicationIds },
  })
    .populate<{
      changedBy: (IUser & { roleId?: IRole }) | null;
    }>({
      path: "changedBy",
      populate: { path: "roleId" },
    })
    .sort({ createdAt: 1 })
    .lean();

  for (const doc of docs) {
    const appIdStr = String(doc.applicationId);
    const actor = doc.changedBy;
    const item: StageHistoryItem = {
      id: String(doc._id),
      applicationId: appIdStr,
      changedBy: actor ? String(actor._id) : null,
      changedByName: actor?.name ?? null,
      changedByRole: actor?.roleId?.name ?? null,
      fromStage: doc.fromStage ?? null,
      toStage: doc.toStage,
      notes: doc.notes ?? null,
      createdAt: doc.createdAt.toISOString(),
    };
    const existing = map.get(appIdStr) ?? [];
    existing.push(item);
    map.set(appIdStr, existing);
  }

  return map;
}

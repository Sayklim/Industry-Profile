// The change log, and the change counters that tell open pages to reload.
import { all } from "./db.js";

export async function audit(userId, action, coll, docId, detail, ip) {
  await all("INSERT INTO audit_log (at, user_id, action, coll, doc_id, detail, ip) VALUES (?)",
    [[new Date(), userId ?? null, action, coll, docId?.slice(0, 64) ?? null, detail?.slice(0, 255) ?? null, ip?.slice(0, 45) ?? null]]);
}
export const bump = coll => all("INSERT INTO revisions (coll, rev) VALUES (?, 1) ON DUPLICATE KEY UPDATE rev = rev + 1", [coll]);

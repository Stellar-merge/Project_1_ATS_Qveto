import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALLOWED_STAGE_TRANSITIONS,
  APPLICATION_STAGES,
} from "../backend/src/utils/pipeline.js";
import { hashPassword, verifyPassword } from "../backend/src/utils/auth.js";

describe("ATS Qveto — Core Auth & Pipeline Rules (Tasks 1.4 – 2.4)", () => {
  it("hashes and verifies passwords with bcrypt and rejects synthetic placeholders", async () => {
    const hash = await hashPassword("StrongPass!2026");
    assert.ok(hash.startsWith("$2"));
    assert.equal(await verifyPassword("StrongPass!2026", hash), true);
    assert.equal(await verifyPassword("WrongPass!2026", hash), false);
    assert.equal(
      await verifyPassword(
        "DemoPass!Admin2026",
        "scrypt$synthetic_salt_admin$0000000000000000000000000000000000000000000000000000000000000001"
      ),
      false
    );
  });

  it("enforces strict sequential pipeline stage transitions", () => {
    assert.deepEqual(APPLICATION_STAGES, [
      "Applied",
      "Screening",
      "Interview",
      "Selected",
      "Offered",
    ]);
    assert.deepEqual(ALLOWED_STAGE_TRANSITIONS.Applied, ["Screening"]);
    assert.deepEqual(ALLOWED_STAGE_TRANSITIONS.Screening, ["Interview"]);
    assert.deepEqual(ALLOWED_STAGE_TRANSITIONS.Interview, ["Selected"]);
    assert.deepEqual(ALLOWED_STAGE_TRANSITIONS.Selected, ["Offered"]);
    assert.deepEqual(ALLOWED_STAGE_TRANSITIONS.Offered, []);
  });
});

// ../frontend/src/domain/fertilizer-round.ts
var ROUND_PLAN_ID = "N4";
var PLAN_TOTAL_GRAMS = 40;
var SLIP1_ID = "N4-S1";
var SLIP2_ID = "N4-S2";
var SLIP1_PLANNED_GRAMS = 15;
var SLIP2_PLANNED_GRAMS = 25;
var SLIP1_ACTUAL_LITERS = 2;
var OLD_BUCKET_ID = "B-OLD";
var NEW_BUCKET_ID = "B-NEW";
var OLD_BUCKET_OPENING_LITERS = 6;
var NEW_BUCKET_REFILL_LITERS = 3;
var WATERER_DEVICE_ID = "PHONE-WATER-02";
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function slipById(state2, slipId) {
  return state2.slips.find((item) => item.id === slipId);
}
function bucketById(state2, bucketId) {
  return state2.buckets.find((item) => item.id === bucketId);
}
function bucketBalance(state2, bucketId) {
  return round2(
    state2.ledger.filter((event) => event.bucketId === bucketId).reduce((sum, event) => sum + event.delta, 0)
  );
}
function planAppliedGrams(state2) {
  return round2(state2.slips.reduce((sum, slip) => sum + slip.appliedGrams, 0));
}
function planRemainingGrams(state2) {
  return round2(state2.plan.plannedGrams - planAppliedGrams(state2));
}
function bucketBlockerFor(state2, bucketId, targetSlipId) {
  return state2.claims.find(
    (claim) => claim.bucketId === bucketId && claim.slipId !== targetSlipId && claim.status === "\u5DF2\u9886\u5F85\u6838\u9500"
  );
}
function nextId(state2, prefix) {
  state2.seq += 1;
  return `${prefix}-${String(state2.seq).padStart(3, "0")}`;
}
function addLog(state2, kind, text, at) {
  state2.logs.push({ id: nextId(state2, "LOG"), at, kind, text });
}
function createSeedRound(at = "2026-12-02 09:00:00") {
  const state2 = {
    version: 1,
    plan: {
      id: ROUND_PLAN_ID,
      title: "N4 \u8F6E\u6B21\u5206\u6B21\u65BD\u80A5\u8BA1\u5212",
      target: "N4 \u53F7\u82D7\u5E8A",
      material: "\u7F13\u91CA\u590D\u5408\u80A5",
      plannedGrams: PLAN_TOTAL_GRAMS,
      createdAt: "2026-12-02 07:50:00"
    },
    slips: [
      {
        id: SLIP1_ID,
        code: "PZ-N4-01",
        planId: ROUND_PLAN_ID,
        seq: 1,
        title: "\u7B2C\u4E00\u4EFD\u51ED\u6761\uFF08\u524D\u4E00\u73ED\uFF09",
        plannedGrams: SLIP1_PLANNED_GRAMS,
        appliedGrams: SLIP1_PLANNED_GRAMS,
        applications: [
          {
            id: "FA-N4-S1-01",
            grams: SLIP1_PLANNED_GRAMS,
            at: "2026-12-02 08:12:00",
            operator: "\u524D\u73ED\u6280\u672F\u5458",
            note: "\u524D\u4E00\u73ED\u5DF2\u65BD 15 \u514B\u5E76\u4FDD\u5B58\uFF0C\u5237\u65B0/\u9000\u51FA\u540E\u4E0D\u5F97\u91CD\u590D\u65BD\u5165"
          }
        ],
        status: "\u5DF2\u5B8C\u6210",
        locked: true,
        operator: "\u524D\u73ED\u6280\u672F\u5458",
        shift: "\u524D\u4E00\u73ED",
        appliedAt: "2026-12-02 08:12:00",
        handedOver: true,
        handedAt: "2026-12-02 08:20:00",
        waterState: "\u5DF2\u9886\u6C34\u5F85\u56DE\u6267",
        handoverNote: "\u7B2C\u4E00\u4EFD 15 \u514B\u5DF2\u65BD\u5B8C\u4FDD\u5B58\uFF1B\u51ED\u6761\u5DF2\u4EA4\u6D47\u6C34\u5458\uFF0C\u73B0\u573A\u4ECE\u539F\u6876\u5B9E\u9886 2 \u5347\uFF0C\u5B9E\u9645\u51FA\u6C34\u56DE\u6267\u5728\u6D47\u6C34\u5458\u624B\u673A\u79BB\u7EBF\u4FDD\u5B58\u3001\u5C1A\u672A\u4E0A\u4F20\u6838\u9500\u3002"
      },
      {
        id: SLIP2_ID,
        code: "PZ-N4-02",
        planId: ROUND_PLAN_ID,
        seq: 2,
        title: "\u7B2C\u4E8C\u4EFD\u51ED\u6761\uFF08\u63A5\u73ED\u4EBA\uFF09",
        plannedGrams: SLIP2_PLANNED_GRAMS,
        appliedGrams: 0,
        applications: [],
        status: "\u5F85\u7533\u8BF7",
        locked: false,
        operator: "\u63A5\u73ED\u4EBA",
        shift: "\u63A5\u73ED\u4EBA",
        handedOver: false,
        waterState: "\u5F85\u7533\u8BF7",
        handoverNote: "N4 \u8BA1\u5212 40 \u514B\uFF0C\u7B2C\u4E00\u4EFD\u5DF2\u65BD 15 \u514B\uFF0C\u4F59\u4E0B 25 \u514B\u7531\u63A5\u73ED\u4EBA\u7533\u8BF7\u7B2C\u4E8C\u4EFD\u7EED\u4F5C\u3002"
      }
    ],
    buckets: [
      {
        id: OLD_BUCKET_ID,
        code: "TONG-01",
        name: "\u50A8\u6C34\u6876\uFF08\u539F\u6876\uFF09",
        kind: "\u539F\u6876",
        note: "\u524D\u4E00\u73ED\u4F7F\u7528\u7684\u65E7\u6876\uFF0C\u7B2C\u4E00\u4EFD\u51ED\u6761\u7684 2 \u5347\u5B9E\u9886\u5DF2\u8BB0\u5728\u8BE5\u6876\u53F0\u8D26\u3002"
      },
      {
        id: NEW_BUCKET_ID,
        code: "TONG-02",
        name: "\u50A8\u6C34\u6876\uFF08\u65B0\u8865\uFF09",
        kind: "\u65B0\u8865\u6876",
        note: "2026-12-02 08:50 \u521A\u8865\u5165 3 \u5347\uFF0C\u4E13\u4F9B\u63A5\u73ED\u4EBA\u7B2C\u4E8C\u4EFD\u5408\u6CD5\u63A5\u7EED\u9886\u6C34\u3002"
      }
    ],
    ledger: [
      {
        id: "LE-SEED-OLD-OPEN",
        at: "2026-12-02 07:55:00",
        bucketId: OLD_BUCKET_ID,
        type: "\u671F\u521D\u7ED3\u5B58",
        delta: OLD_BUCKET_OPENING_LITERS,
        liters: OLD_BUCKET_OPENING_LITERS,
        memo: "\u539F\u6876\u671F\u521D\u7ED3\u5B58 6 \u5347"
      },
      {
        id: "LE-CLM-N4-S1-01",
        at: "2026-12-02 08:20:00",
        bucketId: OLD_BUCKET_ID,
        type: "\u9886\u51FA",
        delta: -SLIP1_ACTUAL_LITERS,
        liters: SLIP1_ACTUAL_LITERS,
        slipId: SLIP1_ID,
        claimId: "CLM-N4-S1-01",
        memo: "\u51ED\u7B2C\u4E00\u4EFD\u5206\u6B21\u65BD\u80A5\u51ED\u6761 PZ-N4-01 \u73B0\u573A\u9886\u6C34 2 \u5347\uFF08\u5B9E\u9886\u8BB0\u5F55 CLM-N4-S1-01\uFF09"
      },
      {
        id: "LE-SEED-NEW-REFILL",
        at: "2026-12-02 08:50:00",
        bucketId: NEW_BUCKET_ID,
        type: "\u8865\u5165",
        delta: NEW_BUCKET_REFILL_LITERS,
        liters: NEW_BUCKET_REFILL_LITERS,
        memo: "\u50A8\u6C34\u6876\u521A\u8865\u4E86 3 \u5347\uFF08\u65B0\u8865\u6876 TONG-02\uFF09"
      }
    ],
    claims: [
      {
        id: "CLM-N4-S1-01",
        slipId: SLIP1_ID,
        bucketId: OLD_BUCKET_ID,
        liters: SLIP1_ACTUAL_LITERS,
        claimedAt: "2026-12-02 08:20:00",
        operator: "\u6D47\u6C34\u5458\uFF08\u524D\u73ED\uFF09",
        status: "\u5DF2\u9886\u5F85\u6838\u9500",
        note: "\u51ED\u7B2C\u4E00\u4EFD\u51ED\u6761\u79BB\u7EBF\u6253\u5F00\u51FA\u6C34\u65F6\u7684\u73B0\u573A\u5B9E\u9886\uFF1B\u5B9E\u9645\u7528\u91CF 2 \u5347\u5199\u5728\u6D47\u6C34\u5458\u53E6\u4E00\u90E8\u624B\u673A\uFF0C\u56DE\u6267\u672A\u5230\u65BD\u80A5\u624B\u673A\u3002"
      }
    ],
    receipts: [],
    writeoffs: [],
    logs: [
      { id: "LOG-SEED-1", at: "2026-12-02 07:50:00", kind: "\u8BA1\u5212", text: "\u5EFA\u7ACB N4 \u8F6E\u6B21\u5206\u6B21\u65BD\u80A5\u8BA1\u5212\uFF0C\u8BA1\u5212\u603B\u91CF 40 \u514B\uFF0C\u62C6\u4E3A\u7B2C\u4E00\u4EFD 15 \u514B\u3001\u7B2C\u4E8C\u4EFD 25 \u514B\u3002" },
      { id: "LOG-SEED-2", at: "2026-12-02 08:12:00", kind: "\u65BD\u80A5", text: "\u524D\u4E00\u73ED\u5B8C\u6210\u7B2C\u4E00\u4EFD\u65BD\u80A5 15 \u514B\u5E76\u4FDD\u5B58\uFF08PZ-N4-01\uFF09\uFF0C\u8BB0\u5F55\u9501\u5B9A\u3002" },
      { id: "LOG-SEED-3", at: "2026-12-02 08:20:00", kind: "\u51ED\u6761", text: "\u7B2C\u4E00\u4EFD\u51ED\u6761 PZ-N4-01 \u4EA4\u51FA\u7ED9\u6D47\u6C34\u5458\uFF1B\u539F\u6876 B-OLD \u767B\u8BB0\u5B9E\u9886 2 \u5347\uFF08CLM-N4-S1-01\uFF09\uFF0C\u7B49\u5F85\u5B9E\u9645\u51FA\u6C34\u56DE\u6267\u6838\u9500\u3002" },
      { id: "LOG-SEED-4", at: "2026-12-02 08:50:00", kind: "\u9886\u6C34", text: "\u65B0\u8865\u6876 B-NEW \u8865\u5165 3 \u5347\uFF0C\u7559\u7ED9\u63A5\u73ED\u4EBA\u7B2C\u4E8C\u4EFD\u7EED\u4F5C\u9886\u6C34\u3002" }
    ],
    session: { exited: false },
    seq: 100
  };
  return state2;
}
function createSeedDevice(at = "2026-12-02 08:40:00") {
  return {
    deviceId: WATERER_DEVICE_ID,
    deviceName: "\u6D47\u6C34\u5458\u624B\u673A\uFF08\u79BB\u7EBF\u7AEF\uFF09",
    operator: "\u6D47\u6C34\u5458",
    updatedAt: at,
    heldSlipIds: [SLIP1_ID],
    receipts: [
      {
        id: "RC-N4-S1-01",
        slipId: SLIP1_ID,
        slipCode: "PZ-N4-01",
        bucketId: OLD_BUCKET_ID,
        liters: SLIP1_ACTUAL_LITERS,
        recordedAt: at,
        deviceId: WATERER_DEVICE_ID,
        operator: "\u6D47\u6C34\u5458",
        status: "\u79BB\u7EBF\u5F85\u4F20",
        note: "\u51ED\u7B2C\u4E00\u4EFD\u51ED\u6761\u79BB\u7EBF\u6253\u5F00\u51FA\u6C34\uFF0C\u5B9E\u9645\u7528\u4E86 2 \u5347\u5E76\u5728\u624B\u673A\u5199\u4E0B\u7528\u91CF\uFF1B\u65BD\u80A5\u624B\u673A\u9000\u51FA\u6062\u590D\u65F6\u8FD8\u770B\u4E0D\u5230\u8FD9\u7B14\u8BB0\u5F55\u3002"
      }
    ],
    events: [
      { id: "DEV-E-1", at: "2026-12-02 08:18:00", type: "\u51ED\u6761\u63A5\u6536", text: "\u6536\u5230\u65BD\u80A5\u624B\u673A\u4EA4\u51FA\u7684\u672C\u8F6E\u7B2C\u4E00\u4EFD\u51ED\u6761 PZ-N4-01\uFF08N4-S1\uFF0C\u8BA1\u5212 15 \u514B\uFF09\u3002" },
      { id: "DEV-E-2", at: "2026-12-02 08:30:00", type: "\u79BB\u7EBF\u5F00\u9600", text: "\u51ED PZ-N4-01 \u79BB\u7EBF\u6253\u5F00\u51FA\u6C34\uFF0C\u73B0\u573A\u4ECE\u50A8\u6C34\u6876\uFF08\u539F\u6876 TONG-01\uFF09\u53D6\u6C34\u3002" },
      { id: "DEV-E-3", at: "2026-12-02 08:40:00", type: "\u7528\u91CF\u767B\u8BB0", text: "\u5B9E\u9645\u6D47\u5B8C\uFF0C\u7528\u91CF 2 \u5347\uFF0C\u5DF2\u79BB\u7EBF\u4FDD\u5B58\u5728\u672C\u673A\u5F85\u4E0A\u4F20\u3002" }
    ]
  };
}
function fail(message) {
  return { ok: false, message };
}
function ok(message) {
  return { ok: true, message };
}
function requestSecondSlip(state2, at, operator = "\u63A5\u73ED\u4EBA") {
  const slip = slipById(state2, SLIP2_ID);
  if (!slip) return fail("\u6CA1\u6709\u627E\u5230 N4 \u7B2C\u4E8C\u4EFD\u5206\u6B21\u65BD\u80A5\u51ED\u6761");
  if (slip.status !== "\u5F85\u7533\u8BF7") {
    return { ok: true, message: `\u7B2C\u4E8C\u4EFD\u51ED\u6761 ${slip.code} \u5DF2\u7533\u8BF7\uFF08\u5F53\u524D\u72B6\u6001\uFF1A${slip.status}\uFF09\uFF0C\u65E0\u9700\u91CD\u590D\u7533\u8BF7`, data: slip };
  }
  slip.status = "\u5DF2\u7B7E\u53D1";
  slip.operator = operator;
  slip.handoverNote = `\u63A5\u73ED\u4EBA\u5DF2\u7533\u8BF7\u7B2C\u4E8C\u4EFD\u51ED\u6761 ${slip.code}\uFF0C\u53EF\u4ECE\u65B0\u8865\u6876\u9886\u6C34\u5E76\u7EED\u65BD\u4F59\u4E0B ${slip.plannedGrams} \u514B\u3002`;
  addLog(state2, "\u51ED\u6761", `\u63A5\u73ED\u4EBA\u7533\u8BF7\u4E0B\u4E00\u4EFD\uFF1A\u7B2C\u4E8C\u4EFD\u51ED\u6761 ${slip.code} \u5DF2\u7B7E\u53D1\uFF0CN4 \u5269\u4F59 ${slip.plannedGrams} \u514B\u5F85\u65BD\u3002`, at);
  return { ok: true, message: `\u5DF2\u7B7E\u53D1\u7B2C\u4E8C\u4EFD\u51ED\u6761 ${slip.code}\uFF1AN4 \u8BA1\u5212 40 \u514B\uFF0C\u7B2C\u4E00\u4EFD 15 \u514B\u5DF2\u4FDD\u5B58\uFF0C\u672C\u4EFD\u53EF\u7EED\u65BD\u6700\u591A 25 \u514B\u3002`, data: slip };
}
function applyFertilizer(state2, slipId, gramsInput, at, operator = "\u63A5\u73ED\u4EBA", note) {
  const slip = slipById(state2, slipId);
  if (!slip) return fail("\u6CA1\u6709\u627E\u5230\u5BF9\u5E94\u7684\u5206\u6B21\u65BD\u80A5\u51ED\u6761");
  if (slip.locked || slipId === SLIP1_ID) {
    return fail(`\u7B2C\u4E00\u4EFD\u51ED\u6761 ${slip.code} \u7684 ${slip.appliedGrams} \u514B\u5DF2\u7531\u524D\u4E00\u73ED\u65BD\u5B8C\u5E76\u4FDD\u5B58\uFF0C\u9000\u51FA\u3001\u9501\u5C4F\u6216\u6062\u590D\u90FD\u4E0D\u4F1A\u518D\u65BD\u4E00\u6B21\u3002`);
  }
  const grams = round2(Number(gramsInput));
  if (!Number.isFinite(grams) || grams <= 0) return fail("\u8BF7\u8F93\u5165\u5927\u4E8E 0 \u7684\u65BD\u80A5\u514B\u6570");
  if (slip.status === "\u5F85\u7533\u8BF7") return fail("\u8BF7\u5148\u7533\u8BF7\u7B7E\u53D1\u7B2C\u4E8C\u4EFD\u51ED\u6761\uFF0C\u518D\u767B\u8BB0\u65BD\u80A5\u7528\u91CF");
  const planApplied = planAppliedGrams(state2);
  const afterPlan = round2(planApplied + grams);
  if (afterPlan > state2.plan.plannedGrams + 1e-9) {
    const overflow = round2(afterPlan - state2.plan.plannedGrams);
    return fail(
      `N4 \u8BA1\u5212\u4E0A\u9650 ${state2.plan.plannedGrams} \u514B\uFF1A\u5DF2\u65BD ${planApplied} \u514B\uFF0C\u672C\u6B21 ${grams} \u514B\u4F1A\u7D2F\u8BA1\u5230 ${afterPlan} \u514B\uFF0C\u8D85\u51FA ${overflow} \u514B\uFF1B\u7B2C\u4E8C\u4EFD\u7D2F\u8BA1\u540E\u4E0D\u5F97\u8D85\u8FC7 40 \u514B\uFF0C\u672C\u6B21\u6700\u591A\u53EF\u65BD ${round2(state2.plan.plannedGrams - planApplied)} \u514B\u3002`
    );
  }
  const afterSlip = round2(slip.appliedGrams + grams);
  if (afterSlip > slip.plannedGrams + 1e-9) {
    return fail(
      `\u7B2C\u4E8C\u4EFD\u51ED\u6761\u8BA1\u5212 ${slip.plannedGrams} \u514B\uFF0C\u5DF2\u7D2F\u8BA1 ${slip.appliedGrams} \u514B\uFF0C\u672C\u6B21\u6700\u591A\u518D\u65BD ${round2(slip.plannedGrams - slip.appliedGrams)} \u514B\u3002`
    );
  }
  const application = {
    id: `FA-${slip.id}-${String(slip.applications.length + 1).padStart(2, "0")}`,
    grams,
    at,
    operator,
    note: note?.trim() || void 0
  };
  slip.applications.push(application);
  slip.appliedGrams = afterSlip;
  slip.operator = operator;
  slip.status = afterSlip >= slip.plannedGrams - 1e-9 ? "\u5DF2\u5B8C\u6210" : "\u65BD\u80A5\u4E2D";
  addLog(
    state2,
    "\u65BD\u80A5",
    `${slip.code} \u4FDD\u5B58\u672C\u6B21\u65BD\u80A5 ${grams} \u514B\uFF1B\u672C\u4EFD\u7D2F\u8BA1 ${afterSlip}/${slip.plannedGrams} \u514B\uFF1BN4 \u5168\u8F6E\u7D2F\u8BA1 ${planAppliedGrams(state2)}/${state2.plan.plannedGrams} \u514B\u3002`,
    at
  );
  return {
    ok: true,
    message: slip.status === "\u5DF2\u5B8C\u6210" ? `\u7B2C\u4E8C\u4EFD\u5DF2\u65BD\u6EE1 ${slip.plannedGrams} \u514B\u5E76\u4FDD\u5B58\uFF1BN4 \u5168\u8F6E\u7D2F\u8BA1 ${planAppliedGrams(state2)} \u514B\uFF0C\u6B63\u597D\u8FBE\u5230\u8BA1\u5212 40 \u514B\u3002` : `\u5DF2\u4FDD\u5B58\u672C\u6B21\u65BD\u80A5 ${grams} \u514B\uFF1B${slip.code} \u7D2F\u8BA1 ${afterSlip}/${slip.plannedGrams} \u514B\uFF0CN4 \u8FD8\u53EF\u65BD ${planRemainingGrams(state2)} \u514B\u3002`,
    data: { application, slipApplied: afterSlip, planApplied: planAppliedGrams(state2) }
  };
}
function exitRound(state2, at) {
  if (state2.session.exited) return ok("\u7EED\u4F5C\u5DF2\u5904\u4E8E\u9000\u51FA/\u9501\u5C4F\u72B6\u6001\uFF0C\u8BB0\u5F55\u5747\u5DF2\u4FDD\u5B58");
  state2.session.exited = true;
  state2.session.exitedAt = at;
  addLog(state2, "\u4F1A\u8BDD", "\u6280\u672F\u5458\u9000\u51FA\u65BD\u80A5\u7EED\u4F5C\uFF08\u6216\u624B\u673A\u9501\u5C4F\uFF09\uFF0C\u5269\u4F59\u65BD\u80A5\u4E0E\u53F0\u8D26\u4FDD\u6301\u5DF2\u4FDD\u5B58\u72B6\u6001\u3002", at);
  return ok("\u5DF2\u9000\u51FA/\u9501\u5C4F\uFF1AN4 \u7B2C\u4E00\u4EFD 15 \u514B\u4E0E\u5168\u90E8\u53F0\u8D26\u5DF2\u4FDD\u5B58\uFF0C\u91CD\u65B0\u8FDB\u5165\u53EF\u6062\u590D\u5269\u4F59 25 \u514B\u3002");
}
function resumeRound(state2, at) {
  if (!state2.session.exited) return ok("\u5DF2\u5728\u7EED\u4F5C\u5DE5\u4F5C\u53F0\u4E2D");
  state2.session.exited = false;
  state2.session.resumedAt = at;
  addLog(state2, "\u4F1A\u8BDD", `\u6280\u672F\u5458\u4ECE\u624B\u673A\u7EED\u4F5C\u5165\u53E3\u6062\u590D\uFF1AN4 \u5DF2\u65BD ${planAppliedGrams(state2)}/40 \u514B\uFF0C\u5269\u4F59 ${planRemainingGrams(state2)} \u514B\u3002`, at);
  return ok(`\u5DF2\u6062\u590D N4 \u7EED\u4F5C\uFF1A\u7B2C\u4E00\u4EFD 15 \u514B\u4FDD\u6301\u5DF2\u65BD\uFF0C\u7B2C\u4E8C\u4EFD\u8FD8\u53EF\u65BD ${planRemainingGrams(state2)} \u514B\u3002`);
}
function claimWater(state2, input) {
  const slip = slipById(state2, input.slipId);
  if (!slip) return fail("\u6CA1\u6709\u627E\u5230\u9886\u6C34\u5BF9\u5E94\u7684\u5206\u6B21\u65BD\u80A5\u51ED\u6761");
  if (slip.status === "\u5F85\u7533\u8BF7") return fail("\u7B2C\u4E8C\u4EFD\u51ED\u6761\u5C1A\u672A\u7533\u8BF7\u7B7E\u53D1\uFF0C\u4E0D\u80FD\u9886\u6C34");
  const bucket = bucketById(state2, input.bucketId);
  if (!bucket) return fail("\u6CA1\u6709\u627E\u5230\u5BF9\u5E94\u7684\u50A8\u6C34\u6876");
  const liters = round2(Number(input.liters));
  if (!Number.isFinite(liters) || liters <= 0) return fail("\u9886\u6C34\u91CF\u5FC5\u987B\u662F\u5927\u4E8E 0 \u7684\u5347\u6570");
  const balance = bucketBalance(state2, bucket.id);
  if (liters > balance + 1e-9) {
    return fail(`${bucket.name} \u5F53\u524D\u53EF\u7528 ${balance} \u5347\uFF0C\u4E0D\u8DB3\u4EE5\u767B\u8BB0\u9886\u6C34 ${liters} \u5347\u3002`);
  }
  const blocker = bucketBlockerFor(state2, bucket.id, slip.id);
  if (blocker) {
    const blockerSlip = slipById(state2, blocker.slipId);
    return fail(
      `\u4E0D\u80FD\u4ECE${bucket.name}\u5411${slip.code}\u53D1\u6C34\uFF1A${blockerSlip?.code ?? blocker.slipId}\uFF08\u524D\u73ED\u51ED\u6761\uFF09\u5DF2\u4EA4\u51FA\uFF0C\u4F46 ${blocker.liters} \u5347\u5B9E\u9886\u5BF9\u5E94\u7684\u5B9E\u9645\u7528\u6C34\u56DE\u6267\u8FD8\u6CA1\u4E0A\u4F20\u3001\u662F\u5426\u7528\u8FC7\u5C1A\u65E0\u6CD5\u67E5\u6E05\u3002\u6309\u4EA4\u73ED\u89C4\u5219\uFF0C\u4E0D\u5F97\u5C06\u65E7\u6876\u4F59\u989D\u518D\u6B21\u53D1\u7ED9\u4E0B\u4E00\u4EFD\uFF08\u65E7\u6876\u4F59\u989D\u5F85\u6838\u51BB\u7ED3\uFF09\uFF1B\u8BF7\u6539\u4ECE\u65B0\u8865\u7684 3 \u5347\u6876\uFF08${NEW_BUCKET_ID}\uFF09\u9886\u6C34\u3002`
    );
  }
  const claimSeq = state2.claims.filter((claim2) => claim2.slipId === slip.id).length + 1;
  const claim = {
    id: `CLM-${slip.id}-${String(claimSeq).padStart(2, "0")}`,
    slipId: slip.id,
    bucketId: bucket.id,
    liters,
    claimedAt: input.at,
    operator: input.operator ?? slip.operator,
    status: "\u5DF2\u9886\u5F85\u6838\u9500",
    note: input.note?.trim() || `\u51ED ${slip.code} \u5728${bucket.name}\u73B0\u573A\u9886\u6C34\uFF08\u5B9E\u9886\u8BB0\u5F55\uFF09`
  };
  state2.claims.push(claim);
  state2.ledger.push({
    id: `LE-${claim.id}`,
    at: input.at,
    bucketId: bucket.id,
    type: "\u9886\u51FA",
    delta: -liters,
    liters,
    slipId: slip.id,
    claimId: claim.id,
    memo: `${slip.code} \u2192 ${bucket.name} \u5B9E\u9886 ${liters} \u5347\uFF08${claim.id}\uFF09`
  });
  slip.waterState = "\u5DF2\u9886\u6C34\u5F85\u56DE\u6267";
  addLog(
    state2,
    "\u9886\u6C34",
    `\u73B0\u573A\u9886\u6C34\u767B\u8BB0\uFF1A${bucket.name} \u2192 ${slip.code}\uFF0C\u5B9E\u9886 ${liters} \u5347\uFF08${claim.id}\uFF09\uFF1B${bucket.name} \u53EF\u7528\u4F59\u989D ${round2(balance - liters)} \u5347\u3002`,
    input.at
  );
  return {
    ok: true,
    message: `\u5DF2\u767B\u8BB0\u5B9E\u9886 ${liters} \u5347\uFF1A${bucket.name} \u7ED9 ${slip.code}\uFF08${claim.id}\uFF09\uFF0C\u6876\u53EF\u7528\u91CF\u6263\u4E3A ${round2(balance - liters)} \u5347\uFF1B\u8BE5\u8BB0\u5F55\u662F\u73B0\u573A\u4EA4\u4ED8\u51ED\u8BC1\uFF0C\u5B9E\u9645\u6D47\u5B8C\u56DE\u6267\u4E0A\u4F20\u540E\u518D\u5206\u522B\u6838\u9500\u3002`,
    data: claim
  };
}
function ingestDeviceReceipts(state2, device2, at) {
  const pending = device2?.receipts ?? [];
  if (pending.length === 0) {
    return { ok: true, message: "\u6D47\u6C34\u5458\u624B\u673A\u5F53\u524D\u6CA1\u6709\u56DE\u6267\u8BB0\u5F55\u3002", data: { imported: [], skipped: [], writeoffs: [], waterLogs: [], message: "" } };
  }
  const imported = [];
  const skipped = [];
  const writeoffs = [];
  const waterLogs = [];
  for (const source of pending) {
    if (state2.receipts.some((item) => item.id === source.id)) {
      skipped.push({ id: source.id, reason: "\u56DE\u6267\u5DF2\u4E0A\u4F20\u5165\u8D26\uFF0C\u91CD\u590D/\u91CD\u9001\u5DF2\u5E42\u7B49\u8DF3\u8FC7" });
      continue;
    }
    const slip = slipById(state2, source.slipId);
    if (!slip) {
      skipped.push({ id: source.id, reason: `\u627E\u4E0D\u5230\u51ED\u6761 ${source.slipId}` });
      continue;
    }
    const receipt = { ...source, status: "\u5DF2\u4E0A\u4F20", uploadedAt: at };
    state2.receipts.push(receipt);
    imported.push(receipt);
    let claim = state2.claims.find(
      (item) => item.slipId === receipt.slipId && item.status === "\u5DF2\u9886\u5F85\u6838\u9500" && receipt.bucketId && item.bucketId === receipt.bucketId
    );
    if (!claim) {
      claim = state2.claims.find((item) => item.slipId === receipt.slipId && item.status === "\u5DF2\u9886\u5F85\u6838\u9500");
    }
    let bucketId = receipt.bucketId ?? claim?.bucketId ?? OLD_BUCKET_ID;
    if (claim) {
      claim.status = "\u5DF2\u6838\u9500";
      claim.receiptId = receipt.id;
      claim.writeoffAt = at;
      bucketId = claim.bucketId;
      const writeoff = {
        id: `WO-${receipt.id}`,
        receiptId: receipt.id,
        claimId: claim.id,
        slipId: slip.id,
        bucketId: claim.bucketId,
        claimedLiters: claim.liters,
        actualLiters: receipt.liters,
        variance: round2(receipt.liters - claim.liters),
        at
      };
      state2.writeoffs.push(writeoff);
      writeoffs.push(writeoff);
    } else {
      const claimId = `CLM-${slip.id}-${String(state2.claims.filter((c) => c.slipId === slip.id).length + 1).padStart(2, "0")}-R`;
      const newClaim = {
        id: claimId,
        slipId: slip.id,
        bucketId,
        liters: receipt.liters,
        claimedAt: receipt.recordedAt,
        operator: receipt.operator,
        status: "\u5DF2\u6838\u9500",
        receiptId: receipt.id,
        writeoffAt: at,
        note: "\u8FDF\u5230\u56DE\u6267\u8865\u767B\u73B0\u573A\u5B9E\u9886\u5E76\u5373\u65F6\u6838\u9500"
      };
      state2.claims.push(newClaim);
      state2.ledger.push({
        id: `LE-${claimId}`,
        at: receipt.recordedAt,
        bucketId,
        type: "\u9886\u51FA",
        delta: -receipt.liters,
        liters: receipt.liters,
        slipId: slip.id,
        claimId,
        receiptId: receipt.id,
        memo: `\u8FDF\u5230\u56DE\u6267 ${receipt.id} \u8865\u767B ${slip.code} \u5B9E\u9886 ${receipt.liters} \u5347\uFF08${bucketId}\uFF09`
      });
      const writeoff = {
        id: `WO-${receipt.id}`,
        receiptId: receipt.id,
        claimId,
        slipId: slip.id,
        bucketId,
        claimedLiters: receipt.liters,
        actualLiters: receipt.liters,
        variance: 0,
        at
      };
      state2.writeoffs.push(writeoff);
      writeoffs.push(writeoff);
    }
    slip.waterState = "\u56DE\u6267\u5DF2\u6838\u9500";
    const bucket = bucketById(state2, bucketId);
    waterLogs.push({
      linkKey: `round-water-${receipt.id}`,
      date: receipt.recordedAt.slice(0, 10),
      liters: receipt.liters,
      method: `\u51ED\u5206\u6B21\u65BD\u80A5\u51ED\u6761 ${slip.code} \u51FA\u6C34`,
      source: bucket?.name ?? "\u50A8\u6C34\u6876",
      regNo: receipt.id,
      operator: receipt.operator,
      note: `\u6D47\u6C34\u65E5\u5FD7\u6D88\u8D39\u672C\u8F6E\u5206\u6B21\u65BD\u80A5\u51ED\u6761\u767B\u8BB0\u5B9E\u9645\u51FA\u6C34\uFF1B\u6838\u9500\u5B9E\u9886 ${claim?.id ?? ""}\uFF0C\u6876\uFF1A${bucket?.name ?? bucketId}\u3002`,
      slipCode: slip.code
    });
    addLog(
      state2,
      "\u56DE\u6267",
      `\u4E0A\u4F20\u6D47\u6C34\u5458\u624B\u673A\u56DE\u6267 ${receipt.id}\uFF1A${slip.code} \u5B9E\u9645\u51FA\u6C34 ${receipt.liters} \u5347\uFF0C\u5DF2\u4E0E\u5B9E\u9886\u8BB0\u5F55\u6838\u9500\u3002`,
      at
    );
    addLog(
      state2,
      "\u6838\u9500",
      `${slip.code} \u6C34\u91CF\u6838\u9500\u5B8C\u6210\uFF1A\u5B9E\u9886 ${writeoffs[writeoffs.length - 1]?.claimedLiters ?? receipt.liters} \u5347 / \u5B9E\u9645 ${receipt.liters} \u5347\uFF1B\u6876\u53F0\u8D26\u4E0D\u505A\u56DE\u8865\uFF0C\u91CD\u9001\u4E0D\u91CD\u590D\u6838\u9500\u3002`,
      at
    );
  }
  const skippedText = skipped.length ? `\uFF1B\u91CD\u590D\u56DE\u6267 ${skipped.map((item) => item.id).join("\u3001")} \u5DF2\u5E42\u7B49\u8DF3\u8FC7` : "";
  const message = imported.length > 0 ? `\u5DF2\u4E0A\u4F20\u5E76\u6838\u9500 ${imported.length} \u7B14\u79BB\u7EBF\u56DE\u6267\uFF08${imported.map((item) => `${slipById(state2, item.slipId)?.code ?? item.slipId} ${item.liters} \u5347`).join("\uFF1B")}\uFF09${skippedText}\u3002\u6876\u4F59\u989D\u4E0D\u56E0\u8865\u4F20/\u91CD\u9001\u800C\u56DE\u589E\uFF0C\u5176\u4ED6\u51ED\u6761\u7684\u9886\u6C34\u8BB0\u5F55\u4E0D\u53D7\u5F71\u54CD\u3002` : `\u6CA1\u6709\u65B0\u7684\u5F85\u4E0A\u4F20\u56DE\u6267${skipped.length ? `\uFF1B${skipped.length} \u7B14\u56DE\u6267\u6B64\u524D\u5DF2\u4E0A\u4F20\uFF0C\u91CD\u9001\u4E0D\u4F1A\u91CD\u590D\u5165\u8D26` : ""}\u3002`;
  return { ok: true, message, data: { imported, skipped, writeoffs, waterLogs, message } };
}
function resendReceipt(state2, receiptId, at) {
  const receipt = state2.receipts.find((item) => item.id === receiptId);
  if (!receipt) {
    return fail(`\u56DE\u6267 ${receiptId} \u5C1A\u672A\u4E0A\u4F20\uFF0C\u8BF7\u5148\u6267\u884C\u4E0A\u4F20\u540C\u6B65\u3002`);
  }
  const writeoff = state2.writeoffs.find((item) => item.receiptId === receiptId);
  const claim = state2.claims.find((item) => item.id === writeoff?.claimId);
  addLog(state2, "\u56DE\u6267", `\u91CD\u9001\u56DE\u6267 ${receiptId}\uFF1A\u670D\u52A1\u7AEF\u6309\u56DE\u6267\u53F7\u5E42\u7B49\u6821\u9A8C\uFF0C\u672A\u91CD\u590D\u767B\u8BB0\u6D47\u6C34\u65E5\u5FD7\u3001\u672A\u91CD\u590D\u6838\u9500\u3001\u672A\u6539\u52A8\u6876\u4F59\u989D\u3002`, at);
  return {
    ok: true,
    message: `\u56DE\u6267 ${receiptId} \u5DF2\u63A5\u6536\u8FC7\uFF08${receipt.liters} \u5347\uFF0C\u51ED\u6761 ${receipt.slipId}\uFF09\uFF1B\u91CD\u9001\u5E42\u7B49\u5B8C\u6210\uFF1A\u6838\u9500\u94FE ${writeoff?.id ?? "\u2014"} / \u5B9E\u9886 ${claim?.id ?? "\u2014"} \u4FDD\u6301\u4E0D\u53D8\uFF0C\u539F\u6876\u53EF\u7528\u91CF\u6CA1\u6709\u591A\u51FA\u3002`,
    data: { receipt, writeoff }
  };
}

// scripts/domain-check.ts
var failures = 0;
function check(name, cond, extra = "") {
  if (cond) {
    console.log(`  \u2713 ${name}`);
  } else {
    failures += 1;
    console.error(`  \u2717 ${name} ${extra}`);
  }
}
function eq(name, actual, expected) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`);
}
var T0 = "2026-12-02 09:00:00";
var state = createSeedRound();
var device = createSeedDevice();
console.log("\n[1] \u521D\u59CB\u573A\u666F\u4E0E\u4EFB\u52A1\u6570\u5B57\u5BF9\u9F50");
var s1 = state.slips.find((s) => s.id === SLIP1_ID);
var s2 = state.slips.find((s) => s.id === SLIP2_ID);
eq("N4 \u8BA1\u5212 40 \u514B", state.plan.plannedGrams, 40);
eq("\u7B2C\u4E00\u4EFD\u5DF2\u65BD 15 \u514B\u5E76\u9501\u5B9A", [s1.appliedGrams, s1.locked, s1.status], [15, true, "\u5DF2\u5B8C\u6210"]);
eq("\u7B2C\u4E8C\u4EFD\u5F85\u7533\u8BF7\u3001\u8BA1\u5212 25 \u514B", [s2.plannedGrams, s2.appliedGrams, s2.status], [25, 0, "\u5F85\u7533\u8BF7"]);
eq("\u5168\u8F6E\u5DF2\u65BD 15 / \u5269\u4F59 25", [planAppliedGrams(state), planRemainingGrams(state)], [15, 25]);
eq("\u539F\u6876 B-OLD \u53F0\u8D26\u4F59\u989D = 6 \u671F\u521D - 2 \u5B9E\u9886 = 4", bucketBalance(state, OLD_BUCKET_ID), 4);
eq("\u65B0\u8865\u6876 B-NEW \u4F59\u989D = 3", bucketBalance(state, NEW_BUCKET_ID), 3);
eq(
  "S1 \u5B9E\u9886\u8BB0\u5F55\u5B58\u5728\u4E14\u5F85\u6838\u9500",
  [state.claims[0].id, state.claims[0].bucketId, state.claims[0].liters, state.claims[0].status],
  ["CLM-N4-S1-01", OLD_BUCKET_ID, 2, "\u5DF2\u9886\u5F85\u6838\u9500"]
);
eq("\u65BD\u80A5\u624B\u673A\u8D26\u9762\u5C1A\u65E0\u5DF2\u4E0A\u4F20\u56DE\u6267", state.receipts.length, 0);
eq(
  "\u6D47\u6C34\u5458\u624B\u673A\u79BB\u7EBF\u961F\u5217\u6709\u7B2C\u4E00\u7B14 2 \u5347",
  [device.receipts[0].id, device.receipts[0].liters, device.receipts[0].status],
  ["RC-N4-S1-01", 2, "\u79BB\u7EBF\u5F85\u4F20"]
);
check("\u539F\u6876\u5BF9\u7B2C\u4E8C\u4EFD\u6784\u6210\u5F85\u6838\u51BB\u7ED3\u62E6\u622A", !!bucketBlockerFor(state, OLD_BUCKET_ID, SLIP2_ID));
check("\u65B0\u8865\u6876\u5BF9\u7B2C\u4E8C\u4EFD\u65E0\u62E6\u622A", !bucketBlockerFor(state, NEW_BUCKET_ID, SLIP2_ID));
console.log("\n[2] \u9000\u51FA / \u9501\u5C4F\u540E\u6062\u590D\uFF0C\u7B2C\u4E00\u4EFD 15 \u514B\u4E0D\u91CD\u590D");
var r = exitRound(state, T0);
check("\u9000\u51FA\u6210\u529F", r.ok);
eq("session.exited", state.session.exited, true);
r = resumeRound(state, T0);
check("\u6062\u590D\u6210\u529F", r.ok);
eq("\u6062\u590D\u540E session.exited", state.session.exited, false);
eq("\u6062\u590D\u540E\u7B2C\u4E00\u4EFD\u4ECD\u4E3A 15", s1.appliedGrams, 15);
var reapplyS1 = applyFertilizer(state, SLIP1_ID, 15, T0);
check("\u76F4\u63A5\u518D\u65BD\u7B2C\u4E00\u4EFD\u88AB\u62D2\u7EDD", !reapplyS1.ok && /不会再施/.test(reapplyS1.message), reapplyS1.message);
eq("\u88AB\u62D2\u540E\u7B2C\u4E00\u4EFD\u4ECD 15", s1.appliedGrams, 15);
console.log("\n[3] \u7533\u8BF7\u7B2C\u4E8C\u4EFD");
r = requestSecondSlip(state, T0);
check("\u7533\u8BF7\u7B2C\u4E8C\u4EFD\u6210\u529F", r.ok, r.message);
eq("S2 \u72B6\u6001 = \u5DF2\u7B7E\u53D1", s2.status, "\u5DF2\u7B7E\u53D1");
r = requestSecondSlip(state, T0);
check("\u91CD\u590D\u7533\u8BF7\u5E42\u7B49", r.ok && /无需重复申请/.test(r.message));
console.log("\n[4] \u5B88\u536B\uFF1A\u524D\u73ED\u51ED\u6761\u672A\u67E5\u6E05\u65F6\u65E7\u6876\u4F59\u989D\u4E0D\u5F97\u53D1\u7ED9\u7B2C\u4E8C\u4EFD");
var oldAttempt = claimWater(state, { slipId: SLIP2_ID, bucketId: OLD_BUCKET_ID, liters: 2, at: T0 });
check("\u4ECE\u539F\u6876\u9886\u7B2C\u4E8C\u4EFD\u88AB\u62D2\u7EDD", !oldAttempt.ok && /不得将旧桶余额再次发给下一份/.test(oldAttempt.message), oldAttempt.message);
eq("\u62D2\u7EDD\u540E\u539F\u6876\u4F59\u989D\u4E0D\u53D8 4", bucketBalance(state, OLD_BUCKET_ID), 4);
eq("\u62D2\u7EDD\u540E\u65B0\u6876\u4F59\u989D\u4E0D\u53D8 3", bucketBalance(state, NEW_BUCKET_ID), 3);
eq("\u62D2\u7EDD\u540E\u5B9E\u9886\u8BB0\u5F55\u4ECD\u53EA\u6709 S1 \u4E00\u7B14", state.claims.length, 1);
console.log("\n[5] \u7B2C\u4E8C\u4EFD\u4ECE\u65B0\u8865\u7684 3 \u5347\u6876\u5408\u6CD5\u9886\u6C34\uFF08\u8BD5\u9886 2 \u5347\uFF09");
var claimRes = claimWater(state, { slipId: SLIP2_ID, bucketId: NEW_BUCKET_ID, liters: 2, at: T0 });
check("\u65B0\u6876\u9886\u6C34\u6210\u529F", claimRes.ok, claimRes.message);
eq("\u65B0\u6876\u4F59\u989D 3 - 2 = 1", bucketBalance(state, NEW_BUCKET_ID), 1);
eq("\u539F\u6876\u4F59\u989D\u4E0D\u53D7\u5F71\u54CD\u4ECD\u4E3A 4", bucketBalance(state, OLD_BUCKET_ID), 4);
var s2Claim = state.claims.find((c) => c.slipId === SLIP2_ID);
eq(
  "S2 \u5B9E\u9886\u8BB0\u5F55\u5F52\u5C5E\u65B0\u6876\u30012 \u5347",
  [s2Claim.id, s2Claim.bucketId, s2Claim.liters, s2Claim.status],
  ["CLM-N4-S2-01", NEW_BUCKET_ID, 2, "\u5DF2\u9886\u5F85\u6838\u9500"]
);
check("S2 \u9886\u6C34\u540E\u65B0\u6876\u5B58\u5728\u672C\u51ED\u6761\u5F85\u6838\u9500\uFF08\u4E0D\u62E6\u81EA\u5DF1\uFF09", !bucketBlockerFor(state, NEW_BUCKET_ID, SLIP2_ID));
var overClaim = claimWater(state, { slipId: SLIP2_ID, bucketId: NEW_BUCKET_ID, liters: 99, at: T0 });
check("\u8D85\u989D\u9886\u6C34\u88AB\u62D2\u7EDD", !overClaim.ok);
eq("\u8D85\u989D\u62D2\u7EDD\u540E\u65B0\u6876\u4ECD 1", bucketBalance(state, NEW_BUCKET_ID), 1);
console.log("\n[6] \u7B2C\u4E8C\u4EFD\u65BD\u80A5\u5C01\u9876\u89C4\u5219\uFF08\u7D2F\u8BA1 \u2264 40\uFF09");
var overFert = applyFertilizer(state, SLIP2_ID, 30, T0);
check("\u7B2C\u4E8C\u4EFD\u7533\u8BF7 30 \u514B\u88AB\u62D2\u7EDD\uFF08\u4E0A\u9650 25/\u5168\u8F6E 40\uFF09", !overFert.ok && /超过|最多可施/.test(overFert.message), overFert.message);
eq("\u62D2\u7EDD\u540E S2 \u4ECD 0", s2.appliedGrams, 0);
var fert1 = applyFertilizer(state, SLIP2_ID, 10, T0);
check("\u5148\u4FDD\u5B58 10 \u514B\u6210\u529F", fert1.ok, fert1.message);
eq("S2 \u7D2F\u8BA1 10\u3001\u5168\u8F6E 25\u3001\u5269\u4F59 15", [s2.appliedGrams, planAppliedGrams(state), planRemainingGrams(state)], [10, 25, 15]);
var fert2 = applyFertilizer(state, SLIP2_ID, 15, T0);
check("\u518D\u4FDD\u5B58 15 \u514B\u6210\u529F\uFF08\u51D1\u6EE1 25\uFF09", fert2.ok, fert2.message);
eq("S2 \u7D2F\u8BA1 25 \u4E14\u5B8C\u6210", [s2.appliedGrams, s2.status], [25, "\u5DF2\u5B8C\u6210"]);
eq("\u5168\u8F6E\u7D2F\u8BA1 40\u3001\u5269\u4F59 0", [planAppliedGrams(state), planRemainingGrams(state)], [40, 0]);
var extraFert = applyFertilizer(state, SLIP2_ID, 0.1, T0);
check("\u6EE1\u989D\u540E\u518D\u65BD\u88AB\u62D2\u7EDD", !extraFert.ok);
console.log("\n[7] \u4E0A\u4F20\u7B2C\u4E00\u7B14 2 \u5347\u56DE\u6267\u5E76\u6838\u9500\uFF08\u5173\u952E\u5BF9\u8D26\uFF09");
var oldBalBefore = bucketBalance(state, OLD_BUCKET_ID);
var newBalBefore = bucketBalance(state, NEW_BUCKET_ID);
var ledgerCountBefore = state.ledger.length;
var ingest = ingestDeviceReceipts(state, device, T0);
check("\u4E0A\u4F20\u6210\u529F", ingest.ok, ingest.message);
eq("\u5BFC\u5165 1 \u7B14", ingest.data.imported.length, 1);
eq("\u751F\u6210 1 \u6761\u6838\u9500\u8BB0\u5F55", ingest.data.writeoffs.length, 1);
var wo = ingest.data.writeoffs[0];
eq(
  "\u6838\u9500\u94FE RC-N4-S1-01 \u2194 CLM-N4-S1-01",
  [wo.receiptId, wo.claimId, wo.bucketId, wo.claimedLiters, wo.actualLiters],
  ["RC-N4-S1-01", "CLM-N4-S1-01", OLD_BUCKET_ID, 2, 2]
);
eq("S1 \u5B9E\u9886\u72B6\u6001 = \u5DF2\u6838\u9500", state.claims[0].status, "\u5DF2\u6838\u9500");
eq("S1 \u51ED\u6761\u6C34\u72B6\u6001 = \u56DE\u6267\u5DF2\u6838\u9500", s1.waterState, "\u56DE\u6267\u5DF2\u6838\u9500");
eq("\u4E0A\u4F20\u540E\u539F\u6876\u4F59\u989D\u6CA1\u6709\u591A\u51FA\uFF08\u4ECD\u4E3A 4\uFF09", bucketBalance(state, OLD_BUCKET_ID), oldBalBefore);
eq("\u4E0A\u4F20\u540E\u65B0\u6876\u4F59\u989D\u6CA1\u6709\u88AB\u6263\uFF08\u4ECD\u4E3A 1\uFF09", bucketBalance(state, NEW_BUCKET_ID), newBalBefore);
eq("\u53F0\u8D26\u4E8B\u4EF6\u6570\u4E0D\u589E\u52A0\uFF08\u6838\u9500\u4E0D\u5199\u6876\u6D41\u6C34\uFF09", state.ledger.length, ledgerCountBefore);
eq(
  "\u6D47\u6C34\u65E5\u5FD7\u89C4\u683C 1 \u6761\u4E14\u5173\u8054 PZ-N4-01 / 2 \u5347",
  [ingest.data.waterLogs[0].slipCode, ingest.data.waterLogs[0].liters, ingest.data.waterLogs[0].linkKey],
  ["PZ-N4-01", 2, "round-water-RC-N4-S1-01"]
);
check("\u539F\u6876\u51BB\u7ED3\u89E3\u9664\uFF08S1 \u5DF2\u6838\u9500\uFF09", !bucketBlockerFor(state, OLD_BUCKET_ID, SLIP2_ID));
check("S2 \u5B9E\u9886\u8BB0\u5F55\u4ECD\u5F85\u6838\u9500\u4E14\u672A\u88AB S1 \u56DE\u6267\u6539\u52A8", s2Claim.status === "\u5DF2\u9886\u5F85\u6838\u9500" && s2Claim.receiptId === void 0);
console.log("\n[8] \u91CD\u9001\u4E0E\u518D\u6B21\u540C\u6B65\uFF1A\u5E42\u7B49\uFF0C\u4E0D\u91CD\u590D\u5165\u8D26/\u6838\u9500/\u6263\u6876");
var resend = resendReceipt(state, "RC-N4-S1-01", T0);
check("\u91CD\u9001\u6210\u529F", resend.ok, resend.message);
eq("\u56DE\u6267\u4ECD\u53EA\u6709 1 \u7B14", state.receipts.length, 1);
eq("\u6838\u9500\u4ECD\u53EA\u6709 1 \u6761", state.writeoffs.length, 1);
eq("\u5B9E\u9886\u4ECD\u53EA\u6709 2 \u6761", state.claims.length, 2);
eq("\u91CD\u9001\u540E\u53F0\u8D26\u4E8B\u4EF6\u6570\u4E0D\u53D8", state.ledger.length, ledgerCountBefore);
eq("\u91CD\u9001\u540E\u539F\u6876\u4ECD 4", bucketBalance(state, OLD_BUCKET_ID), 4);
eq("\u91CD\u9001\u540E\u65B0\u6876\u4ECD 1", bucketBalance(state, NEW_BUCKET_ID), 1);
var ingestAgain = ingestDeviceReceipts(state, device, T0);
eq("\u518D\u6B21\u540C\u6B65\uFF1A\u5BFC\u5165 0\u3001\u8DF3\u8FC7 1", [ingestAgain.data.imported.length, ingestAgain.data.skipped.length], [0, 1]);
eq("\u518D\u6B21\u540C\u6B65\u540E\u56DE\u6267/\u6838\u9500\u6570\u91CF\u4E0D\u53D8", [state.receipts.length, state.writeoffs.length], [1, 1]);
eq("\u518D\u6B21\u540C\u6B65\u540E\u6876\u4F59\u989D\u4E0D\u53D8", [bucketBalance(state, OLD_BUCKET_ID), bucketBalance(state, NEW_BUCKET_ID)], [4, 1]);
console.log("\n[9] \u5237\u65B0\u6301\u4E45\u5316\u7B49\u4EF7\u6027\uFF08JSON \u5F80\u8FD4\u540E\u6240\u6709\u7ED3\u8BBA\u4E0D\u53D8\uFF09");
var restored = JSON.parse(JSON.stringify(state));
eq("\u5237\u65B0\u540E S1 15/S2 25/\u603B 40", [restored.slips[0].appliedGrams, restored.slips[1].appliedGrams, planAppliedGrams(restored)], [15, 25, 40]);
eq("\u5237\u65B0\u540E\u6876\u4F59\u989D [\u539F4, \u65B01]", [bucketBalance(restored, OLD_BUCKET_ID), bucketBalance(restored, NEW_BUCKET_ID)], [4, 1]);
eq("\u5237\u65B0\u540E\u6838\u9500\u94FE\u4FDD\u7559", [restored.writeoffs.length, restored.claims[0].status, restored.receipts[0].id], [1, "\u5DF2\u6838\u9500", "RC-N4-S1-01"]);
console.log("\n[10] \u53CD\u4F8B\uFF1A\u524D\u73ED\u51ED\u6761\u4EA4\u51FA\u4F46\u56DE\u6267\u7F3A\u5931\u7684\u53E6\u4E00\u79CD\u521D\u59CB\u6001\u4E5F\u5FC5\u987B\u62E6\u622A\u65E7\u6876");
var fresh = createSeedRound();
requestSecondSlip(fresh, T0);
var blocked = claimWater(fresh, { slipId: SLIP2_ID, bucketId: OLD_BUCKET_ID, liters: 1, at: T0 });
check("\u5F85\u67E5\u72B6\u6001\u4E0B\u65E7\u6876 1 \u5347\u4E5F\u4E0D\u80FD\u53D1\u7ED9 S2", !blocked.ok);
check("\u62E6\u622A\u4FE1\u606F\u70B9\u660E\u4E0D\u5F97\u5C06\u65E7\u6876\u4F59\u989D\u518D\u6B21\u53D1\u7ED9\u4E0B\u4E00\u4EFD", /不得将旧桶余额再次发给下一份/.test(blocked.message));
console.log(`
${failures === 0 ? "\u2705 \u5168\u90E8\u9886\u57DF\u65AD\u8A00\u901A\u8FC7" : `\u274C ${failures} \u6761\u65AD\u8A00\u5931\u8D25`}`);
process.exit(failures === 0 ? 0 : 1);

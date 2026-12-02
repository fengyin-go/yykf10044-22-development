/* 纯领域逻辑演练：按任务规定的顺序核对 N4 分次施肥场景的全部硬约束。 */
import {
  createSeedRound,
  createSeedDevice,
  exitRound,
  resumeRound,
  requestSecondSlip,
  applyFertilizer,
  claimWater,
  ingestDeviceReceipts,
  resendReceipt,
  bucketBalance,
  planAppliedGrams,
  planRemainingGrams,
  bucketBlockerFor,
  SLIP1_ID,
  SLIP2_ID,
  OLD_BUCKET_ID,
  NEW_BUCKET_ID,
} from '/workspace/frontend/src/domain/fertilizer-round.ts'

let failures = 0
function check(name: string, cond: boolean, extra = '') {
  if (cond) {
    console.log(`  ✓ ${name}`)
  } else {
    failures += 1
    console.error(`  ✗ ${name} ${extra}`)
  }
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`)
}

const T0 = '2026-12-02 09:00:00'
let state = createSeedRound()
let device = createSeedDevice()

console.log('\n[1] 初始场景与任务数字对齐')
const s1 = state.slips.find((s) => s.id === SLIP1_ID)!
const s2 = state.slips.find((s) => s.id === SLIP2_ID)!
eq('N4 计划 40 克', state.plan.plannedGrams, 40)
eq('第一份已施 15 克并锁定', [s1.appliedGrams, s1.locked, s1.status], [15, true, '已完成'])
eq('第二份待申请、计划 25 克', [s2.plannedGrams, s2.appliedGrams, s2.status], [25, 0, '待申请'])
eq('全轮已施 15 / 剩余 25', [planAppliedGrams(state), planRemainingGrams(state)], [15, 25])
eq('原桶 B-OLD 台账余额 = 6 期初 - 2 实领 = 4', bucketBalance(state, OLD_BUCKET_ID), 4)
eq('新补桶 B-NEW 余额 = 3', bucketBalance(state, NEW_BUCKET_ID), 3)
eq('S1 实领记录存在且待核销', [state.claims[0].id, state.claims[0].bucketId, state.claims[0].liters, state.claims[0].status],
  ['CLM-N4-S1-01', OLD_BUCKET_ID, 2, '已领待核销'])
eq('施肥手机账面尚无已上传回执', state.receipts.length, 0)
eq('浇水员手机离线队列有第一笔 2 升', [device.receipts[0].id, device.receipts[0].liters, device.receipts[0].status],
  ['RC-N4-S1-01', 2, '离线待传'])
check('原桶对第二份构成待核冻结拦截', !!bucketBlockerFor(state, OLD_BUCKET_ID, SLIP2_ID))
check('新补桶对第二份无拦截', !bucketBlockerFor(state, NEW_BUCKET_ID, SLIP2_ID))

console.log('\n[2] 退出 / 锁屏后恢复，第一份 15 克不重复')
let r = exitRound(state, T0)
check('退出成功', r.ok)
eq('session.exited', state.session.exited, true)
r = resumeRound(state, T0)
check('恢复成功', r.ok)
eq('恢复后 session.exited', state.session.exited, false)
eq('恢复后第一份仍为 15', s1.appliedGrams, 15)
const reapplyS1 = applyFertilizer(state, SLIP1_ID, 15, T0)
check('直接再施第一份被拒绝', !reapplyS1.ok && /不会再施/.test(reapplyS1.message), reapplyS1.message)
eq('被拒后第一份仍 15', s1.appliedGrams, 15)

console.log('\n[3] 申请第二份')
r = requestSecondSlip(state, T0)
check('申请第二份成功', r.ok, r.message)
eq('S2 状态 = 已签发', s2.status, '已签发')
r = requestSecondSlip(state, T0)
check('重复申请幂等', r.ok && /无需重复申请/.test(r.message))

console.log('\n[4] 守卫：前班凭条未查清时旧桶余额不得发给第二份')
const oldAttempt = claimWater(state, { slipId: SLIP2_ID, bucketId: OLD_BUCKET_ID, liters: 2, at: T0 })
check('从原桶领第二份被拒绝', !oldAttempt.ok && /不得将旧桶余额再次发给下一份/.test(oldAttempt.message), oldAttempt.message)
eq('拒绝后原桶余额不变 4', bucketBalance(state, OLD_BUCKET_ID), 4)
eq('拒绝后新桶余额不变 3', bucketBalance(state, NEW_BUCKET_ID), 3)
eq('拒绝后实领记录仍只有 S1 一笔', state.claims.length, 1)

console.log('\n[5] 第二份从新补的 3 升桶合法领水（试领 2 升）')
const claimRes = claimWater(state, { slipId: SLIP2_ID, bucketId: NEW_BUCKET_ID, liters: 2, at: T0 })
check('新桶领水成功', claimRes.ok, claimRes.message)
eq('新桶余额 3 - 2 = 1', bucketBalance(state, NEW_BUCKET_ID), 1)
eq('原桶余额不受影响仍为 4', bucketBalance(state, OLD_BUCKET_ID), 4)
const s2Claim = state.claims.find((c) => c.slipId === SLIP2_ID)!
eq('S2 实领记录归属新桶、2 升', [s2Claim.id, s2Claim.bucketId, s2Claim.liters, s2Claim.status],
  ['CLM-N4-S2-01', NEW_BUCKET_ID, 2, '已领待核销'])
check('S2 领水后新桶存在本凭条待核销（不拦自己）', !bucketBlockerFor(state, NEW_BUCKET_ID, SLIP2_ID))
const overClaim = claimWater(state, { slipId: SLIP2_ID, bucketId: NEW_BUCKET_ID, liters: 99, at: T0 })
check('超额领水被拒绝', !overClaim.ok)
eq('超额拒绝后新桶仍 1', bucketBalance(state, NEW_BUCKET_ID), 1)

console.log('\n[6] 第二份施肥封顶规则（累计 ≤ 40）')
const overFert = applyFertilizer(state, SLIP2_ID, 30, T0)
check('第二份申请 30 克被拒绝（上限 25/全轮 40）', !overFert.ok && /超过|最多可施/.test(overFert.message), overFert.message)
eq('拒绝后 S2 仍 0', s2.appliedGrams, 0)
const fert1 = applyFertilizer(state, SLIP2_ID, 10, T0)
check('先保存 10 克成功', fert1.ok, fert1.message)
eq('S2 累计 10、全轮 25、剩余 15', [s2.appliedGrams, planAppliedGrams(state), planRemainingGrams(state)], [10, 25, 15])
const fert2 = applyFertilizer(state, SLIP2_ID, 15, T0)
check('再保存 15 克成功（凑满 25）', fert2.ok, fert2.message)
eq('S2 累计 25 且完成', [s2.appliedGrams, s2.status], [25, '已完成'])
eq('全轮累计 40、剩余 0', [planAppliedGrams(state), planRemainingGrams(state)], [40, 0])
const extraFert = applyFertilizer(state, SLIP2_ID, 0.1, T0)
check('满额后再施被拒绝', !extraFert.ok)

console.log('\n[7] 上传第一笔 2 升回执并核销（关键对账）')
const oldBalBefore = bucketBalance(state, OLD_BUCKET_ID)
const newBalBefore = bucketBalance(state, NEW_BUCKET_ID)
const ledgerCountBefore = state.ledger.length
const ingest = ingestDeviceReceipts(state, device, T0)
check('上传成功', ingest.ok, ingest.message)
eq('导入 1 笔', ingest.data!.imported.length, 1)
eq('生成 1 条核销记录', ingest.data!.writeoffs.length, 1)
const wo = ingest.data!.writeoffs[0]
eq('核销链 RC-N4-S1-01 ↔ CLM-N4-S1-01', [wo.receiptId, wo.claimId, wo.bucketId, wo.claimedLiters, wo.actualLiters],
  ['RC-N4-S1-01', 'CLM-N4-S1-01', OLD_BUCKET_ID, 2, 2])
eq('S1 实领状态 = 已核销', state.claims[0].status, '已核销')
eq('S1 凭条水状态 = 回执已核销', s1.waterState, '回执已核销')
eq('上传后原桶余额没有多出（仍为 4）', bucketBalance(state, OLD_BUCKET_ID), oldBalBefore)
eq('上传后新桶余额没有被扣（仍为 1）', bucketBalance(state, NEW_BUCKET_ID), newBalBefore)
eq('台账事件数不增加（核销不写桶流水）', state.ledger.length, ledgerCountBefore)
eq('浇水日志规格 1 条且关联 PZ-N4-01 / 2 升', [ingest.data!.waterLogs[0].slipCode, ingest.data!.waterLogs[0].liters, ingest.data!.waterLogs[0].linkKey],
  ['PZ-N4-01', 2, 'round-water-RC-N4-S1-01'])
check('原桶冻结解除（S1 已核销）', !bucketBlockerFor(state, OLD_BUCKET_ID, SLIP2_ID))
check('S2 实领记录仍待核销且未被 S1 回执改动', s2Claim.status === '已领待核销' && s2Claim.receiptId === undefined)

console.log('\n[8] 重送与再次同步：幂等，不重复入账/核销/扣桶')
const resend = resendReceipt(state, 'RC-N4-S1-01', T0)
check('重送成功', resend.ok, resend.message)
eq('回执仍只有 1 笔', state.receipts.length, 1)
eq('核销仍只有 1 条', state.writeoffs.length, 1)
eq('实领仍只有 2 条', state.claims.length, 2)
eq('重送后台账事件数不变', state.ledger.length, ledgerCountBefore)
eq('重送后原桶仍 4', bucketBalance(state, OLD_BUCKET_ID), 4)
eq('重送后新桶仍 1', bucketBalance(state, NEW_BUCKET_ID), 1)
const ingestAgain = ingestDeviceReceipts(state, device, T0)
eq('再次同步：导入 0、跳过 1', [ingestAgain.data!.imported.length, ingestAgain.data!.skipped.length], [0, 1])
eq('再次同步后回执/核销数量不变', [state.receipts.length, state.writeoffs.length], [1, 1])
eq('再次同步后桶余额不变', [bucketBalance(state, OLD_BUCKET_ID), bucketBalance(state, NEW_BUCKET_ID)], [4, 1])

console.log('\n[9] 刷新持久化等价性（JSON 往返后所有结论不变）')
const restored = JSON.parse(JSON.stringify(state)) as typeof state
eq('刷新后 S1 15/S2 25/总 40', [restored.slips[0].appliedGrams, restored.slips[1].appliedGrams, planAppliedGrams(restored)], [15, 25, 40])
eq('刷新后桶余额 [原4, 新1]', [bucketBalance(restored, OLD_BUCKET_ID), bucketBalance(restored, NEW_BUCKET_ID)], [4, 1])
eq('刷新后核销链保留', [restored.writeoffs.length, restored.claims[0].status, restored.receipts[0].id], [1, '已核销', 'RC-N4-S1-01'])

console.log('\n[10] 反例：前班凭条交出但回执缺失的另一种初始态也必须拦截旧桶')
const fresh = createSeedRound()
// 模拟「凭条已交出但无法查清是否用过」：把 S1 实领保持待核销（种子即是），S2 已签发
requestSecondSlip(fresh, T0)
const blocked = claimWater(fresh, { slipId: SLIP2_ID, bucketId: OLD_BUCKET_ID, liters: 1, at: T0 })
check('待查状态下旧桶 1 升也不能发给 S2', !blocked.ok)
// 即使旧桶账面有余额（6-2=4），拦截先于余额校验
check('拦截信息点明不得将旧桶余额再次发给下一份', /不得将旧桶余额再次发给下一份/.test(blocked.message))

console.log(`\n${failures === 0 ? '✅ 全部领域断言通过' : `❌ ${failures} 条断言失败`}`)
process.exit(failures === 0 ? 0 : 1)

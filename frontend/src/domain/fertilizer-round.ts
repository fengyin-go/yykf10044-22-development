/**
 * 分次施肥续作领域模型（N4 轮次）。
 *
 * 核心业务对象：
 * - FertilizerPlan 施肥计划：N4 计划 40 克，拆成若干「本轮分次施肥凭条」。
 * - FertilizerSlip 分次施肥凭条：第一份前班已施 15 克并锁定保存；第二份接班人续作，
 *   累计不得超过计划上限 40 克（第二份最多 25 克）。
 * - Bucket 储水桶 + BucketLedgerEvent 桶台账：补入 / 领出只追加事件，余额由事件求和，
 *   哪一桶给了哪一份凭条都有实领记录（WaterClaim）。
 * - WaterClaim 实领记录：在「领水」现场生成，表示水已从桶里交付，立即扣减桶可用量。
 * - UsageReceipt 实际出水回执：浇水员在另一部手机离线写下的实际用量，上传后才进入施肥手机
 *   账面，用于与实领记录分别核销；迟到补传 / 重送幂等，绝不回补桶余额、不重复核销。
 *
 * 本文件不依赖 Vue / localStorage，所有流转都是对状态草稿的纯函数式改写，便于离线单测。
 */

export const ROUND_STORAGE_KEY = 'nursery-marker:fertilizer-round:v1'
export const DEVICE_STORAGE_KEY = 'nursery-marker:waterer-device:v1'

export const ROUND_PLAN_ID = 'N4'
export const PLAN_TOTAL_GRAMS = 40
export const SLIP1_ID = 'N4-S1'
export const SLIP2_ID = 'N4-S2'
export const SLIP1_PLANNED_GRAMS = 15
export const SLIP2_PLANNED_GRAMS = 25
export const SLIP1_ACTUAL_LITERS = 2
export const OLD_BUCKET_ID = 'B-OLD'
export const NEW_BUCKET_ID = 'B-NEW'
export const OLD_BUCKET_OPENING_LITERS = 6
export const NEW_BUCKET_REFILL_LITERS = 3
export const WATERER_DEVICE_ID = 'PHONE-WATER-02'

export type SlipStatus = '待申请' | '已签发' | '施肥中' | '已完成'
export type ClaimStatus = '已领待核销' | '已核销'
export type ReceiptStatus = '离线待传' | '已上传'
export type LedgerEventType = '期初结存' | '补入' | '领出'

export interface FertilizerApplication {
  id: string
  grams: number
  at: string
  operator: string
  note?: string
}

export interface FertilizerSlip {
  id: string
  /** 凭条编号，例如 PZ-N4-01 */
  code: string
  planId: string
  seq: number
  title: string
  plannedGrams: number
  /** 已保存的实际施肥累计克数 */
  appliedGrams: number
  applications: FertilizerApplication[]
  status: SlipStatus
  /** 已办完并保存的第一份锁定，禁止再次施入 */
  locked: boolean
  operator: string
  shift: string
  appliedAt?: string
  /** 凭条是否已交给浇水员 */
  handedOver: boolean
  handedAt?: string
  /** 水侧状态：待申请 / 待领水 / 已领水待回执 / 回执已核销 */
  waterState: string
  handoverNote: string
}

export interface Bucket {
  id: string
  code: string
  name: string
  kind: '原桶' | '新补桶'
  note: string
}

export interface BucketLedgerEvent {
  id: string
  at: string
  bucketId: string
  type: LedgerEventType
  /** 带符号变动量：补入为正、领出为负 */
  delta: number
  /** 事件本身的升数（绝对值展示用） */
  liters: number
  slipId?: string
  claimId?: string
  receiptId?: string
  memo: string
}

export interface WaterClaim {
  id: string
  slipId: string
  bucketId: string
  /** 现场领水（交付）升数 */
  liters: number
  claimedAt: string
  operator: string
  status: ClaimStatus
  receiptId?: string
  writeoffAt?: string
  note?: string
}

export interface UsageReceipt {
  id: string
  slipId: string
  slipCode?: string
  /** 回执登记的出水桶（离线端凭条上记录的水源） */
  bucketId?: string
  /** 实际浇完用量（升） */
  liters: number
  recordedAt: string
  deviceId: string
  operator: string
  status: ReceiptStatus
  uploadedAt?: string
  note?: string
}

export interface WriteoffRecord {
  id: string
  receiptId: string
  claimId: string
  slipId: string
  bucketId: string
  claimedLiters: number
  actualLiters: number
  variance: number
  at: string
}

export interface RoundLogEntry {
  id: string
  at: string
  kind: '计划' | '施肥' | '凭条' | '领水' | '回执' | '核销' | '会话' | '重置'
  text: string
}

export interface RoundSession {
  /** true 表示技术员已点退出/锁屏，需要恢复后才能继续操作 */
  exited: boolean
  exitedAt?: string
  resumedAt?: string
}

export interface RoundState {
  version: number
  plan: {
    id: string
    title: string
    target: string
    material: string
    plannedGrams: number
    createdAt: string
  }
  slips: FertilizerSlip[]
  buckets: Bucket[]
  ledger: BucketLedgerEvent[]
  claims: WaterClaim[]
  /** 已上传到施肥手机账面的回执（幂等去重以 id 为准） */
  receipts: UsageReceipt[]
  writeoffs: WriteoffRecord[]
  logs: RoundLogEntry[]
  session: RoundSession
  seq: number
}

export interface DeviceEvent {
  id: string
  at: string
  type: string
  text: string
}

export interface WatererDeviceState {
  deviceId: string
  deviceName: string
  operator: string
  updatedAt: string
  /** 这台手机持有的本轮凭条 */
  heldSlipIds: string[]
  receipts: UsageReceipt[]
  events: DeviceEvent[]
}

export interface RoundResult<T = unknown> {
  ok: boolean
  message: string
  data?: T
}

export interface WaterLogSpec {
  linkKey: string
  date: string
  liters: number
  method: string
  source: string
  regNo: string
  operator: string
  note: string
  slipCode: string
}

export interface IngestData {
  imported: UsageReceipt[]
  skipped: { id: string; reason: string }[]
  writeoffs: WriteoffRecord[]
  waterLogs: WaterLogSpec[]
  message: string
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function slipById(state: RoundState, slipId: string): FertilizerSlip | undefined {
  return state.slips.find((item) => item.id === slipId)
}

export function bucketById(state: RoundState, bucketId: string): Bucket | undefined {
  return state.buckets.find((item) => item.id === bucketId)
}

/** 桶可用量 = 台账事件带符号求和；领出在领水当时就扣减。 */
export function bucketBalance(state: RoundState, bucketId: string): number {
  return round2(
    state.ledger
      .filter((event) => event.bucketId === bucketId)
      .reduce((sum, event) => sum + event.delta, 0),
  )
}

export function planAppliedGrams(state: RoundState): number {
  return round2(state.slips.reduce((sum, slip) => sum + slip.appliedGrams, 0))
}

export function planRemainingGrams(state: RoundState): number {
  return round2(state.plan.plannedGrams - planAppliedGrams(state))
}

/**
 * 桶是否能发给目标凭条：若该桶上存在「别的凭条」尚未核销的实领记录
 * （前班凭条已交出、用水回执还没查清），旧桶余额冻结，不得再次发给下一份。
 */
export function bucketBlockerFor(
  state: RoundState,
  bucketId: string,
  targetSlipId: string,
): WaterClaim | undefined {
  return state.claims.find(
    (claim) =>
      claim.bucketId === bucketId &&
      claim.slipId !== targetSlipId &&
      claim.status === '已领待核销',
  )
}

export function nextId(state: RoundState, prefix: string): string {
  state.seq += 1
  return `${prefix}-${String(state.seq).padStart(3, '0')}`
}

function addLog(
  state: RoundState,
  kind: RoundLogEntry['kind'],
  text: string,
  at: string,
): void {
  state.logs.push({ id: nextId(state, 'LOG'), at, kind, text })
}

/** 首次打开时的确定性演练场景：与任务描述逐数对齐。 */
export function createSeedRound(at = '2026-12-02 09:00:00'): RoundState {
  const state: RoundState = {
    version: 1,
    plan: {
      id: ROUND_PLAN_ID,
      title: 'N4 轮次分次施肥计划',
      target: 'N4 号苗床',
      material: '缓释复合肥',
      plannedGrams: PLAN_TOTAL_GRAMS,
      createdAt: '2026-12-02 07:50:00',
    },
    slips: [
      {
        id: SLIP1_ID,
        code: 'PZ-N4-01',
        planId: ROUND_PLAN_ID,
        seq: 1,
        title: '第一份凭条（前一班）',
        plannedGrams: SLIP1_PLANNED_GRAMS,
        appliedGrams: SLIP1_PLANNED_GRAMS,
        applications: [
          {
            id: 'FA-N4-S1-01',
            grams: SLIP1_PLANNED_GRAMS,
            at: '2026-12-02 08:12:00',
            operator: '前班技术员',
            note: '前一班已施 15 克并保存，刷新/退出后不得重复施入',
          },
        ],
        status: '已完成',
        locked: true,
        operator: '前班技术员',
        shift: '前一班',
        appliedAt: '2026-12-02 08:12:00',
        handedOver: true,
        handedAt: '2026-12-02 08:20:00',
        waterState: '已领水待回执',
        handoverNote: '第一份 15 克已施完保存；凭条已交浇水员，现场从原桶实领 2 升，实际出水回执在浇水员手机离线保存、尚未上传核销。',
      },
      {
        id: SLIP2_ID,
        code: 'PZ-N4-02',
        planId: ROUND_PLAN_ID,
        seq: 2,
        title: '第二份凭条（接班人）',
        plannedGrams: SLIP2_PLANNED_GRAMS,
        appliedGrams: 0,
        applications: [],
        status: '待申请',
        locked: false,
        operator: '接班人',
        shift: '接班人',
        handedOver: false,
        waterState: '待申请',
        handoverNote: 'N4 计划 40 克，第一份已施 15 克，余下 25 克由接班人申请第二份续作。',
      },
    ],
    buckets: [
      {
        id: OLD_BUCKET_ID,
        code: 'TONG-01',
        name: '储水桶（原桶）',
        kind: '原桶',
        note: '前一班使用的旧桶，第一份凭条的 2 升实领已记在该桶台账。',
      },
      {
        id: NEW_BUCKET_ID,
        code: 'TONG-02',
        name: '储水桶（新补）',
        kind: '新补桶',
        note: '2026-12-02 08:50 刚补入 3 升，专供接班人第二份合法接续领水。',
      },
    ],
    ledger: [
      {
        id: 'LE-SEED-OLD-OPEN',
        at: '2026-12-02 07:55:00',
        bucketId: OLD_BUCKET_ID,
        type: '期初结存',
        delta: OLD_BUCKET_OPENING_LITERS,
        liters: OLD_BUCKET_OPENING_LITERS,
        memo: '原桶期初结存 6 升',
      },
      {
        id: 'LE-CLM-N4-S1-01',
        at: '2026-12-02 08:20:00',
        bucketId: OLD_BUCKET_ID,
        type: '领出',
        delta: -SLIP1_ACTUAL_LITERS,
        liters: SLIP1_ACTUAL_LITERS,
        slipId: SLIP1_ID,
        claimId: 'CLM-N4-S1-01',
        memo: '凭第一份分次施肥凭条 PZ-N4-01 现场领水 2 升（实领记录 CLM-N4-S1-01）',
      },
      {
        id: 'LE-SEED-NEW-REFILL',
        at: '2026-12-02 08:50:00',
        bucketId: NEW_BUCKET_ID,
        type: '补入',
        delta: NEW_BUCKET_REFILL_LITERS,
        liters: NEW_BUCKET_REFILL_LITERS,
        memo: '储水桶刚补了 3 升（新补桶 TONG-02）',
      },
    ],
    claims: [
      {
        id: 'CLM-N4-S1-01',
        slipId: SLIP1_ID,
        bucketId: OLD_BUCKET_ID,
        liters: SLIP1_ACTUAL_LITERS,
        claimedAt: '2026-12-02 08:20:00',
        operator: '浇水员（前班）',
        status: '已领待核销',
        note: '凭第一份凭条离线打开出水时的现场实领；实际用量 2 升写在浇水员另一部手机，回执未到施肥手机。',
      },
    ],
    receipts: [],
    writeoffs: [],
    logs: [
      { id: 'LOG-SEED-1', at: '2026-12-02 07:50:00', kind: '计划', text: '建立 N4 轮次分次施肥计划，计划总量 40 克，拆为第一份 15 克、第二份 25 克。' },
      { id: 'LOG-SEED-2', at: '2026-12-02 08:12:00', kind: '施肥', text: '前一班完成第一份施肥 15 克并保存（PZ-N4-01），记录锁定。' },
      { id: 'LOG-SEED-3', at: '2026-12-02 08:20:00', kind: '凭条', text: '第一份凭条 PZ-N4-01 交出给浇水员；原桶 B-OLD 登记实领 2 升（CLM-N4-S1-01），等待实际出水回执核销。' },
      { id: 'LOG-SEED-4', at: '2026-12-02 08:50:00', kind: '领水', text: '新补桶 B-NEW 补入 3 升，留给接班人第二份续作领水。' },
    ],
    session: { exited: false },
    seq: 100,
  }
  void at
  return state
}

/** 浇水员另一部手机的离线端初始状态：第一笔 2 升只存在这里。 */
export function createSeedDevice(at = '2026-12-02 08:40:00'): WatererDeviceState {
  return {
    deviceId: WATERER_DEVICE_ID,
    deviceName: '浇水员手机（离线端）',
    operator: '浇水员',
    updatedAt: at,
    heldSlipIds: [SLIP1_ID],
    receipts: [
      {
        id: 'RC-N4-S1-01',
        slipId: SLIP1_ID,
        slipCode: 'PZ-N4-01',
        bucketId: OLD_BUCKET_ID,
        liters: SLIP1_ACTUAL_LITERS,
        recordedAt: at,
        deviceId: WATERER_DEVICE_ID,
        operator: '浇水员',
        status: '离线待传',
        note: '凭第一份凭条离线打开出水，实际用了 2 升并在手机写下用量；施肥手机退出恢复时还看不到这笔记录。',
      },
    ],
    events: [
      { id: 'DEV-E-1', at: '2026-12-02 08:18:00', type: '凭条接收', text: '收到施肥手机交出的本轮第一份凭条 PZ-N4-01（N4-S1，计划 15 克）。' },
      { id: 'DEV-E-2', at: '2026-12-02 08:30:00', type: '离线开阀', text: '凭 PZ-N4-01 离线打开出水，现场从储水桶（原桶 TONG-01）取水。' },
      { id: 'DEV-E-3', at: '2026-12-02 08:40:00', type: '用量登记', text: '实际浇完，用量 2 升，已离线保存在本机待上传。' },
    ],
  }
}

// 失败结果不携带 data，可赋值给任意 RoundResult<T>。
function fail(message: string): RoundResult<never> {
  return { ok: false, message }
}

function ok(message: string): RoundResult {
  return { ok: true, message }
}

/** 接班人申请下一份：把第二份凭条从「待申请」推进到「已签发」。幂等。 */
export function requestSecondSlip(
  state: RoundState,
  at: string,
  operator = '接班人',
): RoundResult<FertilizerSlip> {
  const slip = slipById(state, SLIP2_ID)
  if (!slip) return fail('没有找到 N4 第二份分次施肥凭条')
  if (slip.status !== '待申请') {
    return { ok: true, message: `第二份凭条 ${slip.code} 已申请（当前状态：${slip.status}），无需重复申请`, data: slip }
  }
  slip.status = '已签发'
  slip.operator = operator
  slip.handoverNote = `接班人已申请第二份凭条 ${slip.code}，可从新补桶领水并续施余下 ${slip.plannedGrams} 克。`
  addLog(state, '凭条', `接班人申请下一份：第二份凭条 ${slip.code} 已签发，N4 剩余 ${slip.plannedGrams} 克待施。`, at)
  return { ok: true, message: `已签发第二份凭条 ${slip.code}：N4 计划 40 克，第一份 15 克已保存，本份可续施最多 25 克。`, data: slip }
}

/**
 * 保存一次第二份施肥用量。
 * 硬约束：第一份锁定不可再施；全轮累计不得超过 40 克；单份累计不得超过凭条计划量。
 */
export function applyFertilizer(
  state: RoundState,
  slipId: string,
  gramsInput: number | string,
  at: string,
  operator = '接班人',
  note?: string,
): RoundResult<{ application: FertilizerApplication; slipApplied: number; planApplied: number }> {
  const slip = slipById(state, slipId)
  if (!slip) return fail('没有找到对应的分次施肥凭条')
  if (slip.locked || slipId === SLIP1_ID) {
    return fail(`第一份凭条 ${slip.code} 的 ${slip.appliedGrams} 克已由前一班施完并保存，退出、锁屏或恢复都不会再施一次。`)
  }
  const grams = round2(Number(gramsInput))
  if (!Number.isFinite(grams) || grams <= 0) return fail('请输入大于 0 的施肥克数')
  if (slip.status === '待申请') return fail('请先申请签发第二份凭条，再登记施肥用量')

  const planApplied = planAppliedGrams(state)
  const afterPlan = round2(planApplied + grams)
  if (afterPlan > state.plan.plannedGrams + 1e-9) {
    const overflow = round2(afterPlan - state.plan.plannedGrams)
    return fail(
      `N4 计划上限 ${state.plan.plannedGrams} 克：已施 ${planApplied} 克，本次 ${grams} 克会累计到 ${afterPlan} 克，超出 ${overflow} 克；第二份累计后不得超过 40 克，本次最多可施 ${round2(state.plan.plannedGrams - planApplied)} 克。`,
    )
  }
  const afterSlip = round2(slip.appliedGrams + grams)
  if (afterSlip > slip.plannedGrams + 1e-9) {
    return fail(
      `第二份凭条计划 ${slip.plannedGrams} 克，已累计 ${slip.appliedGrams} 克，本次最多再施 ${round2(slip.plannedGrams - slip.appliedGrams)} 克。`,
    )
  }

  const application: FertilizerApplication = {
    id: `FA-${slip.id}-${String(slip.applications.length + 1).padStart(2, '0')}`,
    grams,
    at,
    operator,
    note: note?.trim() || undefined,
  }
  slip.applications.push(application)
  slip.appliedGrams = afterSlip
  slip.operator = operator
  slip.status = afterSlip >= slip.plannedGrams - 1e-9 ? '已完成' : '施肥中'
  addLog(
    state,
    '施肥',
    `${slip.code} 保存本次施肥 ${grams} 克；本份累计 ${afterSlip}/${slip.plannedGrams} 克；N4 全轮累计 ${planAppliedGrams(state)}/${state.plan.plannedGrams} 克。`,
    at,
  )
  return {
    ok: true,
    message:
      slip.status === '已完成'
        ? `第二份已施满 ${slip.plannedGrams} 克并保存；N4 全轮累计 ${planAppliedGrams(state)} 克，正好达到计划 40 克。`
        : `已保存本次施肥 ${grams} 克；${slip.code} 累计 ${afterSlip}/${slip.plannedGrams} 克，N4 还可施 ${planRemainingGrams(state)} 克。`,
    data: { application, slipApplied: afterSlip, planApplied: planAppliedGrams(state) },
  }
}

/** 退出 / 锁屏：只落会话标记，所有业务记录已在 localStorage。 */
export function exitRound(state: RoundState, at: string): RoundResult {
  if (state.session.exited) return ok('续作已处于退出/锁屏状态，记录均已保存')
  state.session.exited = true
  state.session.exitedAt = at
  addLog(state, '会话', '技术员退出施肥续作（或手机锁屏），剩余施肥与台账保持已保存状态。', at)
  return ok('已退出/锁屏：N4 第一份 15 克与全部台账已保存，重新进入可恢复剩余 25 克。')
}

/** 恢复续作入口。 */
export function resumeRound(state: RoundState, at: string): RoundResult {
  if (!state.session.exited) return ok('已在续作工作台中')
  state.session.exited = false
  state.session.resumedAt = at
  addLog(state, '会话', `技术员从手机续作入口恢复：N4 已施 ${planAppliedGrams(state)}/40 克，剩余 ${planRemainingGrams(state)} 克。`, at)
  return ok(`已恢复 N4 续作：第一份 15 克保持已施，第二份还可施 ${planRemainingGrams(state)} 克。`)
}

export interface ClaimInput {
  slipId: string
  bucketId: string
  liters: number | string
  operator?: string
  at: string
  note?: string
}

/**
 * 领水登记（现场交付）：生成实领记录并立即对桶台账记「领出」。
 * 关键防线：前班凭条已交出但回执未核销时，旧桶上的待核实领会冻结该桶，
 * 不允许把旧桶余额再次发给下一份；下一份只能领新补桶等可用桶。
 */
export function claimWater(state: RoundState, input: ClaimInput): RoundResult<WaterClaim> {
  const slip = slipById(state, input.slipId)
  if (!slip) return fail('没有找到领水对应的分次施肥凭条')
  if (slip.status === '待申请') return fail('第二份凭条尚未申请签发，不能领水')
  const bucket = bucketById(state, input.bucketId)
  if (!bucket) return fail('没有找到对应的储水桶')

  const liters = round2(Number(input.liters))
  if (!Number.isFinite(liters) || liters <= 0) return fail('领水量必须是大于 0 的升数')

  const balance = bucketBalance(state, bucket.id)
  if (liters > balance + 1e-9) {
    return fail(`${bucket.name} 当前可用 ${balance} 升，不足以登记领水 ${liters} 升。`)
  }

  const blocker = bucketBlockerFor(state, bucket.id, slip.id)
  if (blocker) {
    const blockerSlip = slipById(state, blocker.slipId)
    return fail(
      `不能从${bucket.name}向${slip.code}发水：${blockerSlip?.code ?? blocker.slipId}（前班凭条）已交出，` +
        `但 ${blocker.liters} 升实领对应的实际用水回执还没上传、是否用过尚无法查清。` +
        `按交班规则，不得将旧桶余额再次发给下一份（旧桶余额待核冻结）；请改从新补的 3 升桶（${NEW_BUCKET_ID}）领水。`,
    )
  }

  const claimSeq = state.claims.filter((claim) => claim.slipId === slip.id).length + 1
  const claim: WaterClaim = {
    id: `CLM-${slip.id}-${String(claimSeq).padStart(2, '0')}`,
    slipId: slip.id,
    bucketId: bucket.id,
    liters,
    claimedAt: input.at,
    operator: input.operator ?? slip.operator,
    status: '已领待核销',
    note: input.note?.trim() || `凭 ${slip.code} 在${bucket.name}现场领水（实领记录）`,
  }
  state.claims.push(claim)
  state.ledger.push({
    id: `LE-${claim.id}`,
    at: input.at,
    bucketId: bucket.id,
    type: '领出',
    delta: -liters,
    liters,
    slipId: slip.id,
    claimId: claim.id,
    memo: `${slip.code} → ${bucket.name} 实领 ${liters} 升（${claim.id}）`,
  })
  slip.waterState = '已领水待回执'
  addLog(
    state,
    '领水',
    `现场领水登记：${bucket.name} → ${slip.code}，实领 ${liters} 升（${claim.id}）；${bucket.name} 可用余额 ${round2(balance - liters)} 升。`,
    input.at,
  )
  return {
    ok: true,
    message: `已登记实领 ${liters} 升：${bucket.name} 给 ${slip.code}（${claim.id}），桶可用量扣为 ${round2(balance - liters)} 升；该记录是现场交付凭证，实际浇完回执上传后再分别核销。`,
    data: claim,
  }
}

/** 浇水员手机端保存一笔实际用量回执（离线）。 */
export function saveDeviceReceipt(
  device: WatererDeviceState,
  input: { slipId: string; liters: number | string; operator?: string; at: string; note?: string },
): RoundResult<UsageReceipt> {
  const liters = round2(Number(input.liters))
  if (!Number.isFinite(liters) || liters <= 0) return fail('请输入大于 0 的实际用量（升）')
  if (!device.heldSlipIds.includes(input.slipId)) {
    return fail('这台浇水员手机没有持有该凭条，不能登记出水用量')
  }
  const slipCode =
    input.slipId === SLIP1_ID ? 'PZ-N4-01' : input.slipId === SLIP2_ID ? 'PZ-N4-02' : `PZ-${input.slipId}`
  const receipt: UsageReceipt = {
    id: `RC-LOCAL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    slipId: input.slipId,
    slipCode,
    bucketId: input.slipId === SLIP1_ID ? OLD_BUCKET_ID : NEW_BUCKET_ID,
    liters,
    recordedAt: input.at,
    deviceId: device.deviceId,
    operator: input.operator ?? device.operator,
    status: '离线待传',
    note: input.note?.trim() || '离线登记的实际出水用量',
  }
  device.receipts.unshift(receipt)
  device.updatedAt = input.at
  device.events.push({
    id: `DEV-E-${device.events.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
    at: input.at,
    type: '用量登记',
    text: `凭 ${slipCode} 实际出水 ${liters} 升，离线保存在本机（回执 ${receipt.id}）。`,
  })
  return { ok: true, message: `已在浇水员手机离线保存实际用量 ${liters} 升（${receipt.id}）；未上传前施肥手机账面看不到这笔记录。`, data: receipt }
}

/**
 * 上传 / 同步浇水员手机的离线回执到施肥手机账面，并逐笔核销。
 * 幂等：已在 state.receipts 中的回执 id 直接跳过；重送不会重复入账、重复核销，
 * 更不会给任何桶回补可用量。
 */
export function ingestDeviceReceipts(
  state: RoundState,
  device: WatererDeviceState | null,
  at: string,
): RoundResult<IngestData> {
  const pending = device?.receipts ?? []
  if (pending.length === 0) {
    return { ok: true, message: '浇水员手机当前没有回执记录。', data: { imported: [], skipped: [], writeoffs: [], waterLogs: [], message: '' } }
  }

  const imported: UsageReceipt[] = []
  const skipped: { id: string; reason: string }[] = []
  const writeoffs: WriteoffRecord[] = []
  const waterLogs: WaterLogSpec[] = []

  for (const source of pending) {
    if (state.receipts.some((item) => item.id === source.id)) {
      skipped.push({ id: source.id, reason: '回执已上传入账，重复/重送已幂等跳过' })
      continue
    }
    const slip = slipById(state, source.slipId)
    if (!slip) {
      skipped.push({ id: source.id, reason: `找不到凭条 ${source.slipId}` })
      continue
    }

    const receipt: UsageReceipt = { ...source, status: '已上传', uploadedAt: at }
    state.receipts.push(receipt)
    imported.push(receipt)

    // 核销：优先匹配同凭条、同桶的待核销实领记录；没有则按同凭条匹配最早一笔。
    let claim = state.claims.find(
      (item) => item.slipId === receipt.slipId && item.status === '已领待核销' && receipt.bucketId && item.bucketId === receipt.bucketId,
    )
    if (!claim) {
      claim = state.claims.find((item) => item.slipId === receipt.slipId && item.status === '已领待核销')
    }

    let bucketId = receipt.bucketId ?? claim?.bucketId ?? OLD_BUCKET_ID
    if (claim) {
      claim.status = '已核销'
      claim.receiptId = receipt.id
      claim.writeoffAt = at
      bucketId = claim.bucketId
      const writeoff: WriteoffRecord = {
        id: `WO-${receipt.id}`,
        receiptId: receipt.id,
        claimId: claim.id,
        slipId: slip.id,
        bucketId: claim.bucketId,
        claimedLiters: claim.liters,
        actualLiters: receipt.liters,
        variance: round2(receipt.liters - claim.liters),
        at,
      }
      state.writeoffs.push(writeoff)
      writeoffs.push(writeoff)
    } else {
      // 回执先到、实领记录缺失：用回执补登一笔实领并直接核销，台账仍只记一次领出。
      const claimId = `CLM-${slip.id}-${String(state.claims.filter((c) => c.slipId === slip.id).length + 1).padStart(2, '0')}-R`
      const newClaim: WaterClaim = {
        id: claimId,
        slipId: slip.id,
        bucketId,
        liters: receipt.liters,
        claimedAt: receipt.recordedAt,
        operator: receipt.operator,
        status: '已核销',
        receiptId: receipt.id,
        writeoffAt: at,
        note: '迟到回执补登现场实领并即时核销',
      }
      state.claims.push(newClaim)
      state.ledger.push({
        id: `LE-${claimId}`,
        at: receipt.recordedAt,
        bucketId,
        type: '领出',
        delta: -receipt.liters,
        liters: receipt.liters,
        slipId: slip.id,
        claimId: claimId,
        receiptId: receipt.id,
        memo: `迟到回执 ${receipt.id} 补登 ${slip.code} 实领 ${receipt.liters} 升（${bucketId}）`,
      })
      const writeoff: WriteoffRecord = {
        id: `WO-${receipt.id}`,
        receiptId: receipt.id,
        claimId: claimId,
        slipId: slip.id,
        bucketId,
        claimedLiters: receipt.liters,
        actualLiters: receipt.liters,
        variance: 0,
        at,
      }
      state.writeoffs.push(writeoff)
      writeoffs.push(writeoff)
    }

    slip.waterState = '回执已核销'
    const bucket = bucketById(state, bucketId)
    waterLogs.push({
      linkKey: `round-water-${receipt.id}`,
      date: receipt.recordedAt.slice(0, 10),
      liters: receipt.liters,
      method: `凭分次施肥凭条 ${slip.code} 出水`,
      source: bucket?.name ?? '储水桶',
      regNo: receipt.id,
      operator: receipt.operator,
      note: `浇水日志消费本轮分次施肥凭条登记实际出水；核销实领 ${claim?.id ?? ''}，桶：${bucket?.name ?? bucketId}。`,
      slipCode: slip.code,
    })
    addLog(
      state,
      '回执',
      `上传浇水员手机回执 ${receipt.id}：${slip.code} 实际出水 ${receipt.liters} 升，已与实领记录核销。`,
      at,
    )
    addLog(
      state,
      '核销',
      `${slip.code} 水量核销完成：实领 ${writeoffs[writeoffs.length - 1]?.claimedLiters ?? receipt.liters} 升 / 实际 ${receipt.liters} 升；桶台账不做回补，重送不重复核销。`,
      at,
    )
  }

  const skippedText = skipped.length ? `；重复回执 ${skipped.map((item) => item.id).join('、')} 已幂等跳过` : ''
  const message =
    imported.length > 0
      ? `已上传并核销 ${imported.length} 笔离线回执（${imported.map((item) => `${slipById(state, item.slipId)?.code ?? item.slipId} ${item.liters} 升`).join('；')}）${skippedText}。桶余额不因补传/重送而回增，其他凭条的领水记录不受影响。`
      : `没有新的待上传回执${skipped.length ? `；${skipped.length} 笔回执此前已上传，重送不会重复入账` : ''}。`

  return { ok: true, message, data: { imported, skipped, writeoffs, waterLogs, message } }
}

/** 对已上传回执做「重送」校验：只核对幂等与核销链，不再产生任何台账/日志副作用。 */
export function resendReceipt(state: RoundState, receiptId: string, at: string): RoundResult<{ receipt?: UsageReceipt; writeoff?: WriteoffRecord }> {
  const receipt = state.receipts.find((item) => item.id === receiptId)
  if (!receipt) {
    return fail(`回执 ${receiptId} 尚未上传，请先执行上传同步。`)
  }
  const writeoff = state.writeoffs.find((item) => item.receiptId === receiptId)
  const claim = state.claims.find((item) => item.id === writeoff?.claimId)
  addLog(state, '回执', `重送回执 ${receiptId}：服务端按回执号幂等校验，未重复登记浇水日志、未重复核销、未改动桶余额。`, at)
  return {
    ok: true,
    message: `回执 ${receiptId} 已接收过（${receipt.liters} 升，凭条 ${receipt.slipId}）；重送幂等完成：核销链 ${writeoff?.id ?? '—'} / 实领 ${claim?.id ?? '—'} 保持不变，原桶可用量没有多出。`,
    data: { receipt, writeoff },
  }
}

/** 面向 UI 的汇总视图模型。 */
export function roundSummary(state: RoundState) {
  const applied = planAppliedGrams(state)
  return {
    planTotal: state.plan.plannedGrams,
    applied,
    remaining: round2(state.plan.plannedGrams - applied),
    s1: state.slips.find((item) => item.id === SLIP1_ID)!,
    s2: state.slips.find((item) => item.id === SLIP2_ID)!,
    buckets: state.buckets.map((bucket) => {
      const balance = bucketBalance(state, bucket.id)
      const pendingForOther = state.claims.find(
        (claim) => claim.bucketId === bucket.id && claim.status === '已领待核销',
      )
      return { bucket, balance, pendingClaim: pendingForOther ?? null }
    }),
  }
}

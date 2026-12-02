import { ref } from 'vue'

import { moduleMeta } from '@/data/modules'
import { listRows, saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import {
  applyFertilizer as applyFertilizerDomain,
  claimWater as claimWaterDomain,
  exitRound as exitRoundDomain,
  ingestDeviceReceipts as ingestDomain,
  requestSecondSlip as requestSecondDomain,
  resendReceipt as resendDomain,
  resumeRound as resumeDomain,
  saveDeviceReceipt as saveDeviceReceiptDomain,
  SLIP1_ID,
  type RoundResult,
  type RoundState,
  type WaterLogSpec,
  type WatererDeviceState,
} from '@/domain/fertilizer-round'
import {
  loadDeviceState,
  loadRoundState,
  nowText,
  resetRoundStorage as resetRoundStorageFile,
  saveDeviceState,
  saveRoundState,
} from '@/data/round-store'

/**
 * 施肥续作的应用服务层：
 * - 持有模块级单例响应式状态，施肥续作面板 / 独立手机页 / 嵌入工作台共用同一份；
 * - 所有流转走 domain 纯函数，落盘走 round-store；
 * - 上传核销后把实际出水写入共享「浇水日志」(water)，把施肥累计写入「施肥记录」(fertilizer)，
 *   使既有模块页也能消费本轮分次施肥凭条；镜像行用 _roundLink 幂等 upsert。
 */

const roundState = ref<RoundState>(loadRoundState())
const deviceState = ref<WatererDeviceState>(loadDeviceState())

// 跨标签页（模拟另一部手机在另一个标签页登记）时保持同步。
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === 'nursery-marker:fertilizer-round:v1') {
      roundState.value = loadRoundState()
    }
    if (event.key === 'nursery-marker:waterer-device:v1') {
      deviceState.value = loadDeviceState()
    }
  })
}

function persistRound(): void {
  saveRoundState(roundState.value)
}

function persistDevice(): void {
  saveDeviceState(deviceState.value)
}

/** 幂等 upsert 一条共享模块记录，linkKey 用于把轮次台账镜像回通用记录表。 */
function upsertLinkedEntry(
  moduleKey: string,
  linkKey: string,
  values: Record<string, string>,
  extra: Record<string, string | number | boolean> = {},
): EntryRow {
  const meta = moduleMeta(moduleKey)
  const rows = listRows(moduleKey)
  const base = Object.fromEntries(meta.fields.map((field) => [field, values[field]?.trim() ?? '']))
  const linked = rows as (EntryRow & { _roundLink?: string })[]
  const existingIndex = linked.findIndex((row) => String(row._roundLink ?? '') === linkKey)
  if (existingIndex >= 0) {
    const updated: EntryRow = { ...rows[existingIndex], ...base, ...extra, _roundLink: linkKey }
    rows[existingIndex] = updated
    saveRows(moduleKey, [...rows])
    return updated
  }
  const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
  const entry = {
    id,
    ...base,
    status: '已确认',
    pending: false,
    abnormal: false,
    ...extra,
    _roundLink: linkKey,
  } as EntryRow
  saveRows(moduleKey, [...rows, entry])
  return entry
}

/** 删除轮次镜像到通用模块表的记录（重置场景时调用）。 */
function removeLinkedEntries(moduleKey: string, prefix: string): void {
  const rows = listRows(moduleKey).filter(
    (row) => !String((row as EntryRow & { _roundLink?: string })._roundLink ?? '').startsWith(prefix),
  )
  saveRows(moduleKey, rows)
}

/** 第一份 15 克肥的已保存记录镜像到施肥记录页（与轮次台账同源、幂等）。 */
function mirrorSlip1Fertilizer(): void {
  const s1 = roundState.value.slips.find((slip) => slip.id === SLIP1_ID)
  if (!s1) return
  upsertLinkedEntry(
    'fertilizer',
    'round-fert-N4-S1',
    {
      施肥日期: '2026-12-02',
      肥料种类: `${roundState.value.plan.material}（N4 轮次）`,
      施用量克: String(s1.appliedGrams),
      施用方式: '分次施肥·第一份（前班已施）',
      登记编号: s1.code,
      负责人: s1.operator,
      附注: `N4 计划 ${roundState.value.plan.plannedGrams} 克，第一份凭条 ${s1.code} 已施 ${s1.appliedGrams} 克并保存；退出/刷新不重复施入。`,
      分次凭条: s1.code,
    },
    { status: '已确认', pending: false, abnormal: false, 分次凭条: s1.code },
  )
}

function mirrorSlip2Fertilizer(): void {
  const s2 = roundState.value.slips.find((slip) => slip.id === 'N4-S2')
  if (!s2) return
  const done = s2.status === '已完成'
  const totalApplied = roundState.value.slips.reduce((sum, slip) => sum + slip.appliedGrams, 0)
  upsertLinkedEntry(
    'fertilizer',
    'round-fert-N4-S2',
    {
      施肥日期: nowText().slice(0, 10),
      肥料种类: `${roundState.value.plan.material}（N4 轮次）`,
      施用量克: String(s2.appliedGrams),
      施用方式: `分次施肥·第二份（接班人续作，${s2.status}）`,
      登记编号: s2.code,
      负责人: s2.operator,
      附注: `N4 第二份凭条 ${s2.code} 累计 ${s2.appliedGrams}/${s2.plannedGrams} 克；N4 全轮累计 ${totalApplied}/${roundState.value.plan.plannedGrams} 克，不超过计划 40 克。`,
      分次凭条: s2.code,
    },
    {
      status: done ? '已确认' : '待确认',
      pending: !done,
      abnormal: false,
      分次凭条: s2.code,
    },
  )
}

function mirrorWaterLog(spec: WaterLogSpec): void {
  upsertLinkedEntry(
    'water',
    spec.linkKey,
    {
      浇水日期: spec.date,
      浇水量升: String(spec.liters),
      浇水方式: spec.method,
      水源类型: spec.source,
      登记编号: spec.regNo,
      负责人: spec.operator,
      附注: spec.note,
      施肥凭条: spec.slipCode,
    },
    { status: '已确认', pending: false, abnormal: false, 施肥凭条: spec.slipCode },
  )
}

// 初始化时确保第一份肥记录在通用施肥记录中也留痕（幂等）。
mirrorSlip1Fertilizer()

export const roundStore = {
  state: roundState,
  device: deviceState,

  refresh(): void {
    roundState.value = loadRoundState()
    deviceState.value = loadDeviceState()
  },

  requestNextSlip(operator = '接班人'): RoundResult {
    const result = requestSecondDomain(roundState.value, nowText(), operator)
    if (result.ok) persistRound()
    return result
  },

  saveFertilizer(slipId: string, grams: number | string, operator = '接班人', note?: string): RoundResult {
    const result = applyFertilizerDomain(roundState.value, slipId, grams, nowText(), operator, note)
    if (result.ok) {
      persistRound()
      if (slipId === 'N4-S2') mirrorSlip2Fertilizer()
    }
    return result
  },

  exit(): RoundResult {
    const result = exitRoundDomain(roundState.value, nowText())
    if (result.ok) persistRound()
    return result
  },

  resume(): RoundResult {
    const result = resumeDomain(roundState.value, nowText())
    if (result.ok) persistRound()
    return result
  },

  claim(input: { slipId: string; bucketId: string; liters: number | string; operator?: string; note?: string }): RoundResult {
    const result = claimWaterDomain(roundState.value, { ...input, at: nowText() })
    if (result.ok) persistRound()
    return result
  },

  /** 从浇水员另一部手机的离线队列拉取并上传核销。 */
  syncDeviceReceipts(): RoundResult {
    const result = ingestDomain(roundState.value, deviceState.value, nowText())
    if (result.ok && result.data) {
      for (const imported of result.data.imported) {
        const deviceReceipt = deviceState.value.receipts.find((item) => item.id === imported.id)
        if (deviceReceipt) {
          deviceReceipt.status = '已上传'
          deviceReceipt.uploadedAt = imported.uploadedAt
        }
      }
      for (const spec of result.data.waterLogs) {
        mirrorWaterLog(spec)
      }
      persistDevice()
      persistRound()
    }
    return result
  },

  /** 重送已上传的第一笔回执：纯幂等校验。 */
  resendReceipt(receiptId: string): RoundResult {
    const result = resendDomain(roundState.value, receiptId, nowText())
    if (result.ok) persistRound()
    return result
  },

  /** 浇水员手机端离线写下用量。 */
  saveDeviceUsage(input: { slipId: string; liters: number | string; operator?: string; note?: string }): RoundResult {
    const result = saveDeviceReceiptDomain(deviceState.value, { ...input, at: nowText() })
    if (result.ok) persistDevice()
    return result
  },

  resetScenario(): RoundResult {
    const { round, device } = resetRoundStorageFile()
    roundState.value = round
    deviceState.value = device
    removeLinkedEntries('fertilizer', 'round-fert-')
    removeLinkedEntries('water', 'round-water-')
    mirrorSlip1Fertilizer()
    return {
      ok: true,
      message:
        'N4 演练场景已重置：第一份 15 克已施、原桶实领 2 升、新补桶 3 升、浇水员手机离线 2 升回执均恢复初始状态。',
    }
  },
}

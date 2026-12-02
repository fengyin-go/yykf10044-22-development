import {
  createSeedDevice,
  createSeedRound,
  DEVICE_STORAGE_KEY,
  ROUND_STORAGE_KEY,
  type WatererDeviceState,
  type RoundState,
} from '@/domain/fertilizer-round'

/**
 * 分次施肥续作的本地持久化。
 * - ROUND_STORAGE_KEY：施肥手机（本机）的轮次台账：计划、凭条、桶台账、实领、已上传回执。
 * - DEVICE_STORAGE_KEY：浇水员另一部手机的离线端队列（独立键，模拟两台手机各自留存）。
 * 两个键互不覆盖；上传动作才把设备回执幂等合并进轮次台账。
 */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readJson<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback()
  }
  const raw = window.localStorage.getItem(key)
  if (!raw) {
    const seeded = fallback()
    try {
      window.localStorage.setItem(key, JSON.stringify(seeded))
    } catch {
      // 隐私模式 / 配额异常时退化为内存态，不阻断页面
    }
    return seeded
  }
  try {
    return JSON.parse(raw) as T
  } catch {
    const reseeded = fallback()
    try {
      window.localStorage.setItem(key, JSON.stringify(reseeded))
    } catch {
      // ignore
    }
    return reseeded
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 存储不可用时本次操作仍在内存单例中生效
  }
}

export function loadRoundState(): RoundState {
  return readJson<RoundState>(ROUND_STORAGE_KEY, () => createSeedRound())
}

export function saveRoundState(state: RoundState): void {
  writeJson(ROUND_STORAGE_KEY, state)
}

export function loadDeviceState(): WatererDeviceState {
  return readJson<WatererDeviceState>(DEVICE_STORAGE_KEY, () => createSeedDevice())
}

export function saveDeviceState(state: WatererDeviceState): void {
  writeJson(DEVICE_STORAGE_KEY, state)
}

export function resetRoundStorage(): { round: RoundState; device: WatererDeviceState } {
  const round = createSeedRound()
  const device = createSeedDevice()
  saveRoundState(round)
  saveDeviceState(device)
  return { round: clone(round), device: clone(device) }
}

export function nowText(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

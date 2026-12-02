<template>
  <section class="page device-page" data-testid="device-page" data-device="PHONE-WATER-02">
    <header class="page-head">
      <div>
        <h2>浇水员手机 · 离线出水登记</h2>
        <p class="page-desc">
          这是浇水员的另一部手机：凭本轮分次施肥凭条离线打开出水，实际浇完后在本机写下用量。
          记录保存在独立本地队列，上传前施肥手机看不到这笔 2 升。
        </p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn primary" data-testid="device-back-round" to="/fertilizer/continue">回到施肥续作手机</RouterLink>
        <RouterLink class="btn" to="/water">浇水日志页</RouterLink>
      </div>
    </header>

    <div class="device-status-bar" data-testid="device-status">
      <span class="device-dot"></span>
      <strong>{{ device.deviceName }}</strong>
      <span>设备号 {{ device.deviceId }}</span>
      <span>操作员：{{ device.operator }}</span>
      <span class="device-offline-tag">离线模式 · 无网络也可登记</span>
    </div>

    <div class="device-grid">
      <section class="device-card" data-testid="device-held-slip">
        <h3>持有的本轮凭条</h3>
        <ul class="device-slip-list">
          <li v-for="slip in heldSlips" :key="slip.id" :data-testid="`device-held-${slip.id}`">
            <code>{{ slip.code }}</code>
            <div>
              <strong>{{ slip.title }}</strong>
              <p>N4 计划 40 克 · 本份计划 {{ slip.plannedGrams }} 克 · {{ slip.shift }} 交出</p>
            </div>
            <button class="btn" data-testid="device-open-water" type="button" @click="onOpenWater(slip.id)">
              凭此凭条离线打开出水
            </button>
          </li>
        </ul>
        <p v-if="openNote" class="device-open-note" data-testid="device-open-note">{{ openNote }}</p>

        <form class="device-form" @submit.prevent="onSaveUsage">
          <h3>实际浇完 · 在手机写下用量</h3>
          <label class="device-field">
            <span>对应凭条</span>
            <select v-model="usageSlip" data-testid="device-usage-slip">
              <option v-for="slip in heldSlips" :key="slip.id" :value="slip.id">{{ slip.code }}（{{ slip.title }}）</option>
            </select>
          </label>
          <label class="device-field">
            <span>实际用水量（升）</span>
            <input v-model="usageLiters" data-testid="device-usage-liters" type="number" min="0.1" step="0.1" inputmode="decimal" placeholder="实际用了多少升" />
          </label>
          <label class="device-field">
            <span>备注（可选）</span>
            <input v-model="usageNote" data-testid="device-usage-note" type="text" placeholder="例如：实际用了 2 升" />
          </label>
          <button class="btn primary" data-testid="device-save-usage" type="submit">离线保存用量回执</button>
        </form>
        <p v-if="message" class="device-message" :class="message.ok ? 'is-ok' : 'is-err'" role="status" data-testid="device-message">
          {{ message.text }}
        </p>
      </section>

      <section class="device-card">
        <h3>本机离线回执队列（仅这部手机可见）</h3>
        <ul class="device-receipt-list" data-testid="device-receipt-list">
          <li
            v-for="receipt in device.receipts"
            :key="receipt.id"
            class="device-receipt"
            :data-testid="`device-receipt-${receipt.id}`"
            :data-status="receipt.status"
          >
            <div class="device-receipt-head">
              <code>{{ receipt.id }}</code>
              <span class="device-badge" :class="receipt.status === '已上传' ? 'is-done' : 'is-wait'" :data-testid="`device-receipt-${receipt.id}-status`">
                {{ receipt.status }}
              </span>
            </div>
            <p class="device-receipt-body">
              凭条 {{ receipt.slipCode ?? receipt.slipId }} · 实际出水
              <strong :data-testid="`device-receipt-${receipt.id}-liters`">{{ receipt.liters }} 升</strong>
              · {{ receipt.operator }} · {{ receipt.recordedAt }}
            </p>
            <p class="device-receipt-note">{{ receipt.note }}</p>
          </li>
          <li v-if="!device.receipts.length" class="device-empty">暂无离线回执</li>
        </ul>
        <p class="device-hint" data-testid="device-sync-hint">
          回执保存在本设备独立存储中；请到「施肥记录 · 手机续作」页点「上传第一笔回执并核销」，
          施肥手机才会收到并写入浇水日志。迟到补传与重送不会回补桶余额。
        </p>
      </section>
    </div>

    <section class="device-card device-events">
      <h3>本机操作流水</h3>
      <ul class="device-event-list" data-testid="device-event-log">
        <li v-for="event in reversedEvents" :key="event.id" :data-testid="`device-event-${event.id}`">
          <time>{{ event.at }}</time>
          <span class="device-event-type">{{ event.type }}</span>
          <span>{{ event.text }}</span>
        </li>
      </ul>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { roundStore } from '@/api/round-service'
import { SLIP1_ID, SLIP2_ID, type RoundResult } from '@/domain/fertilizer-round'
import { nowText } from '@/data/round-store'

const device = roundStore.device
const roundState = roundStore.state

const usageSlip = ref<string>(SLIP1_ID)
const usageLiters = ref<string>('2')
const usageNote = ref<string>('')
const message = ref<{ ok: boolean; text: string } | null>(null)
const openNote = ref<string>('')

const heldSlips = computed(() =>
  device.value.heldSlipIds
    .map((id) => roundState.value.slips.find((slip) => slip.id === id))
    .filter((slip): slip is NonNullable<typeof slip> => Boolean(slip)),
)

const reversedEvents = computed(() => [...device.value.events].reverse())

function flash(result: RoundResult): void {
  message.value = { ok: result.ok, text: result.message }
}

function onOpenWater(slipId: string): void {
  const slip = roundState.value.slips.find((item) => item.id === slipId)
  const eventId = `DEV-E-${device.value.events.length + 1}-${Math.random().toString(36).slice(2, 6)}`
  device.value.events.push({
    id: eventId,
    at: nowText(),
    type: '离线开阀',
    text: `凭 ${slip?.code ?? slipId} 离线打开出水，现场从${slipId === SLIP1_ID ? '储水桶（原桶 TONG-01）' : '储水桶（新补 TONG-02）'}取水。`,
  })
  openNote.value = `已凭 ${slip?.code ?? slipId} 离线打开出水；实际浇完后请在下方填写真实用量并离线保存。`
  message.value = { ok: true, text: openNote.value }
}

function onSaveUsage(): void {
  const result = roundStore.saveDeviceUsage({
    slipId: usageSlip.value,
    liters: usageLiters.value,
    note: usageNote.value,
  })
  flash(result)
  if (result.ok) {
    usageNote.value = ''
    usageLiters.value = ''
  }
}
</script>

<style scoped>
.device-status-bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; background: #173c32; color: #d5e4db; border-radius: 10px; padding: 12px 16px; font-size: 13px; margin-bottom: 16px; }
.device-dot { width: 10px; height: 10px; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 0 4px rgb(245 158 11 / 18%); }
.device-offline-tag { margin-left: auto; background: #254d40; border-radius: 999px; padding: 3px 12px; font-size: 12px; }
.device-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; align-items: start; }
.device-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.device-card h3 { margin: 0; font-size: 17px; color: #163e32; }
.device-slip-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.device-slip-list li { display: flex; gap: 12px; align-items: center; border: 1px solid #e0e8e3; border-radius: 10px; padding: 12px; flex-wrap: wrap; }
.device-slip-list code { background: #e6ede7; color: #344e40; border-radius: 5px; padding: 3px 8px; font-size: 12px; }
.device-slip-list strong { font-size: 14px; color: #192e27; }
.device-slip-list p { margin: 3px 0 0; font-size: 12px; color: #50665e; }
.device-slip-list .btn { margin-left: auto; }
.device-open-note { margin: 0; font-size: 12.5px; color: #9a5b12; background: #fdf3e3; border-radius: 8px; padding: 8px 10px; line-height: 1.7; }
.device-form { display: flex; flex-direction: column; gap: 10px; border-top: 1px dashed #cfdbd5; padding-top: 14px; }
.device-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #50665e; }
.device-field input, .device-field select { font: inherit; border: 1px solid #9eafa4; border-radius: 6px; padding: 8px; }
.device-message { margin: 0; padding: 10px 12px; border-radius: 8px; font-size: 13px; line-height: 1.6; border: 1px solid; }
.device-message.is-ok { background: #eef7f0; border-color: #b7dcc2; color: #175849; }
.device-message.is-err { background: #fdf1ef; border-color: #f0c4bd; color: #b42318; }
.device-receipt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.device-receipt { border: 1px solid #e0e8e3; border-left: 5px solid #f59e0b; border-radius: 10px; padding: 12px; }
.device-receipt[data-status='已上传'] { border-left-color: #22c55e; }
.device-receipt-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.device-receipt-head code { font-size: 12px; color: #344e40; }
.device-badge { font-size: 12px; border-radius: 999px; padding: 2px 10px; background: #fdf3e3; color: #9a5b12; }
.device-badge.is-done { background: #e3f4e8; color: #175849; }
.device-receipt-body { margin: 8px 0 4px; font-size: 13.5px; color: #192e27; }
.device-receipt-note { margin: 0; font-size: 12px; color: #50665e; line-height: 1.7; }
.device-empty { color: #50665e; font-size: 13px; padding: 12px; text-align: center; }
.device-hint { margin: 0; font-size: 12px; color: #50665e; line-height: 1.8; background: #f4f8f4; border-radius: 8px; padding: 10px 12px; }
.device-events { margin-top: 16px; }
.device-event-list { list-style: none; margin: 0; padding: 0; max-height: 280px; overflow-y: auto; }
.device-event-list li { display: grid; grid-template-columns: 150px 80px 1fr; gap: 10px; padding: 8px 4px; border-bottom: 1px solid #f0f4f1; font-size: 12.5px; color: #344e40; line-height: 1.6; }
.device-event-list time { color: #50665e; font-family: 'IBM Plex Mono', monospace; font-size: 11.5px; }
.device-event-type { background: #e6ede7; color: #344e40; border-radius: 4px; padding: 1px 6px; text-align: center; font-size: 11px; height: fit-content; }
@media (max-width: 720px) {
  .device-event-list li { grid-template-columns: 1fr; gap: 2px; }
  .device-offline-tag { margin-left: 0; }
  .device-slip-list .btn { margin-left: 0; width: 100%; }
}
</style>

<template>
  <div class="rnd-panel" data-testid="round-panel" data-scenario="N4">
    <!-- 锁屏 / 退出后的恢复屏：记录全部在本机，一键恢复剩余施肥 -->
    <div v-if="locked" class="rnd-lock" data-testid="round-lock-screen">
      <div class="rnd-lock-card">
        <div class="rnd-lock-icon" aria-hidden="true">🔒</div>
        <h3>施肥续作已退出 / 手机锁屏</h3>
        <p class="rnd-lock-desc">
          N4 计划 40 克：第一份 <strong data-testid="round-lock-s1-applied">15 克</strong> 已由前一班施完并保存，
          第二份还剩 <strong data-testid="round-lock-remaining">{{ summary.remaining }}</strong> 克待接班人续作。
          桶台账、实领记录与回执状态都已持久化，恢复后不会重复施第一份。
        </p>
        <button class="btn primary rnd-lock-resume" data-testid="round-resume" type="button" @click="onResume">
          恢复剩余施肥（手机续作入口）
        </button>
        <RouterLink class="rnd-lock-device" to="/waterer/device">先去浇水员另一部手机查看离线回执 →</RouterLink>
      </div>
    </div>

    <template v-else>
      <!-- 面板头 -->
      <div class="rnd-panel-head">
        <div>
          <p class="rnd-kicker">📱 手机续作 · 田间离线优先 · 本机留痕</p>
          <h3 class="rnd-title">分次施肥续作工作台</h3>
          <p class="rnd-sub">
            用「本轮分次施肥凭条」交班：哪部分已经施、哪部分仍要干一目了然；领水有实领记录，实际出水回执上传后分别核销。
          </p>
        </div>
        <div class="rnd-head-actions">
          <button class="btn" data-testid="round-handover-open" type="button" @click="showHandover = true">出示交班凭条</button>
          <RouterLink class="btn" data-testid="round-open-device" to="/waterer/device">浇水员另一部手机</RouterLink>
          <button class="btn ghost" data-testid="round-refresh" type="button" @click="onRefresh">刷新重读</button>
          <button
            class="btn"
            :class="{ 'rnd-reset-armed': resetArmed }"
            data-testid="round-reset"
            type="button"
            @click="onReset"
          >
            {{ resetArmed ? '再点一次确认重置 N4' : '重置 N4 演练场景' }}
          </button>
          <button class="btn primary" data-testid="round-exit" type="button" @click="onExit">退出 / 锁屏</button>
        </div>
      </div>

      <p v-if="message" class="rnd-message" :class="message.ok ? 'is-ok' : 'is-err'" role="status" data-testid="round-message">
        {{ message.text }}
      </p>

      <!-- N4 计划总量条 -->
      <section class="rnd-plan-card" data-testid="round-plan-card">
        <div class="rnd-plan-id">
          <span class="rnd-plan-code">计划 {{ state.plan.id }}</span>
          <span class="rnd-plan-name">{{ state.plan.title }} · {{ state.plan.target }} · {{ state.plan.material }}</span>
        </div>
        <div class="rnd-plan-stats">
          <div class="rnd-stat">
            <span class="rnd-stat-label">计划总量</span>
            <strong class="rnd-stat-value" data-testid="round-plan-total">{{ state.plan.plannedGrams }}<small>克</small></strong>
          </div>
          <div class="rnd-stat">
            <span class="rnd-stat-label">已施累计（第一份 15 + 第二份）</span>
            <strong class="rnd-stat-value" data-testid="round-plan-applied">{{ summary.applied }}<small>克</small></strong>
          </div>
          <div class="rnd-stat">
            <span class="rnd-stat-label">剩余可施</span>
            <strong class="rnd-stat-value rnd-remain" data-testid="round-plan-remaining">{{ summary.remaining }}<small>克</small></strong>
          </div>
        </div>
        <div class="rnd-progress" aria-hidden="true">
          <div class="rnd-progress-bar" :style="{ width: `${Math.min(100, (summary.applied / state.plan.plannedGrams) * 100)}%` }"></div>
        </div>
        <p class="rnd-plan-guard" data-testid="round-cap-guard">
          🔒 第一份 15 克已锁定保存，退出/锁屏/刷新都不会再施一次；第二份累计后全轮不得超过 {{ state.plan.plannedGrams }} 克（第二份上限 25 克）。
        </p>
      </section>

      <!-- 两张分次施肥凭条 -->
      <section class="rnd-slip-grid" aria-label="本轮分次施肥凭条">
        <!-- 第一份：前班已办完 -->
        <article class="rnd-slip-card is-done" data-testid="round-slip-N4-S1" :data-status="s1.status">
          <header class="rnd-slip-head">
            <div>
              <span class="rnd-slip-code" data-testid="round-slip-N4-S1-code">{{ s1.code }}</span>
              <h4>{{ s1.title }}</h4>
            </div>
            <span class="rnd-badge is-done" data-testid="round-slip-N4-S1-status">{{ s1.status }} · 已保存</span>
          </header>
          <dl class="rnd-slip-facts">
            <div><dt>计划用量</dt><dd>{{ s1.plannedGrams }} 克</dd></div>
            <div><dt>实际已施</dt><dd><strong data-testid="round-s1-applied">{{ s1.appliedGrams }} 克</strong></dd></div>
            <div><dt>施用人 / 班次</dt><dd>{{ s1.operator }} · {{ s1.shift }}</dd></div>
            <div><dt>保存时间</dt><dd>{{ s1.appliedAt }}</dd></div>
          </dl>
          <p class="rnd-lock-line" data-testid="round-s1-locked">🔒 本份记录已锁定：不能因为退出恢复而再施 15 克。</p>
          <div class="rnd-water-state" data-testid="round-s1-water-state">
            <p>
              水侧：凭条已交浇水员；现场实领
              <strong>2 升</strong>（<code>CLM-N4-S1-01</code> · 储水桶（原桶）B-OLD）。
            </p>
            <p v-if="s1.waterState === '回执已核销'" class="rnd-ok-text" data-testid="round-s1-receipt-state">
              ✅ 浇水员手机回执 <code>RC-N4-S1-01</code>（实际出水 2 升）已上传并与实领记录分别核销，原水与肥记录刷新后仍保留。
            </p>
            <p v-else class="rnd-wait-text" data-testid="round-s1-receipt-state">
              ⏳ 浇水员手机写下的实际 2 升用量仍在另一部手机离线保存，施肥手机账面尚未收到回执；原桶该笔实领处于待核销冻结。
            </p>
          </div>
        </article>

        <!-- 第二份：接班人续作 -->
        <article class="rnd-slip-card" data-testid="round-slip-N4-S2" :data-status="s2.status">
          <header class="rnd-slip-head">
            <div>
              <span class="rnd-slip-code" data-testid="round-slip-N4-S2-code">{{ s2.code }}</span>
              <h4>{{ s2.title }}</h4>
            </div>
            <span class="rnd-badge" :class="s2.status === '已完成' ? 'is-done' : 'is-active'" data-testid="round-slip-N4-S2-status">
              {{ s2.status }}
            </span>
          </header>
          <dl class="rnd-slip-facts">
            <div><dt>计划用量</dt><dd>{{ s2.plannedGrams }} 克</dd></div>
            <div><dt>本份累计已施</dt><dd><strong data-testid="round-s2-applied">{{ s2.appliedGrams }} 克</strong></dd></div>
            <div><dt>本份还可施</dt><dd><strong data-testid="round-s2-remaining-grams">{{ Math.max(0, s2.plannedGrams - s2.appliedGrams) }} 克</strong></dd></div>
            <div><dt>接班人</dt><dd>{{ s2.operator }}</dd></div>
          </dl>

          <div v-if="s2.status === '待申请'" class="rnd-apply-block">
            <p class="rnd-handoff-text">
              交班凭条说明：第一份 15 克已经施完，<strong>仍要干的是第二份余下 25 克</strong>。接班人申请后签发第二份凭条，即可领水、施肥。
            </p>
            <button class="btn primary" data-testid="round-apply-next" type="button" @click="onApplyNext">
              申请下一份（第二份续作 · 余下 25 克）
            </button>
          </div>

          <div v-else class="rnd-s2-actions">
            <!-- 施肥用量登记（可分次保存，累计封顶 25 / 全轮 40；novalidate 让领域规则给出可读回执） -->
            <form class="rnd-form" novalidate @submit.prevent="onSaveFert">
              <label class="rnd-field">
                <span>本次施肥克数（第二份累计不得超过 25 克，全轮不超过 40 克）</span>
                <input
                  v-model="fertGrams"
                  data-testid="round-fert-grams"
                  type="number"
                  min="0.1"
                  step="0.1"
                  max="25"
                  inputmode="decimal"
                  placeholder="例如 10 或 25"
                />
              </label>
              <button class="btn primary" data-testid="round-submit-fert" type="submit">保存本次施肥</button>
            </form>
            <ul v-if="s2.applications.length" class="rnd-app-list" data-testid="round-s2-applications">
              <li v-for="app in s2.applications" :key="app.id" :data-testid="`round-fert-app-${app.id}`">
                <span>{{ app.at }}</span><strong>{{ app.grams }} 克</strong><span>{{ app.operator }}</span>
              </li>
            </ul>

            <!-- 领水：现场交付，生成实领记录并扣桶 -->
            <div class="rnd-claim-block">
              <h5>领水登记（现场交付过的水 → 实领记录）</h5>
              <form class="rnd-form rnd-claim-form" novalidate @submit.prevent="onClaim">
                <label class="rnd-field">
                  <span>领取储水桶</span>
                  <select v-model="claimBucket" data-testid="round-claim-bucket">
                    <option
                      v-for="view in bucketsView"
                      :key="view.bucket.id"
                      :value="view.bucket.id"
                      :disabled="!!view.blockerForS2"
                      :data-testid="`round-claim-option-${view.bucket.id}`"
                    >
                      {{ view.bucket.name }}（{{ view.bucket.code }}）｜账面可用 {{ view.balance }} 升
                      {{ view.blockerForS2 ? `｜${view.blockerSlipCode} 回执待核，旧桶余额冻结，不可发给第二份` : '｜可领' }}
                    </option>
                  </select>
                </label>
                <label class="rnd-field rnd-liters-field">
                  <span>领水量（升）</span>
                  <input v-model="claimLiters" data-testid="round-claim-liters" type="number" min="0.1" step="0.1" inputmode="decimal" />
                </label>
                <button class="btn primary" data-testid="round-claim-submit" type="submit">确认领水 · 登记实领</button>
              </form>
              <button class="btn ghost rnd-old-attempt" data-testid="round-claim-old-blocked-attempt" type="button" @click="onAttemptOld">
                试一下：仍用原桶（B-OLD）余额给第二份领水
              </button>
              <p class="rnd-hint">
                领水即从桶里交付，桶可用量当场扣减并写入实领记录；「实际浇完」的用量以浇水员手机回执为准，上传后再核销，二者分开记账。
              </p>
            </div>
          </div>
        </article>
      </section>

      <!-- 桶台账 -->
      <section class="rnd-section" aria-label="储水桶台账">
        <div class="rnd-section-head">
          <h4>储水桶台账：哪一桶给了哪一份，都有实领记录</h4>
          <span class="rnd-section-note">余额 = 补入 + 领出事件求和；迟到补传不会回补旧水</span>
        </div>
        <div class="rnd-bucket-grid">
          <article
            v-for="view in bucketsView"
            :key="view.bucket.id"
            class="rnd-bucket-card"
            :class="{ 'is-frozen': !!view.blockerForS2 }"
            :data-testid="`round-bucket-${view.bucket.id}`"
          >
            <header>
              <div>
                <h5>{{ view.bucket.name }}</h5>
                <p class="rnd-bucket-code">{{ view.bucket.code }} · {{ view.bucket.kind }}</p>
              </div>
              <span class="rnd-badge" :class="view.blockerForS2 ? 'is-warn' : 'is-done'" :data-testid="`round-bucket-${view.bucket.id}-flag`">
                {{ view.blockerForS2 ? `待核冻结（${view.blockerSlipCode} 用水未查清）` : '可发放' }}
              </span>
            </header>
            <p class="rnd-balance-line">
              账面可用
              <strong class="rnd-balance" :data-testid="`round-bucket-${view.bucket.id}-balance`">{{ view.balance }}</strong>
              升
              <span class="rnd-balance-extra" :data-testid="`round-bucket-${view.bucket.id}-claimable`">
                ｜可发给新凭条：{{ view.blockerForS2 ? 0 : view.balance }} 升
              </span>
            </p>
            <p class="rnd-bucket-note">{{ view.bucket.note }}</p>
            <ul class="rnd-ledger" :data-testid="`round-ledger-${view.bucket.id}`">
              <li v-for="event in ledgerFor(view.bucket.id)" :key="event.id" :data-testid="`round-ledger-event-${event.id}`">
                <span class="rnd-ledger-time">{{ event.at.slice(5, 16) }}</span>
                <span class="rnd-ledger-type" :class="`is-${event.type}`">{{ event.type }}</span>
                <strong :class="event.delta >= 0 ? 'rnd-delta-plus' : 'rnd-delta-minus'">
                  {{ event.delta > 0 ? '+' : '' }}{{ event.delta }} 升
                </strong>
                <span class="rnd-ledger-memo">{{ event.memo }}</span>
              </li>
            </ul>
          </article>
        </div>
      </section>

      <!-- 实领记录 + 回执核销 + 同步 -->
      <section class="rnd-section" aria-label="实领记录与回执核销">
        <div class="rnd-section-head">
          <h4>实领记录与实际出水回执（两份水量分别核销）</h4>
        </div>

        <div class="rnd-sync-bar">
          <div class="rnd-sync-copy">
            <strong>浇水员另一部手机的离线回执</strong>
            <p>第一笔 <code>RC-N4-S1-01</code>（N4-S1 实际 2 升）初始只在浇水员手机可见；点下面按钮才上传到施肥手机账面并核销。重复上传 / 重送按回执号幂等处理。</p>
          </div>
          <div class="rnd-sync-actions">
            <button class="btn primary" data-testid="round-sync-receipts" type="button" @click="onSync">
              上传第一笔回执（2 升）并核销
            </button>
            <button class="btn" data-testid="round-resend-receipt" type="button" @click="onResendFirst">
              重送第一笔（幂等核对）
            </button>
            <RouterLink class="btn ghost" data-testid="round-goto-water" to="/water">到浇水日志页核对 →</RouterLink>
          </div>
        </div>

        <div class="table-scroll">
          <table class="data-table rnd-table">
            <thead>
              <tr>
                <th>实领记录号</th><th>分次凭条</th><th>出水桶</th><th>现场实领</th><th>领水时间</th><th>核销状态</th><th>对应回执</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="claim in state.claims" :key="claim.id" :data-testid="`round-claim-${claim.id}`" :data-status="claim.status">
                <td><code>{{ claim.id }}</code></td>
                <td>{{ slipCode(claim.slipId) }}<br /><span class="rnd-muted">{{ claim.slipId }}</span></td>
                <td>{{ bucketName(claim.bucketId) }}</td>
                <td><strong>{{ claim.liters }} 升</strong></td>
                <td>{{ claim.claimedAt }}</td>
                <td>
                  <span class="rnd-badge" :class="claim.status === '已核销' ? 'is-done' : 'is-warn'" :data-testid="`round-claim-${claim.id}-status`">
                    {{ claim.status }}
                  </span>
                </td>
                <td><code>{{ claim.receiptId ?? '—' }}</code></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="state.receipts.length" class="rnd-receipt-list" data-testid="round-receipt-list">
          <article v-for="receipt in state.receipts" :key="receipt.id" class="rnd-receipt-card" :data-testid="`round-receipt-${receipt.id}`">
            <div>
              <strong>回执 {{ receipt.id }}</strong>
              <span class="rnd-badge is-done">{{ receipt.status }}</span>
              <span class="rnd-muted">{{ receipt.operator }} · {{ receipt.recordedAt }}</span>
            </div>
            <p>
              凭条 {{ receipt.slipCode ?? receipt.slipId }} 实际出水
              <strong :data-testid="`round-receipt-${receipt.id}-liters`">{{ receipt.liters }} 升</strong>
              ｜上传时间 {{ receipt.uploadedAt }}
            </p>
            <button class="link" :data-testid="`round-resend-${receipt.id}`" type="button" @click="onResend(receipt.id)">重送该回执</button>
          </article>
        </div>
      </section>

      <!-- 交班凭条弹窗 -->
      <div v-if="showHandover" class="modal-backdrop" data-testid="round-handover-modal" @click.self="showHandover = false">
        <div class="modal rnd-handover-modal" role="dialog" aria-modal="true" aria-label="本轮分次施肥凭条">
          <h3>本轮分次施肥凭条（交班单）</h3>
          <p class="rnd-handover-plan">计划编号 <strong>{{ state.plan.id }}</strong> · 计划总量 <strong>{{ state.plan.plannedGrams }} 克</strong> · {{ state.plan.material }} · {{ state.plan.target }}</p>
          <table class="data-table">
            <thead>
              <tr><th>凭条</th><th>班次 / 责任人</th><th>计划</th><th>已施</th><th>状态</th><th>水</th></tr>
            </thead>
            <tbody>
              <tr data-testid="handover-row-S1">
                <td><code>{{ s1.code }}</code><br />第一份</td>
                <td>{{ s1.shift }} · {{ s1.operator }}</td>
                <td>{{ s1.plannedGrams }} 克</td>
                <td><strong>{{ s1.appliedGrams }} 克</strong></td>
                <td>已施完并保存（锁定）</td>
                <td>原桶 B-OLD 实领 2 升；回执{{ s1.waterState === '回执已核销' ? '已核销' : '待上传核销' }}</td>
              </tr>
              <tr data-testid="handover-row-S2">
                <td><code>{{ s2.code }}</code><br />第二份</td>
                <td>{{ s2.shift }} · {{ s2.operator }}</td>
                <td>{{ s2.plannedGrams }} 克</td>
                <td><strong>{{ s2.appliedGrams }} 克</strong></td>
                <td>{{ s2.status }}；仍要干 {{ Math.max(0, s2.plannedGrams - s2.appliedGrams) }} 克</td>
                <td>从新补桶 B-NEW（3 升）合法接续领水</td>
              </tr>
            </tbody>
          </table>
          <p class="rnd-handover-rule" data-testid="round-handover-content">
            接班人据此恢复剩余施肥：第一份 {{ s1.appliedGrams }} 克已施，不得重复；第二份累计后全轮不得超过 {{ state.plan.plannedGrams }} 克。
            若前班凭条已交出但还无法查清是否用过，不得将旧桶余额再次发给下一份。
          </p>
          <div class="page-actions">
            <button class="btn primary" data-testid="round-handover-close" type="button" @click="showHandover = false">知道了，继续续作</button>
          </div>
        </div>
      </div>

      <!-- 操作指引 + 审计日志 -->
      <section class="rnd-section rnd-guide">
        <div class="rnd-section-head"><h4>现场验收演练顺序</h4></div>
        <ol class="rnd-steps" data-testid="round-guide-steps">
          <li>在本页点「退出 / 锁屏」，再点「恢复剩余施肥」——第一份 15 克仍在，第二份剩 25 克。</li>
          <li>第一笔 2 升实际出水保持只在「浇水员另一部手机」（<RouterLink to="/waterer/device">/waterer/device</RouterLink>）可见。</li>
          <li>点「申请第二份」，在领水表单选择新补桶 B-NEW（刚补 3 升）登记实领；不要使用待核冻结的原桶余额。</li>
          <li>点「上传第一笔回执（2 升）并核销」，再点「重送第一笔」：原桶可用量不回增，第二份的领水与桶余额不被扣掉。</li>
          <li>刷新浏览器：第一份原水（实领 2 升）与肥（15 克）记录仍保留；浇水日志页出现凭条 PZ-N4-01 的 2 升记录。</li>
        </ol>
      </section>

      <section class="rnd-section">
        <div class="rnd-section-head">
          <h4>续作台账流水</h4>
          <span class="rnd-section-note">所有动作即时写入本机 localStorage</span>
        </div>
        <ul class="rnd-log" data-testid="round-event-log">
          <li v-for="entry in logs" :key="entry.id" :data-testid="`round-log-${entry.id}`">
            <time>{{ entry.at }}</time>
            <span class="rnd-log-kind">{{ entry.kind }}</span>
            <span>{{ entry.text }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { roundStore } from '@/api/round-service'
import {
  bucketBlockerFor,
  bucketBalance,
  roundSummary,
  SLIP1_ID,
  SLIP2_ID,
  type RoundResult,
} from '@/domain/fertilizer-round'

const state = roundStore.state

const message = ref<{ ok: boolean; text: string } | null>(null)
const fertGrams = ref<string>('')
const claimBucket = ref<string>('B-NEW')
const claimLiters = ref<string>('2')
const showHandover = ref(false)
const resetArmed = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined

const locked = computed(() => state.value.session.exited)
const summary = computed(() => roundSummary(state.value))
const s1 = computed(() => state.value.slips.find((slip) => slip.id === SLIP1_ID)!)
const s2 = computed(() => state.value.slips.find((slip) => slip.id === SLIP2_ID)!)

const bucketsView = computed(() =>
  state.value.buckets.map((bucket) => {
    const blocker = bucketBlockerFor(state.value, bucket.id, SLIP2_ID)
    return {
      bucket,
      balance: bucketBalance(state.value, bucket.id),
      blockerForS2: blocker,
      blockerSlipCode: blocker ? state.value.slips.find((slip) => slip.id === blocker.slipId)?.code : undefined,
    }
  }),
)

const logs = computed(() => [...state.value.logs].reverse())

function ledgerFor(bucketId: string) {
  return state.value.ledger.filter((event) => event.bucketId === bucketId).slice().reverse()
}

function slipCode(slipId: string): string {
  return state.value.slips.find((slip) => slip.id === slipId)?.code ?? slipId
}

function bucketName(bucketId: string): string {
  return state.value.buckets.find((bucket) => bucket.id === bucketId)?.name ?? bucketId
}

function flash(result: RoundResult): void {
  message.value = { ok: result.ok, text: result.message }
}

function onExit(): void {
  flash(roundStore.exit())
}

function onResume(): void {
  flash(roundStore.resume())
}

function onApplyNext(): void {
  flash(roundStore.requestNextSlip())
}

function onSaveFert(): void {
  const result = roundStore.saveFertilizer(SLIP2_ID, fertGrams.value)
  flash(result)
  if (result.ok) fertGrams.value = ''
}

function onClaim(): void {
  flash(
    roundStore.claim({
      slipId: SLIP2_ID,
      bucketId: claimBucket.value,
      liters: claimLiters.value,
    }),
  )
}

function onAttemptOld(): void {
  flash(
    roundStore.claim({
      slipId: SLIP2_ID,
      bucketId: 'B-OLD',
      liters: claimLiters.value || '1',
    }),
  )
}

function onSync(): void {
  flash(roundStore.syncDeviceReceipts())
}

function onResendFirst(): void {
  const uploaded = state.value.receipts.some((receipt) => receipt.id === 'RC-N4-S1-01')
  flash(uploaded ? roundStore.resendReceipt('RC-N4-S1-01') : roundStore.syncDeviceReceipts())
}

function onResend(receiptId: string): void {
  flash(roundStore.resendReceipt(receiptId))
}

function onRefresh(): void {
  roundStore.refresh()
  message.value = { ok: true, text: '已重新读取本机保存的续作台账与浇水员手机离线队列。' }
}

function onReset(): void {
  if (!resetArmed.value) {
    resetArmed.value = true
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = setTimeout(() => {
      resetArmed.value = false
    }, 5000)
    return
  }
  if (resetTimer) clearTimeout(resetTimer)
  resetArmed.value = false
  fertGrams.value = ''
  claimBucket.value = 'B-NEW'
  claimLiters.value = '2'
  showHandover.value = false
  flash(roundStore.resetScenario())
}
</script>

<style scoped>
.rnd-panel { display: flex; flex-direction: column; gap: 14px; }
.rnd-panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.rnd-kicker { margin: 0 0 4px; font-size: 12px; letter-spacing: 0.08em; color: #708c70; font-weight: 700; }
.rnd-title { margin: 0; font-size: 22px; color: #163e32; }
.rnd-sub { margin: 6px 0 0; color: #50665e; font-size: 13px; max-width: 720px; line-height: 1.7; }
.rnd-head-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.rnd-reset-armed { border-color: #b42318 !important; color: #b42318 !important; }
.rnd-message { margin: 0; padding: 10px 14px; border-radius: 8px; font-size: 13px; line-height: 1.6; border: 1px solid; }
.rnd-message.is-ok { background: #eef7f0; border-color: #b7dcc2; color: #175849; }
.rnd-message.is-err { background: #fdf1ef; border-color: #f0c4bd; color: #b42318; }

.rnd-plan-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; padding: 16px 18px; }
.rnd-plan-id { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.rnd-plan-code { background: #173c32; color: #e7f2e9; font-weight: 700; border-radius: 6px; padding: 3px 10px; font-size: 13px; font-family: 'IBM Plex Mono', monospace; }
.rnd-plan-name { font-size: 13px; color: #50665e; }
.rnd-plan-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.rnd-stat { background: #f4f8f4; border-radius: 10px; padding: 12px 14px; border-top: 3px solid #708c70; }
.rnd-stat-label { display: block; font-size: 12px; color: #50665e; margin-bottom: 4px; }
.rnd-stat-value { font: 600 26px/1.2 'IBM Plex Mono', monospace; color: #163e32; }
.rnd-stat-value small { font-size: 13px; font-weight: 400; margin-left: 3px; color: #50665e; }
.rnd-remain { color: #ab6e29; }
.rnd-progress { height: 10px; background: #e6ede7; border-radius: 999px; overflow: hidden; margin: 14px 0 10px; }
.rnd-progress-bar { height: 100%; background: linear-gradient(90deg, #708c70, #175849); border-radius: 999px; transition: width .3s; }
.rnd-plan-guard { margin: 0; font-size: 12.5px; color: #344e40; line-height: 1.7; }

.rnd-slip-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 14px; }
.rnd-slip-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; }
.rnd-slip-card.is-done { border-left: 5px solid #22c55e; }
.rnd-slip-head { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
.rnd-slip-code { font-family: 'IBM Plex Mono', monospace; font-size: 12px; background: #e6ede7; color: #344e40; border-radius: 5px; padding: 2px 8px; }
.rnd-slip-head h4 { margin: 6px 0 0; font-size: 16px; color: #192e27; }
.rnd-badge { display: inline-block; font-size: 12px; border-radius: 999px; padding: 3px 10px; white-space: nowrap; background: #eef2f7; color: #50665e; }
.rnd-badge.is-done { background: #e3f4e8; color: #175849; }
.rnd-badge.is-active { background: #e7eefc; color: #1f4e9c; }
.rnd-badge.is-warn { background: #fdf3e3; color: #9a5b12; }
.rnd-slip-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; margin: 0; }
.rnd-slip-facts dt { font-size: 12px; color: #50665e; }
.rnd-slip-facts dd { margin: 2px 0 0; font-size: 14px; color: #192e27; }
.rnd-lock-line { margin: 0; font-size: 12.5px; background: #f4f8f4; border: 1px dashed #9eafa4; border-radius: 8px; padding: 8px 10px; color: #344e40; }
.rnd-water-state { font-size: 13px; line-height: 1.7; color: #344e40; }
.rnd-water-state p { margin: 4px 0; }
.rnd-ok-text { color: #175849 !important; }
.rnd-wait-text { color: #9a5b12 !important; }
.rnd-apply-block { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; border-top: 1px dashed #cfdbd5; padding-top: 12px; }
.rnd-handoff-text { margin: 0; font-size: 13.5px; line-height: 1.8; color: #192e27; }
.rnd-s2-actions { display: flex; flex-direction: column; gap: 12px; border-top: 1px dashed #cfdbd5; padding-top: 12px; }
.rnd-form { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.rnd-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #50665e; flex: 1 1 220px; min-width: 0; }
.rnd-field input, .rnd-field select { font: inherit; border: 1px solid #9eafa4; border-radius: 6px; padding: 8px; width: 100%; background: #fff; color: #192e27; }
.rnd-liters-field { flex: 0 0 120px; }
.rnd-app-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.rnd-app-list li { display: flex; gap: 10px; justify-content: space-between; font-size: 12.5px; background: #f4f8f4; border-radius: 6px; padding: 6px 10px; color: #344e40; }
.rnd-claim-block { border-top: 1px solid #e6ede7; padding-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.rnd-claim-block h5 { margin: 0; font-size: 14px; color: #163e32; }
.rnd-claim-form { align-items: flex-end; }
.rnd-old-attempt { align-self: flex-start; font-size: 12.5px; min-height: 34px; }
.rnd-hint { margin: 0; font-size: 12px; color: #50665e; line-height: 1.7; }

.rnd-section { background: transparent; display: flex; flex-direction: column; gap: 10px; }
.rnd-section-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.rnd-section-head h4 { margin: 0; font-size: 17px; color: #163e32; }
.rnd-section-note { font-size: 12px; color: #50665e; }
.rnd-bucket-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
.rnd-bucket-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
.rnd-bucket-card.is-frozen { border-color: #e0b37e; background: #fffdf8; }
.rnd-bucket-card header { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
.rnd-bucket-card h5 { margin: 0; font-size: 15px; color: #192e27; }
.rnd-bucket-code { margin: 3px 0 0; font-size: 12px; color: #50665e; }
.rnd-balance-line { margin: 0; font-size: 13px; color: #344e40; }
.rnd-balance { font: 600 22px/1.2 'IBM Plex Mono', monospace; color: #175849; }
.rnd-balance-extra { color: #9a5b12; font-size: 12px; }
.rnd-bucket-note { margin: 0; font-size: 12px; color: #50665e; line-height: 1.6; }
.rnd-ledger { list-style: none; margin: 0; padding: 0; border-top: 1px solid #e6ede7; }
.rnd-ledger li { display: grid; grid-template-columns: 86px 64px 74px 1fr; gap: 6px; align-items: center; padding: 6px 0; border-bottom: 1px solid #f0f4f1; font-size: 12px; }
.rnd-ledger-time { color: #50665e; font-family: 'IBM Plex Mono', monospace; }
.rnd-ledger-type { border-radius: 4px; padding: 1px 6px; text-align: center; font-size: 11px; background: #eef2f7; color: #50665e; }
.rnd-ledger-type.is-补入 { background: #e3f4e8; color: #175849; }
.rnd-ledger-type.is-领出 { background: #fdeede; color: #9a5b12; }
.rnd-ledger-type.is-期初结存 { background: #e6ede7; color: #344e40; }
.rnd-delta-plus { color: #175849; font-family: 'IBM Plex Mono', monospace; }
.rnd-delta-minus { color: #b45309; font-family: 'IBM Plex Mono', monospace; }
.rnd-ledger-memo { color: #344e40; line-height: 1.5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.rnd-sync-bar { display: flex; justify-content: space-between; gap: 16px; align-items: center; flex-wrap: wrap; background: #fff; border: 1px solid #cfdbd5; border-left: 5px solid #1f6feb; border-radius: 12px; padding: 14px 16px; }
.rnd-sync-copy { flex: 1 1 360px; font-size: 13px; color: #344e40; line-height: 1.7; }
.rnd-sync-copy p { margin: 4px 0 0; }
.rnd-sync-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.rnd-table { font-size: 12.5px; }
.rnd-muted { color: #50665e; font-size: 11.5px; }
.rnd-receipt-list { display: flex; flex-direction: column; gap: 8px; }
.rnd-receipt-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 10px; padding: 10px 14px; display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 13px; }
.rnd-receipt-card p { margin: 4px 0 0; width: 100%; color: #344e40; }

.rnd-handover-modal { width: min(860px, 100%); }
.rnd-handover-plan { font-size: 13px; color: #344e40; line-height: 1.8; }
.rnd-handover-rule { background: #f4f8f4; border-radius: 8px; padding: 10px 12px; font-size: 13px; line-height: 1.8; color: #163e32; }

.rnd-guide { background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; padding: 16px 18px; }
.rnd-steps { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; line-height: 1.8; color: #344e40; }
.rnd-log { list-style: none; margin: 0; padding: 0; background: #fff; border: 1px solid #cfdbd5; border-radius: 12px; max-height: 320px; overflow-y: auto; }
.rnd-log li { display: grid; grid-template-columns: 150px 56px 1fr; gap: 10px; padding: 8px 14px; border-bottom: 1px solid #f0f4f1; font-size: 12.5px; line-height: 1.6; color: #344e40; align-items: baseline; }
.rnd-log time { color: #50665e; font-family: 'IBM Plex Mono', monospace; font-size: 11.5px; }
.rnd-log-kind { background: #e6ede7; color: #344e40; border-radius: 4px; padding: 1px 6px; text-align: center; font-size: 11px; }

.rnd-lock { display: grid; place-items: center; min-height: 60vh; }
.rnd-lock-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 16px; padding: 32px 28px; max-width: 560px; text-align: center; box-shadow: 0 20px 50px rgb(23 60 50 / 12%); display: flex; flex-direction: column; gap: 14px; align-items: center; }
.rnd-lock-icon { font-size: 40px; }
.rnd-lock-card h3 { margin: 0; font-size: 20px; color: #163e32; }
.rnd-lock-desc { margin: 0; font-size: 14px; line-height: 1.9; color: #344e40; }
.rnd-lock-resume { font-size: 15px; padding: 12px 22px; }
.rnd-lock-device { font-size: 13px; color: #175849; }

@media (max-width: 720px) {
  .rnd-plan-stats { grid-template-columns: 1fr; }
  .rnd-ledger li { grid-template-columns: 78px 58px 64px 1fr; }
  .rnd-log li { grid-template-columns: 1fr; gap: 2px; }
  .rnd-head-actions .btn { flex: 1 1 auto; }
  .rnd-liters-field { flex: 1 1 100%; }
}
</style>

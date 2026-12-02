/* N4 分次施肥续作 —— 真机浏览器端到端演练（Playwright + Chromium）。
 * 按任务描述的操作顺序驱动 UI，并核对 DOM 文案 / testid / localStorage 三层事实。 */
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const results = []
let fatalError = null
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond) })
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `\n        detail: ${detail}`}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/workspace/verify/apt-libs/usr/lib/aarch64-linux-gnu:/workspace/verify/apt-libs/lib/aarch64-linux-gnu' },
})
const context = await browser.newContext({ viewport: { width: 1366, height: 950 } })
const p = await context.newPage()
const dp = await context.newPage()
p.on('console', (msg) => { if (msg.type() === 'error') console.log('  [browser-console-error]', msg.text().slice(0, 200)) })
p.on('pageerror', (err) => console.log('  [pageerror]', err.message.slice(0, 200)))

try {
  // ── 0. 另一部手机先就位：第一笔 2 升只在浇水员离线端可见 ──────────────────────
  await dp.goto(`${BASE}/waterer/device`, { waitUntil: 'networkidle' })
  await dp.waitForSelector('[data-testid="device-receipt-RC-N4-S1-01"]', { timeout: 10000 })
  const devLiters = (await dp.locator('[data-testid="device-receipt-RC-N4-S1-01-liters"]').textContent()).trim()
  check('浇水员手机可见第一笔回执 2 升', devLiters.includes('2'), devLiters)
  const devStatus0 = (await dp.locator('[data-testid="device-receipt-RC-N4-S1-01-status"]').textContent()).trim()
  check('该回执初始为「离线待传」', devStatus0 === '离线待传', devStatus0)

  // ── 1. 施肥页（/fertilizer 内嵌续作面板）初始事实 ────────────────────────────
  await p.goto(`${BASE}/fertilizer`, { waitUntil: 'networkidle' })
  await p.waitForSelector('[data-testid="round-panel"]', { timeout: 10000 })
  const planTotal = (await p.locator('[data-testid="round-plan-total"]').textContent()).replace(/\s+/g, '')
  const planApplied0 = (await p.locator('[data-testid="round-plan-applied"]').textContent()).replace(/\s+/g, '')
  const planRemain0 = (await p.locator('[data-testid="round-plan-remaining"]').textContent()).replace(/\s+/g, '')
  check('N4 计划 40 克', planTotal.includes('40'), planTotal)
  check('初始已施 15 克', planApplied0.includes('15'), planApplied0)
  check('初始剩余 25 克', planRemain0.includes('25'), planRemain0)
  check('第一份卡片显示已施 15 克', (await p.locator('[data-testid="round-s1-applied"]').textContent()).includes('15'))
  check('第一份锁定标记存在', await p.locator('[data-testid="round-s1-locked"]').count() === 1)
  check('原桶 B-OLD 可用 4 升（6 期初 - S1 实领 2）', (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === '4')
  check('新补桶 B-NEW 可用 3 升', (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === '3')
  check('S1 回执状态提示尚未上传', /尚未收到|尚未上传|未上传|待上传/.test(await p.locator('[data-testid="round-s1-receipt-state"]').textContent()))
  check('上传前施肥面板没有已上传回执卡片', await p.locator('[data-testid^="round-receipt-RC-"]').count() === 0)

  const entriesBefore = await p.evaluate(() => JSON.parse(localStorage.getItem('nursery-marker:entries') || '{}'))
  const waterLinksBefore = (entriesBefore.water || []).filter((r) => String(r._roundLink || '').startsWith('round-water-'))
  check('上传前浇水日志没有凭条回执镜像', waterLinksBefore.length === 0, JSON.stringify(waterLinksBefore))

  // ── 2. 退出 / 锁屏 → 刷新 → 恢复，第一份 15 克不重复 ─────────────────────────
  await p.click('[data-testid="round-exit"]')
  await p.waitForSelector('[data-testid="round-lock-screen"]', { timeout: 5000 })
  check('点退出后出现锁屏恢复屏', await p.locator('[data-testid="round-lock-screen"]').isVisible())
  await p.reload({ waitUntil: 'networkidle' })
  await p.waitForSelector('[data-testid="round-lock-screen"]', { timeout: 10000 })
  const lockText = await p.locator('[data-testid="round-lock-screen"]').textContent()
  check('刷新后仍停在锁屏（退出状态已持久化）', true)
  check('锁屏文案保留 15 与剩余 25', lockText.includes('15') && lockText.includes('25'), lockText.slice(0, 200))
  await p.click('[data-testid="round-resume"]')
  await p.waitForSelector('[data-testid="round-panel"]', { timeout: 5000 })
  await sleep(200)
  check('恢复后第一份仍为 15 克', (await p.locator('[data-testid="round-s1-applied"]').textContent()).includes('15'))
  const s1Rows = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nursery-marker:fertilizer-round:v1'))
    return s.slips[0].applications.length
  })
  check('第一份施肥记录只有 1 笔（未因退出重复）', s1Rows === 1, String(s1Rows))

  // ── 3. 打开第二份请求 ─────────────────────────────────────────────────────
  await p.click('[data-testid="round-apply-next"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已签发第二份凭条'))
  check('申请第二份成功并签发 PZ-N4-02', (await p.locator('[data-testid="round-message"]').textContent()).includes('PZ-N4-02'))
  check('S2 状态变为已签发', (await p.locator('[data-testid="round-slip-N4-S2-status"]').textContent()).includes('已签发'))

  // ── 4. 守卫：尝试把旧桶余额发给第二份，必须被拒 ───────────────────────────────
  await p.click('[data-testid="round-claim-old-blocked-attempt"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('不得将旧桶余额再次发给下一份'))
  const guardMsg = await p.locator('[data-testid="round-message"]').textContent()
  check('旧桶试领被拒且文案点明规则', guardMsg.includes('不得将旧桶余额再次发给下一份'), guardMsg)
  check('被拒后原桶仍 4 升', (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === '4')
  check('被拒后新桶仍 3 升', (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === '3')
  check('被拒后实领记录仍只有 S1 一笔', await p.locator('tr[data-testid^="round-claim-CLM-"]').count() === 1)
  const oldOptionDisabled = await p.locator('[data-testid="round-claim-option-B-OLD"]').evaluate((el) => el.disabled)
  check('领水下拉中原桶选项为禁用', oldOptionDisabled === true, String(oldOptionDisabled))

  // ── 5. 从新补的 3 升桶 B-NEW 合法领水 2 升 ─────────────────────────────────
  await p.locator('[data-testid="round-claim-bucket"]').selectOption('B-NEW')
  await p.fill('[data-testid="round-claim-liters"]', '2')
  await p.click('[data-testid="round-claim-submit"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已登记实领 2 升'))
  check('S2 领水成功提示含实领记录号', (await p.locator('[data-testid="round-message"]').textContent()).includes('CLM-N4-S2-01'))
  check('新桶余额 3-2=1', (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === '1')
  check('原桶余额未受 S2 领水影响仍 4', (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === '4')
  const s2ClaimRow = p.locator('[data-testid="round-claim-CLM-N4-S2-01"]')
  check('S2 实领记录行存在', await s2ClaimRow.isVisible())
  check('S2 实领归属新桶且 2 升', (await s2ClaimRow.textContent()).includes('储水桶（新补）') && (await s2ClaimRow.textContent()).includes('2 升'))
  check('S2 实领初始状态「已领待核销」', (await p.locator('[data-testid="round-claim-CLM-N4-S2-01-status"]').textContent()).includes('已领待核销'))
  check('新桶台账出现 -2 领出事件', await p.locator('[data-testid="round-ledger-B-NEW"]').textContent().then((t) => t.includes('-2 升') && t.includes('PZ-N4-02')))

  // ── 6. 第二份施肥封顶：30 克拒绝，25 克合法累计到 40 ───────────────────────
  await p.fill('[data-testid="round-fert-grams"]', '30')
  await p.click('[data-testid="round-submit-fert"]')
  await p.waitForFunction(() => {
    const t = document.querySelector('[data-testid="round-message"]')?.textContent || ''
    return t.includes('40') && (t.includes('超出') || t.includes('最多可施'))
  })
  check('第二份报 30 克被封顶规则拒绝', true, await p.locator('[data-testid="round-message"]').textContent())
  check('拒绝后 S2 累计仍 0', (await p.locator('[data-testid="round-s2-applied"]').textContent()).includes('0'))
  await p.fill('[data-testid="round-fert-grams"]', '25')
  await p.click('[data-testid="round-submit-fert"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('达到计划 40 克'))
  check('第二份 25 克保存成功、全轮达到 40', (await p.locator('[data-testid="round-plan-applied"]').textContent()).replace(/\s+/g, '').includes('40'))
  check('S2 累计显示 25 克且状态已完成', (await p.locator('[data-testid="round-s2-applied"]').textContent()).includes('25') &&
    (await p.locator('[data-testid="round-slip-N4-S2-status"]').textContent()).includes('已完成'))

  // ── 7. 上传第一笔 2 升回执并核销 ─────────────────────────────────────────────
  const oldBalBeforeUpload = await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()
  const newBalBeforeUpload = await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()
  await p.click('[data-testid="round-sync-receipts"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已上传并核销'))
  const syncMsg = await p.locator('[data-testid="round-message"]').textContent()
  check('上传核销成功（含 PZ-N4-01 2 升）', syncMsg.includes('PZ-N4-01') && syncMsg.includes('2 升'), syncMsg)
  check('S1 实领状态变为已核销', (await p.locator('[data-testid="round-claim-CLM-N4-S1-01-status"]').textContent()).includes('已核销'))
  const rcCard = p.locator('[data-testid="round-receipt-RC-N4-S1-01"]')
  check('已上传回执卡片出现', await rcCard.isVisible())
  check('回执卡片金额 2 升', (await p.locator('[data-testid="round-receipt-RC-N4-S1-01-liters"]').textContent()).includes('2'))
  check('上传后原桶可用量没有多出', (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === oldBalBeforeUpload.trim() &&
    oldBalBeforeUpload.trim() === '4')
  check('上传后第二份的新桶水没有被扣掉（仍 1）', (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === newBalBeforeUpload.trim() &&
    newBalBeforeUpload.trim() === '1')
  check('S2 实领仍为已领待核销、未被 S1 核销改动', (await p.locator('[data-testid="round-claim-CLM-N4-S2-01-status"]').textContent()).includes('已领待核销'))

  const roundAfterUpload = await p.evaluate(() => JSON.parse(localStorage.getItem('nursery-marker:fertilizer-round:v1')))
  check('账面回执恰好 1 笔', roundAfterUpload.receipts.length === 1)
  check('核销记录恰好 1 条且链对', roundAfterUpload.writeoffs.length === 1 &&
    roundAfterUpload.writeoffs[0].receiptId === 'RC-N4-S1-01' &&
    roundAfterUpload.writeoffs[0].claimId === 'CLM-N4-S1-01')
  const entriesAfter = await p.evaluate(() => JSON.parse(localStorage.getItem('nursery-marker:entries') || '{}'))
  const waterMirror = (entriesAfter.water || []).filter((r) => r._roundLink === 'round-water-RC-N4-S1-01')
  check('浇水日志写入 1 条凭条消费记录（2 升 / PZ-N4-01）', waterMirror.length === 1 &&
    String(waterMirror[0]['浇水量升']) === '2' && String(waterMirror[0]['施肥凭条']) === 'PZ-N4-01', JSON.stringify(waterMirror))

  // ── 8. 重送 + 再次上传：幂等，不重复 ────────────────────────────────────────
  await p.click('[data-testid="round-resend-receipt"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('幂等'))
  check('重送提示幂等完成', true, await p.locator('[data-testid="round-message"]').textContent())
  await p.click('[data-testid="round-sync-receipts"]')
  await sleep(300)
  const resyncMsg = await p.locator('[data-testid="round-message"]').textContent()
  check('再次同步识别重复并跳过', /跳过|没有新的待上传/.test(resyncMsg), resyncMsg)
  check('回执卡片仍只有 1 张', await p.locator('article[data-testid^="round-receipt-RC-"]').count() === 1)
  const roundAfterResend = await p.evaluate(() => JSON.parse(localStorage.getItem('nursery-marker:fertilizer-round:v1')))
  check('重送后回执/核销/实领数量不变', roundAfterResend.receipts.length === 1 &&
    roundAfterResend.writeoffs.length === 1 && roundAfterResend.claims.length === 2)
  check('重送后桶余额 [原4, 新1] 不变',
    roundAfterResend.ledger.filter((e) => e.bucketId === 'B-OLD').reduce((s, e) => s + e.delta, 0) === 4 &&
    roundAfterResend.ledger.filter((e) => e.bucketId === 'B-NEW').reduce((s, e) => s + e.delta, 0) === 1)
  const entriesAfterResend = await p.evaluate(() => JSON.parse(localStorage.getItem('nursery-marker:entries') || '{}'))
  check('浇水日志凭条镜像仍只有 1 条（重送不重复登记）',
    (entriesAfterResend.water || []).filter((r) => String(r._roundLink || '').startsWith('round-water-')).length === 1)

  // ── 9. 另一部手机刷新后看到回执已上传 ───────────────────────────────────────
  await dp.reload({ waitUntil: 'networkidle' })
  await dp.waitForSelector('[data-testid="device-receipt-RC-N4-S1-01"]')
  check('浇水员手机端回执状态同步为「已上传」',
    (await dp.locator('[data-testid="device-receipt-RC-N4-S1-01-status"]').textContent()).trim() === '已上传')

  // ── 10. 共享浇水日志页能看到凭条消费的 2 升 ─────────────────────────────────
  await p.goto(`${BASE}/water`, { waitUntil: 'networkidle' })
  await p.waitForSelector('[data-module="water"] .data-table', { timeout: 10000 })
  const waterRow = p.locator('[data-module="water"] .table-scroll tbody tr', { hasText: 'RC-N4-S1-01' })
  check('浇水日志页出现 RC-N4-S1-01 行', await waterRow.count() === 1)
  const waterRowText = await waterRow.first().textContent()
  check('该行含 2 升与凭条 PZ-N4-01', waterRowText.includes('2') && waterRowText.includes('PZ-N4-01'), waterRowText.replace(/\s+/g, ' ').slice(0, 300))

  // ── 11. 施肥记录页通用表保留两份凭条的肥记录 ────────────────────────────────
  await p.goto(`${BASE}/fertilizer`, { waitUntil: 'networkidle' })
  await p.waitForSelector('[data-testid="round-panel"]')
  const fertTable = p.locator('[data-module="fertilizer"] > .table-scroll table')
  const s1FertRow = fertTable.locator('tbody tr', { hasText: 'PZ-N4-01' })
  const s2FertRow = fertTable.locator('tbody tr', { hasText: 'PZ-N4-02' })
  check('施肥记录表含第一份 PZ-N4-01 / 15 克', (await s1FertRow.count()) === 1 && (await s1FertRow.first().textContent()).includes('15'))
  check('施肥记录表含第二份 PZ-N4-02 / 25 克', (await s2FertRow.count()) === 1 && (await s2FertRow.first().textContent()).includes('25'))

  // ── 12. 独立手机续作路由 + 整页刷新：第一份原水与肥记录仍在 ─────────────────
  await p.goto(`${BASE}/fertilizer/continue`, { waitUntil: 'networkidle' })
  await p.waitForSelector('[data-testid="round-route"] [data-testid="round-panel"]', { timeout: 10000 })
  check('独立续作路由可打开', await p.locator('[data-testid="round-route"]').isVisible())
  check('刷新后第一份 15 克仍保留', (await p.locator('[data-testid="round-s1-applied"]').textContent()).includes('15'))
  check('刷新后 S1 核销状态保留', (await p.locator('[data-testid="round-claim-CLM-N4-S1-01-status"]').textContent()).includes('已核销'))
  const rcLitersAfterReload = await p.locator('[data-testid="round-receipt-RC-N4-S1-01-liters"]').textContent()
  check('刷新后回执卡片与 2 升保留', rcLitersAfterReload.includes('2'), rcLitersAfterReload)
  check('刷新后两份实领记录都在（S1 原桶 / S2 新桶）',
    await p.locator('[data-testid="round-claim-CLM-N4-S1-01"]').count() === 1 &&
    await p.locator('[data-testid="round-claim-CLM-N4-S2-01"]').count() === 1)
  check('刷新后桶余额仍为原 4 / 新 1',
    (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === '4' &&
    (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === '1')

  // ── 13. 交班凭条弹窗内容 ────────────────────────────────────────────────────
  await p.click('[data-testid="round-handover-open"]')
  await p.waitForSelector('[data-testid="round-handover-modal"]')
  const ho = await p.locator('[data-testid="round-handover-content"]').textContent()
  check('交班凭条写明 15 不得重复、40 上限、旧桶不发下一份',
    ho.includes('15') && ho.includes('40') && ho.includes('不得将旧桶余额再次发给下一份'), ho)
  await p.click('[data-testid="round-handover-close"]')

  // ── 14. 重置场景恢复初始数字（便于重复演练） ─────────────────────────────────
  await p.click('[data-testid="round-reset"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-reset"]')?.textContent?.includes('再点一次'))
  await p.click('[data-testid="round-reset"]')
  await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已重置'))
  check('重置后 S2 回到待申请、剩余 25', (await p.locator('[data-testid="round-slip-N4-S2-status"]').textContent()).includes('待申请') &&
    (await p.locator('[data-testid="round-plan-remaining"]').textContent()).includes('25'))
  check('重置后回执卡片清空、桶余额回初始 [4,3]',
    await p.locator('[data-testid^="round-receipt-RC-"]').count() === 0 &&
    (await p.locator('[data-testid="round-bucket-B-OLD-balance"]').textContent()).trim() === '4' &&
    (await p.locator('[data-testid="round-bucket-B-NEW-balance"]').textContent()).trim() === '3')

  // ── 15. 移动端窄屏可用 ─────────────────────────────────────────────────────
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mp = await mobile.newPage()
  await mp.goto(`${BASE}/fertilizer/continue`, { waitUntil: 'networkidle' })
  await mp.waitForSelector('[data-testid="round-panel"]')
  check('390px 窄屏下面板与申请按钮可见可点', await mp.locator('[data-testid="round-apply-next"]').isVisible())
  await mp.click('[data-testid="round-apply-next"]')
  await mp.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已签发'))
  check('窄屏申请第二份流程可用', true)
  await mobile.close()
} catch (err) {
  fatalError = err
  check('E2E 脚本未抛异常', false, err?.stack || String(err))
  await p.screenshot({ path: '/workspace/verify/e2e-error.png', fullPage: true }).catch(() => {})
} finally {
  await context.close()
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n===== E2E 结果：${results.length - failed.length}/${results.length} 通过 =====`)
if (fatalError) console.log('致命异常：', fatalError && fatalError.message)
if (failed.length || fatalError) {
  console.log('失败项：')
  for (const f of failed) console.log(' -', f.name)
  process.exit(1)
}
console.log('E2E_ALL_PASS')

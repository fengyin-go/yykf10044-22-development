import { chromium } from 'playwright'
const BASE = 'http://127.0.0.1:5173'
const libs = '/workspace/verify/apt-libs/usr/lib/aarch64-linux-gnu:/workspace/verify/apt-libs/lib/aarch64-linux-gnu'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: libs } })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
const p = await ctx.newPage()

await p.goto(`${BASE}/fertilizer`, { waitUntil: 'networkidle' })
await p.waitForSelector('[data-testid="round-panel"]')
await p.screenshot({ path: '/workspace/verify/shot-1-fertilizer-initial.png', fullPage: true })

await p.click('[data-testid="round-apply-next"]')
await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已签发'))
await p.locator('[data-testid="round-claim-bucket"]').selectOption('B-NEW')
await p.fill('[data-testid="round-claim-liters"]', '2')
await p.click('[data-testid="round-claim-submit"]')
await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已登记实领'))
await p.fill('[data-testid="round-fert-grams"]', '25')
await p.click('[data-testid="round-submit-fert"]')
await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('达到计划 40'))
await p.click('[data-testid="round-sync-receipts"]')
await p.waitForFunction(() => document.querySelector('[data-testid="round-message"]')?.textContent?.includes('已上传并核销'))
await p.click('[data-testid="round-resend-receipt"]')
await p.waitForTimeout(400)
await p.screenshot({ path: '/workspace/verify/shot-2-fertilizer-flow.png', fullPage: true })

await p.goto(`${BASE}/water`, { waitUntil: 'networkidle' })
await p.waitForSelector('[data-module="water"] .data-table')
await p.screenshot({ path: '/workspace/verify/shot-3-water-log.png', fullPage: true })

const d = await ctx.newPage()
await d.goto(`${BASE}/waterer/device`, { waitUntil: 'networkidle' })
await d.waitForSelector('[data-testid="device-receipt-RC-N4-S1-01"]')
await d.screenshot({ path: '/workspace/verify/shot-4-device.png', fullPage: true })

const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const mp = await mctx.newPage()
await mp.goto(`${BASE}/fertilizer/continue`, { waitUntil: 'networkidle' })
await mp.waitForSelector('[data-testid="round-panel"]')
await mp.screenshot({ path: '/workspace/verify/shot-5-mobile.png', fullPage: true })

await browser.close()
console.log('SHOTS_OK')

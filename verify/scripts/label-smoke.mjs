import { chromium } from 'playwright'
const libs = '/workspace/verify/apt-libs/usr/lib/aarch64-linux-gnu:/workspace/verify/apt-libs/lib/aarch64-linux-gnu'
const b = await chromium.launch({ headless: true, args: ['--no-sandbox'], env: { ...process.env, LD_LIBRARY_PATH: libs } })
const p = await (await b.newContext()).newPage()
await p.goto('http://127.0.0.1:5173/fertilizer', { waitUntil: 'networkidle' })
await p.waitForSelector('[data-testid="round-apply-next"]')
const label = (await p.locator('[data-testid="round-apply-next"]').textContent()).replace(/\s+/g, '')
console.log('APPLY_LABEL:', label)
const entry = (await p.locator('[data-testid="fertilizer-mobile-entry"]').textContent()).replace(/\s+/g, '')
console.log('ENTRY_LABEL_HAS_手机续作入口:', entry.includes('手机续作入口'))
await b.close()

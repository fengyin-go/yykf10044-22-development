import { chromium } from 'playwright'
const libs = '/workspace/verify/apt-libs/usr/lib/aarch64-linux-gnu:/workspace/verify/apt-libs/lib/aarch64-linux-gnu'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: libs } })
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
console.log('TITLE:', await page.title())
console.log('H1:', (await page.locator('h2').first().textContent()).trim())
await browser.close()
console.log('LAUNCH_OK')

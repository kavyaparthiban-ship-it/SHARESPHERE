import { chromium } from 'playwright-core'

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:5000'
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const out = []

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const errors = []
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`) })
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))

async function visit(path, expected) {
  const response = await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
  const body = await page.locator('body').innerText()
  if (!body.includes(expected)) throw new Error(`${path}: expected text "${expected}" not found`)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (overflow > 3) errors.push(`${path}: horizontal overflow ${overflow}px`)
  out.push(`${response.status()} ${path} · ${expected}`)
}

async function login(email, password, destination) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.waitForURL(`**${destination}`, { timeout: 15000 })
  out.push(`login ${email} → ${new URL(page.url()).pathname}`)
}

try {
  for (const [path, text] of [
    ['/', 'Good food deserves a better destination.'],
    ['/explore', 'Find surplus food near you.'],
    ['/impact', 'Transparent by design.'],
    ['/login', 'Sign in to ShareSphere'],
    ['/register', 'Create your account'],
    ['/how-it-works', 'How it works'],
    ['/about', 'Built around a simple belief.'],
    ['/contact', 'Contact'],
    ['/privacy', 'Privacy policy'],
    ['/terms', 'Terms of service'],
    ['/donations/1', 'About this donation'],
  ]) await visit(path, text)

  await login('donor@sharesphere.test', 'Demo123!', '/donor/overview')
  for (const [path, text] of [
    ['/donor/overview', 'Active Donations'],
    ['/donor/donations', 'My Donations'],
    ['/donor/create', 'Food safety reminder'],
    ['/donor/requests', 'Donation Requests'],
    ['/donor/pickups', 'Pickup Tracking'],
    ['/donor/impact', 'Impact Reports'],
    ['/donor/profile', 'Account status'],
  ]) await visit(path, text)

  await login('recipient@sharesphere.test', 'Demo123!', '/recipient/overview')
  for (const [path, text] of [
    ['/recipient/overview', 'Recommended for you'],
    ['/recipient/requests', 'My Requests'],
    ['/recipient/pickups', 'Confirmed Pickups'],
    ['/recipient/history', 'Pickup History'],
    ['/recipient/profile', 'Account status'],
  ]) await visit(path, text)

  await login('admin@sharesphere.test', 'Admin123!', '/admin/overview')
  for (const [path, text] of [
    ['/admin/overview', 'Platform overview'],
    ['/admin/users', 'Manage Users'],
    ['/admin/verifications', 'Organization verification'],
    ['/admin/donations', 'Donation Listings'],
    ['/admin/requests', 'Request Monitor'],
    ['/admin/pickups', 'Pickup Monitor'],
    ['/admin/reports', 'Reports & Statistics'],
  ]) await visit(path, text)

  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, text] of [
    ['/', 'Good food deserves a better destination.'],
    ['/explore', 'Find surplus food near you.'],
    ['/admin/overview', 'Platform overview'],
  ]) await visit(path, text)

  await page.screenshot({ path: 'C:\\Users\\KiTE\\AppData\\Local\\Temp\\opencode\\sharesphere-mobile.png', fullPage: true })
  console.log(out.join('\n'))
  if (errors.length) {
    console.error('\nISSUES:\n' + errors.join('\n'))
    process.exitCode = 1
  } else {
    console.log('\nNo console errors or overflow detected.')
  }
} catch (err) {
  console.error(out.join('\n'))
  console.error('SMOKE FAILED:', err.message)
  if (errors.length) console.error(errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
}

import { chromium } from 'playwright-core'

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:5000'
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const stamp = Date.now()
const donorEmail = `newdonor${stamp}@sharesphere.test`
const recipientEmail = `newrecipient${stamp}@sharesphere.test`
const orgName = `Automation NGO ${stamp}`
const title = `Automation surplus ${stamp}`
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const log = []
const errors = []

async function ctx() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  return { context, page }
}
const input = (page, label) => page.locator(`xpath=//label[contains(normalize-space(),'${label}')]/following-sibling::input | //label[contains(normalize-space(),'${label}')]/following-sibling::div/input`).first()
const select = (page, label) => page.locator(`xpath=//label[contains(normalize-space(),'${label}')]/following-sibling::select`).first()
const textarea = (page, label) => page.locator(`xpath=//label[contains(normalize-space(),'${label}')]/following-sibling::textarea`).first()
const localDateTime = (hours) => {
  const d = new Date(Date.now() + hours * 3600000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

async function signIn(page, email, password, destination) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.waitForURL(`**${destination}`)
  log.push(`signed in ${email}`)
}

try {
  // 1. Register a new donor and publish a donation.
  const { page: donor } = await ctx()
  await donor.goto(`${BASE}/register`, { waitUntil: 'networkidle' })
  await input(donor, 'Full name').fill('Automation Donor')
  await input(donor, 'Organization / business name').fill('Automation Kitchen')
  await input(donor, 'Email address').fill(donorEmail)
  await input(donor, 'Phone number').fill('+1 503 555 0199')
  await input(donor, 'Password').fill('Demo123!')
  await input(donor, 'Address').fill('100 Test Street, Portland, OR')
  await donor.locator('input[type=checkbox]').check()
  await donor.getByRole('button', { name: 'Create account' }).click()
  await donor.waitForURL('**/donor/overview', { timeout: 15000 })
  log.push('registered donor via UI')

  await donor.goto(`${BASE}/donor/create`, { waitUntil: 'networkidle' })
  await input(donor, 'Title').fill(title)
  await select(donor, 'Category').selectOption('Bakery')
  await textarea(donor, 'Description').fill('Freshly baked bread surplus for local organizations.')
  await input(donor, 'Quantity').fill('12')
  await input(donor, 'Pickup deadline').fill(localDateTime(24))
  await input(donor, 'Pickup address').fill('100 Test Street, Portland, OR')
  await input(donor, 'Latitude').fill('45.5152')
  await input(donor, 'Longitude').fill('-122.6784')
  await donor.getByRole('button', { name: 'Publish donation' }).click()
  await donor.waitForURL('**/donor/donations', { timeout: 15000 })
  await donor.getByText(title).first().waitFor()
  log.push('created donation via UI')

  const donationId = await donor.locator('table tbody tr').filter({ hasText: title }).first().locator('a').first().getAttribute('href').then((h) => h.split('/').pop())
  await donor.goto(`${BASE}/explore`, { waitUntil: 'networkidle' })
  await donor.fill('#q', title)
  await donor.getByText(title).first().waitFor()
  log.push('donation appears in Explore with search filter')

  // 2. Recipient requests it.
  const { page: recipient } = await ctx()
  await signIn(recipient, 'recipient@sharesphere.test', 'Demo123!', '/recipient/overview')
  await recipient.goto(`${BASE}/donations/${donationId}`, { waitUntil: 'networkidle' })
  await recipient.getByRole('button', { name: 'Request Donation' }).click()
  await recipient.fill('#qty', '5')
  await recipient.fill('#preference', localDateTime(20))
  await recipient.fill('#message', 'We can collect this tomorrow morning.')
  await recipient.getByRole('button', { name: 'Submit request' }).click()
  await recipient.waitForURL('**/recipient/requests', { timeout: 15000 })
  await recipient.getByText(title).first().waitFor()
  log.push('recipient submitted request via UI')

  // 3. Donor notifications, accept, schedule and complete pickup.
  await donor.goto(`${BASE}/donor/requests`, { waitUntil: 'networkidle' })
  await donor.locator('.notify-wrap button').first().click()
  await donor.getByText('New request for').first().waitFor()
  await donor.getByRole('button', { name: 'Mark all read' }).click()
  log.push('notification list and mark-all-read work')

  const card = donor.locator('.dash-panel').filter({ hasText: title }).first()
  await card.getByRole('button', { name: 'Accept' }).click()
  await card.getByRole('button', { name: 'Confirm schedule' }).click()
  await donor.locator('.modal input[type=datetime-local]').fill(localDateTime(18))
  await donor.getByRole('button', { name: 'Confirm pickup' }).click()
  await card.getByRole('button', { name: 'Ready for pickup' }).waitFor()
  await card.getByRole('button', { name: 'Ready for pickup' }).click()
  await card.getByRole('button', { name: 'Handed over' }).click()
  await card.getByRole('button', { name: 'Complete' }).click()
  log.push('donor accepted, scheduled and completed pickup via UI')

  // 4. Register a new recipient, then have an admin verify the organization.
  const { page: pendingRecipient } = await ctx()
  await pendingRecipient.goto(`${BASE}/register`, { waitUntil: 'networkidle' })
  await pendingRecipient.getByRole('button', { name: 'I represent an organization' }).click()
  await input(pendingRecipient, 'Full name').fill('Automation Recipient')
  await input(pendingRecipient, 'Organization / business name').fill(orgName)
  await input(pendingRecipient, 'Email address').fill(recipientEmail)
  await input(pendingRecipient, 'Phone number').fill('+1 503 555 0188')
  await input(pendingRecipient, 'Password').fill('Demo123!')
  await input(pendingRecipient, 'Address').fill('200 Test Avenue, Portland, OR')
  await select(pendingRecipient, 'Organization type').selectOption('NGO')
  await input(pendingRecipient, 'Approximate weekly capacity').fill('150')
  await textarea(pendingRecipient, 'Registration details').fill('Automation test registration reference 12345.')
  await pendingRecipient.locator('input[type=checkbox]').check()
  await pendingRecipient.getByRole('button', { name: 'Create account' }).click()
  await pendingRecipient.waitForURL('**/recipient/overview', { timeout: 15000 })
  await pendingRecipient.goto(`${BASE}/donations/2`, { waitUntil: 'networkidle' })
  await pendingRecipient.getByText('awaiting verification').waitFor()
  log.push('registered recipient with verification pending via UI')

  const { page: admin } = await ctx()
  await signIn(admin, 'admin@sharesphere.test', 'Admin123!', '/admin/overview')
  await admin.goto(`${BASE}/admin/verifications`, { waitUntil: 'networkidle' })
  const pending = admin.locator('.dash-panel').filter({ hasText: orgName }).first()
  await pending.getByRole('button', { name: 'Review application' }).click()
  await admin.locator('.modal textarea').fill('Verified for workflow test.')
  await admin.getByRole('button', { name: 'Approve' }).click()
  await admin.getByText(orgName).first().waitFor()
  log.push('admin verified pending organization via UI')

  await pendingRecipient.reload({ waitUntil: 'networkidle' })
  await pendingRecipient.getByRole('button', { name: 'Request Donation' }).waitFor()
  log.push('recipient can request after verification')

  console.log(log.join('\n'))
  if (errors.length) { console.error('\nISSUES:\n' + errors.join('\n')); process.exitCode = 1 }
  else console.log('\nAll workflow checks passed with no browser errors.')
} catch (err) {
  console.log(log.join('\n'))
  console.error('WORKFLOW FAILED:', err.message)
  if (errors.length) console.error(errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
}

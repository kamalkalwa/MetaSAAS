import { chromium } from 'playwright';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE = 'http://localhost:3001';
const API = 'http://localhost:4001';
const OUT = __dirname;

// ── Mock data ────────────────────────────────────────────────────
const MOCK_ENTITIES = [
  {
    name: "Contact", pluralName: "Contacts", description: "People and leads tracked in your CRM",
    fields: [
      { name: "name", type: "text", required: true },
      { name: "email", type: "email", required: true },
      { name: "company", type: "text" },
    ],
    ui: { icon: "users" }, workflows: [],
  },
  {
    name: "Company", pluralName: "Companies", description: "Organizations and accounts you work with",
    fields: [
      { name: "name", type: "text", required: true },
      { name: "industry", type: "text" },
    ],
    ui: { icon: "building" }, workflows: [],
  },
  {
    name: "Task", pluralName: "Tasks", description: "Work items and action items for your team",
    fields: [
      { name: "title", type: "text", required: true },
      { name: "status", type: "enum", options: ["todo", "in_progress", "done"] },
      { name: "priority", type: "enum", options: ["low", "medium", "high"] },
    ],
    ui: { icon: "check-square" },
    workflows: [{ field: "status", transitions: { todo: ["in_progress"], in_progress: ["done", "todo"], done: [] } }],
  },
];

const ENTITY_LIST_DATA = {
  contacts: {
    data: [
      { id: "c-001", name: "Alice Johnson", email: "alice@acme.com", company: "Acme Corp", createdAt: new Date(Date.now() - 3600000).toISOString(), updatedAt: new Date(Date.now() - 1800000).toISOString() },
      { id: "c-002", name: "Bob Chen", email: "bob@globex.com", company: "Globex", createdAt: new Date(Date.now() - 7200000).toISOString(), updatedAt: new Date(Date.now() - 3600000).toISOString() },
      { id: "c-003", name: "Carol Smith", email: "carol@initech.com", company: "Initech", createdAt: new Date(Date.now() - 86400000).toISOString(), updatedAt: new Date(Date.now() - 43200000).toISOString() },
    ],
    total: 523,
  },
  companies: {
    data: [
      { id: "co-001", name: "Acme Corp", industry: "Technology", createdAt: new Date(Date.now() - 86400000).toISOString(), updatedAt: new Date(Date.now() - 7200000).toISOString() },
      { id: "co-002", name: "Globex Inc", industry: "Manufacturing", createdAt: new Date(Date.now() - 172800000).toISOString(), updatedAt: new Date(Date.now() - 86400000).toISOString() },
    ],
    total: 312,
  },
  tasks: {
    data: [
      { id: "t-001", title: "Review PR #12", status: "in_progress", priority: "high", createdAt: new Date(Date.now() - 1800000).toISOString(), updatedAt: new Date(Date.now() - 600000).toISOString() },
      { id: "t-002", title: "Deploy v0.0.3", status: "todo", priority: "high", createdAt: new Date(Date.now() - 3600000).toISOString(), updatedAt: new Date(Date.now() - 1200000).toISOString() },
      { id: "t-003", title: "Write docs", status: "done", priority: "medium", createdAt: new Date(Date.now() - 86400000).toISOString(), updatedAt: new Date(Date.now() - 3600000).toISOString() },
      { id: "t-004", title: "Fix login bug", status: "in_progress", priority: "high", createdAt: new Date(Date.now() - 43200000).toISOString(), updatedAt: new Date(Date.now() - 7200000).toISOString() },
      { id: "t-005", title: "Update deps", status: "todo", priority: "low", createdAt: new Date(Date.now() - 172800000).toISOString(), updatedAt: new Date(Date.now() - 86400000).toISOString() },
    ],
    total: 412,
  },
};

const MOCK_AUDIT = {
  data: [
    { id: "l1", tenantId: "t-1", userId: "dev-admin", actionId: "contacts.create", success: true, durationMs: 42, input: { name: "Alice Johnson", email: "alice@acme.com" }, error: null, createdAt: new Date(Date.now() - 60000).toISOString() },
    { id: "l2", tenantId: "t-1", userId: "dev-admin", actionId: "tasks.update", success: true, durationMs: 18, input: { status: "in_progress" }, error: null, createdAt: new Date(Date.now() - 180000).toISOString() },
    { id: "l3", tenantId: "t-1", userId: "dev-admin", actionId: "companies.create", success: true, durationMs: 35, input: { name: "Acme Corp" }, error: null, createdAt: new Date(Date.now() - 300000).toISOString() },
    { id: "l4", tenantId: "t-1", userId: "dev-admin", actionId: "contacts.delete", success: false, durationMs: 8, input: { id: "c-old" }, error: "Record not found", createdAt: new Date(Date.now() - 600000).toISOString() },
    { id: "l5", tenantId: "t-1", userId: "dev-admin", actionId: "tasks.create", success: true, durationMs: 51, input: { title: "Review PR #12", priority: "high" }, error: null, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: "l6", tenantId: "t-1", userId: "dev-admin", actionId: "companies.update", success: true, durationMs: 22, input: { industry: "Technology" }, error: null, createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: "l7", tenantId: "t-1", userId: "dev-admin", actionId: "contacts.create", success: true, durationMs: 38, input: { name: "Bob Chen" }, error: null, createdAt: new Date(Date.now() - 14400000).toISOString() },
  ],
  total: 127,
};

const MOCK_PLANS = [
  { id: "free", name: "Free", description: "Get started", priceCents: 0, currency: "usd", interval: "month", features: ["3 entities", "1,000 records", "Community support"], sortOrder: 0, isActive: true, isDefault: true },
  { id: "pro", name: "Pro", description: "For growing teams", priceCents: 2900, currency: "usd", interval: "month", features: ["Unlimited entities", "100,000 records", "AI assistant", "Email support", "Webhooks"], sortOrder: 1, isActive: true, isDefault: false },
  { id: "enterprise", name: "Enterprise", description: "For organizations", priceCents: 9900, currency: "usd", interval: "month", features: ["Everything in Pro", "Unlimited records", "SSO / SAML", "Priority support", "Custom branding", "SLA guarantee"], sortOrder: 2, isActive: true, isDefault: false },
];

const MOCK_SUBSCRIPTION = {
  id: "sub-1", tenantId: "t-1", stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1",
  planName: "Pro", status: "active",
  currentPeriodStart: new Date(Date.now() - 15 * 86400000).toISOString(),
  currentPeriodEnd: new Date(Date.now() + 15 * 86400000).toISOString(),
  cancelAtPeriodEnd: false,
};

const MOCK_INVOICES = [
  { id: "inv-1", tenantId: "t-1", stripeInvoiceId: "in_1", amountDue: 2900, amountPaid: 2900, currency: "usd", status: "paid", createdAt: new Date(Date.now() - 15 * 86400000).toISOString(), hostedInvoiceUrl: "#" },
  { id: "inv-2", tenantId: "t-1", stripeInvoiceId: "in_2", amountDue: 2900, amountPaid: 2900, currency: "usd", status: "paid", createdAt: new Date(Date.now() - 45 * 86400000).toISOString(), hostedInvoiceUrl: "#" },
];

const MOCK_NOTIFICATIONS = {
  data: [
    { id: "n1", tenantId: "t-1", userId: "dev-admin", title: "Contact created", body: "Alice Johnson was added", type: "info", read: false, createdAt: new Date(Date.now() - 120000).toISOString(), link: "/contacts/c-001" },
    { id: "n2", tenantId: "t-1", userId: "dev-admin", title: "Task updated", body: "Review PR #12 → in_progress", type: "success", read: false, createdAt: new Date(Date.now() - 600000).toISOString(), link: "/tasks/t-001" },
    { id: "n3", tenantId: "t-1", userId: "dev-admin", title: "Delete failed", body: "Could not delete contact", type: "error", read: true, createdAt: new Date(Date.now() - 3600000).toISOString() },
  ],
  total: 3,
  unread: 2,
};

// ── Route handler ────────────────────────────────────────────────
async function setupMockAPI(page) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();

    // Entity metadata
    if (url.includes('/api/meta/entities')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_ENTITIES) });
    }

    // Entity list endpoints (e.g., /api/contacts?...)
    for (const slug of Object.keys(ENTITY_LIST_DATA)) {
      if (url.includes(`/api/${slug}`)) {
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ success: true, data: ENTITY_LIST_DATA[slug] }),
        });
      }
    }

    // Audit log
    if (url.includes('/api/audit-log')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: MOCK_AUDIT }),
      });
    }

    // Notifications
    if (url.includes('/api/notifications')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: MOCK_NOTIFICATIONS }),
      });
    }

    // Billing: plans
    if (url.includes('/api/billing/plans')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: MOCK_PLANS }),
      });
    }
    // Billing: subscription
    if (url.includes('/api/billing/subscription')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: MOCK_SUBSCRIPTION }),
      });
    }
    // Billing: invoices
    if (url.includes('/api/billing/invoices')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: MOCK_INVOICES }),
      });
    }

    // Chat sessions
    if (url.includes('/api/chat/sessions')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // Default: 200 empty
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
  });
}

// ── Screenshot flow ──────────────────────────────────────────────
async function run() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });

  const page = await context.newPage();
  await setupMockAPI(page);

  // 1. Landing page (light)
  console.log('1. Landing page...');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(OUT, '01-landing-light.png'), fullPage: false });

  // 2. Dashboard (light)
  console.log('2. Dashboard...');
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '02-dashboard-light.png'), fullPage: false });

  // 3. Activity feed
  console.log('3. Activity feed...');
  await page.goto(`${BASE}/activity`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '03-activity-light.png'), fullPage: false });

  // 4. Billing page
  console.log('4. Billing page...');
  await page.goto(`${BASE}/billing`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '04-billing-light.png'), fullPage: false });

  // 5. Settings page
  console.log('5. Settings page...');
  await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, '05-settings-light.png'), fullPage: false });

  // 6. Command palette
  console.log('6. Command palette...');
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Meta+k');
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, '06-command-palette.png'), fullPage: false });
  await page.keyboard.press('Escape');

  // 7. Switch to dark mode via settings
  console.log('7. Switching to dark mode...');
  await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const darkButton = page.locator('button', { hasText: 'Dark' });
  if (await darkButton.count() > 0) {
    await darkButton.first().click();
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: join(OUT, '07-settings-dark.png'), fullPage: false });

  // 8. Dashboard dark
  console.log('8. Dashboard dark...');
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '08-dashboard-dark.png'), fullPage: false });

  // 9. Billing dark
  console.log('9. Billing dark...');
  await page.goto(`${BASE}/billing`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '09-billing-dark.png'), fullPage: false });

  // 10. Activity dark
  console.log('10. Activity dark...');
  await page.goto(`${BASE}/activity`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '10-activity-dark.png'), fullPage: false });

  // 11. Command palette dark
  console.log('11. Command palette dark...');
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Meta+k');
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, '11-command-palette-dark.png'), fullPage: false });

  // 12. Landing page dark
  console.log('12. Landing dark...');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(OUT, '12-landing-dark.png'), fullPage: false });

  await browser.close();
  console.log(`\nDone! 12 screenshots saved to ${OUT}`);
}

run().catch((e) => { console.error(e); process.exit(1); });

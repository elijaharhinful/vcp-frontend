// End-to-end smoke test against a running app (default http://localhost:3000).
// Drives the real UI: admin login, officer creation, publish TEXT/IMAGE/PDF,
// public verification, signed downloads, revocation, table filters, audit log.
// Usage: node scripts/smoke.mjs [baseUrl]
// Needs the seeded admin (SEED_ADMIN_PHONE / SEED_ADMIN_PASSWORD in .env.local).
import { mkdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer";

const BASE = process.argv[2] ?? "http://localhost:3000";
const env = Object.fromEntries(
  readFileSync(process.env.SMOKE_ENV ?? ".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const ADMIN_PHONE = env.SEED_ADMIN_PHONE.replace("+233", "");
const ADMIN_PW = env.SEED_ADMIN_PASSWORD;
const RUN = Date.now().toString().slice(-6);
const OFFICER = { name: `Ama Owusu ${RUN}`, phone: `24${RUN}0`.slice(0, 9), pw: "TestOfficer!2026" };
const OUT = "screenshots";
mkdirSync(OUT, { recursive: true });

const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: Boolean(cond), extra });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`);
};

const browser = await puppeteer.launch({
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Smoke test revoke" : undefined));
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
const shot = (name, full = true) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
const text = () => page.evaluate(() => document.body.innerText);
const waitText = (t, timeout = 20000) =>
  page.waitForFunction((s) => document.body.innerText.includes(s), { timeout }, t);

async function login(phone, pw) {
  await page.deleteCookie(...(await page.cookies()));
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.type("#who", phone);
  await page.type("#pw", pw);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click("button[type=submit]")]);
}

async function compose(title, format, content, publish = true) {
  await page.goto(`${BASE}/communicator/new`, { waitUntil: "networkidle0" });
  await page.type("#title", title);
  await page.click(`input[name=format][value=${format}]`);
  await page.type("#content", content);
  const label = publish ? "Publish now" : "Save draft";
  const [btn] = await page.$$(`xpath/.//button[contains(., '${label}')]`);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }), btn.click()]);
  return page.url().split("/").pop();
}

async function fetchAsset(path) {
  const cookie = (await page.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  const r = await fetch(`${BASE}${path}`, { headers: { cookie }, redirect: "manual" });
  const loc = r.headers.get("location");
  if (!loc) return { status: r.status };
  const f = await fetch(loc);
  const buf = Buffer.from(await f.arrayBuffer());
  return { status: f.status, type: f.headers.get("content-type"), bytes: buf.length, head: buf.subarray(0, 4).toString("hex") };
}

try {
  // Public pages
  await page.goto(BASE, { waitUntil: "networkidle0" });
  ok("home renders hero", (await text()).toUpperCase().includes("IS THIS MESSAGE"));
  await shot("e2e-01-home");
  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await page.reload({ waitUntil: "networkidle0" });
  await shot("e2e-01-home-mobile");
  await page.setViewport({ width: 1440, height: 900 });

  await page.type("#vid", "Verify: ZZZZZZZZZZZZ · whatever");
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click("form button[type=submit]")]);
  ok("pasted verify line routes to result", page.url().endsWith("/verify/ZZZZZZZZZZZZ"));
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await page.type("#vid", "Verify: YYYYYYYYYYYYTap to check: https://not-the-party.example/verify/YYYYYYYYYYYY");
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click("form button[type=submit]")]);
  ok("pasted link is checked on this site", page.url() === `${BASE}/verify/YYYYYYYYYYYY`, page.url());
  ok("unknown ID shows NO RECORD", (await text()).toUpperCase().includes("NO RECORD"));
  await shot("e2e-02-notfound");

  const r404 = await page.goto(`${BASE}/nope/approved-list`, { waitUntil: "networkidle0" });
  ok("404 page", r404.status() === 404 && (await text()).includes("/nope/approved-list"));

  const head = await fetch(BASE);
  ok("security headers", head.headers.get("content-security-policy") && head.headers.get("x-frame-options") === "DENY" && !head.headers.get("x-powered-by"));

  // Wrong password
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.type("#who", ADMIN_PHONE);
  await page.type("#pw", "wrong-password-123");
  await page.click("button[type=submit]");
  await page.waitForSelector("[role=alert]");
  ok("wrong password shows error", true, await page.$eval("[role=alert]", (e) => e.textContent));
  await shot("e2e-03-login-error", false);

  // Admin creates an officer at the constituency (no approval needed)
  await login(ADMIN_PHONE, ADMIN_PW);
  ok("admin login lands on dashboard", page.url().endsWith("/communicator"));
  await page.goto(`${BASE}/communicator/admin/accounts`, { waitUntil: "networkidle0" });
  const [newAcc] = await page.$$("xpath/.//button[contains(., 'New account')]");
  await newAcc.click();
  await page.type("#acc-name", OFFICER.name);
  await page.type("#acc-phone", `0${OFFICER.phone}`);
  await page.type("#acc-pw", OFFICER.pw);
  const weija = await page.$$eval("#acc-org option", (os) => os.find((o) => o.textContent.includes("Weija"))?.value);
  await page.select("#acc-org", weija);
  const [create] = await page.$$("xpath/.//button[contains(., 'Create account')]");
  await create.click();
  await waitText(OFFICER.name);
  ok("account created", true);
  await shot("e2e-04-accounts");

  // Officer publishes three formats
  await login(OFFICER.phone, OFFICER.pw);
  ok("officer login", page.url().endsWith("/communicator"));
  const body =
    "The polling station executive elections earlier scheduled for 21 March have been moved to Saturday, 28 March 2026. All aspirants should report to the constituency office by 9am.";
  const textId = await compose(`Elections moved ${RUN}`, "TEXT", body);
  ok("TEXT published", (await text()).toUpperCase().includes("READY TO SHARE"), textId);
  const shared = new URL(await page.$eval('a[href^="https://wa.me/"]', (a) => a.href)).searchParams.get("text");
  ok("shared text ends with ID and link", shared.includes(`\nVerify: ${textId}\n`) && shared.endsWith(`/verify/${textId}`), shared.split("\n").pop());
  await shot("e2e-05-published");
  const imgId = await compose(`Flyer ${RUN}`, "IMAGE", body);
  ok("IMAGE published", (await text()).toUpperCase().includes("READY TO SHARE"), imgId);
  const pdfId = await compose(`Release ${RUN}`, "PDF", `${body}\n\n${body}`);
  ok("PDF published", (await text()).toUpperCase().includes("READY TO SHARE"), pdfId);
  const draftId = await compose(`Draft ${RUN}`, "TEXT", "A draft that is not ready yet, still being written.", false);
  ok("draft saved and editable", (await text()).toUpperCase().includes("EDIT DRAFT"), draftId);

  const img = await fetchAsset(`/communicator/${imgId}/download/image`);
  ok("flyer PNG downloads", img.status === 200 && img.head === "89504e47", `${img.bytes} bytes`);
  const pdf = await fetchAsset(`/communicator/${pdfId}/download/pdf`);
  ok("PDF downloads", pdf.status === 200 && pdf.head === "25504446", `${pdf.bytes} bytes`);

  // Public verification
  await page.goto(`${BASE}/verify/${textId}`, { waitUntil: "networkidle0" });
  const vt = await text();
  ok("public VERIFIED", vt.toUpperCase().includes("VERIFIED GENUINE") && vt.includes("Weija"));
  ok("internal title hidden publicly", !vt.includes(`Elections moved ${RUN}`));
  const card = await page.$eval('meta[property="og:title"]', (m) => m.content);
  ok("share card does not claim a result", !/verified|genuine/i.test(card), card);
  await shot("e2e-06-verified");
  await page.goto(`${BASE}/verify/${draftId}`, { waitUntil: "networkidle0" });
  ok("draft is not public", (await text()).toUpperCase().includes("NO RECORD"));

  // Dashboard table: filters, search, sort, page size
  await page.goto(`${BASE}/communicator`, { waitUntil: "networkidle0" });
  await shot("e2e-07-dashboard");
  await page.goto(`${BASE}/communicator?status=PUBLISHED&format=IMAGE&q=${RUN}`, { waitUntil: "networkidle0" });
  const rowsImg = await page.$$eval("tbody tr", (r) => r.length);
  ok("status+format filter", rowsImg === 1, `${rowsImg} row`);
  await page.goto(`${BASE}/communicator?q=${draftId}`, { waitUntil: "networkidle0" });
  ok("search by ID", (await text()).includes(`Draft ${RUN}`));
  await page.goto(`${BASE}/communicator?sort=title&dir=asc&size=10`, { waitUntil: "networkidle0" });
  ok("sort + page size", (await text()).includes("Rows per page"));
  const csv = await fetch(`${BASE}/communicator/export?status=PUBLISHED`, {
    headers: { cookie: (await page.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") },
  });
  ok("CSV export", csv.status === 200 && (await csv.text()).includes(textId));

  // Revoke
  await page.goto(`${BASE}/communicator/${textId}`, { waitUntil: "networkidle0" });
  const [rev] = await page.$$("xpath/.//button[contains(., 'Revoke this communication')]");
  await rev.click();
  await page.type("#reason", "Date changed again. See the new notice.");
  const [confirmRev] = await page.$$("xpath/.//form//button[normalize-space()='Revoke']");
  await confirmRev.click();
  await waitText("Revoked. This cannot be undone.");
  await page.goto(`${BASE}/verify/${textId}`, { waitUntil: "networkidle0" });
  const rt = await text();
  ok("public shows REVOKED with reason", rt.toUpperCase().includes("REVOKED") && rt.includes("Date changed again"));
  await shot("e2e-08-revoked");

  // Admin views audit and orgs
  await login(ADMIN_PHONE, ADMIN_PW);
  await page.goto(`${BASE}/communicator/admin/audit`, { waitUntil: "networkidle0" });
  ok("audit log lists events", (await text()).includes("Revoked") && (await text()).includes("Published"));
  await shot("e2e-09-audit");
  await page.goto(`${BASE}/communicator/admin/organizations`, { waitUntil: "networkidle0" });
  await shot("e2e-10-orgs");
  await page.goto(`${BASE}/communicator`, { waitUntil: "networkidle0" });
  await shot("e2e-11-admin-dashboard");
  await page.goto(`${BASE}/communicator/security`, { waitUntil: "networkidle0" });
  await shot("e2e-12-security", false);

  // Revoke the officer but keep what they published (FR-22, withdraw unticked)
  await page.goto(`${BASE}/communicator/admin/accounts?q=${encodeURIComponent(OFFICER.name)}`, { waitUntil: "networkidle0" });
  await page.click(`button[aria-label="Actions for ${OFFICER.name}"]`);
  const [revAcc] = await page.$$("xpath/.//button[@role='menuitem'][contains(., 'Revoke account')]");
  await revAcc.click();
  await page.waitForSelector("dialog[open]");
  ok("revoke dialog counts published", (await page.$eval("dialog[open]", (d) => d.innerText)).includes("all 2 messages"));
  await page.type("dialog[open] textarea", "Left the role");
  await page.click("dialog[open] input[type=checkbox]");
  await shot("e2e-13-revoke-account", false);
  await page.click("dialog[open] button[type=submit]");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"), { timeout: 20000 });
  await waitText("Revoked");
  await page.goto(`${BASE}/verify/${imgId}`, { waitUntil: "networkidle0" });
  ok("officer revoked, unticked: message still verifies", (await text()).toUpperCase().includes("VERIFIED GENUINE"));
} catch (e) {
  ok("unexpected error", false, e.message);
  await shot("e2e-error").catch(() => {});
} finally {
  await browser.close();
}

if (consoleErrors.length) console.log(`\nBrowser console errors:\n${consoleErrors.slice(0, 10).join("\n")}`);
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

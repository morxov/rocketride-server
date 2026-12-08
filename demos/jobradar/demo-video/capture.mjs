import { chromium } from 'playwright';
import { mkdir, readdir, access, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const out = path.resolve('.work/shots');
await mkdir(out, { recursive: true });
async function executable() {
	if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
	try { await access(chromium.executablePath()); return chromium.executablePath(); } catch {}
	const root = path.join(os.homedir(), 'Library/Caches/ms-playwright');
	const installed = (await readdir(root)).filter(n => n.startsWith('chromium_headless_shell-')).sort((a, b) => Number(b.split('-').at(-1)) - Number(a.split('-').at(-1)));
	if (!installed.length) throw new Error('Install Chromium with pnpm exec playwright install chromium.');
	return path.join(root, installed[0], 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
}
const browser = await chromium.launch({ executablePath: await executable(), headless: true, timeout: 25000 });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, timezoneId: 'America/Los_Angeles', locale: 'en-US', acceptDownloads: true });
const page = await context.newPage();
const errors = [];
const requests = [];
page.on('pageerror', e => errors.push(e.message));
page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:4178') && !r.url().startsWith('blob:')) requests.push(r.url()); });
page.setDefaultTimeout(10000);
const shots = [];
const nav = async name => { await page.locator('nav[aria-label="JobRadar"]').getByRole('button', { name, exact: false }).click(); await page.waitForTimeout(100); };
const tab = name => page.getByRole('tab', { name, exact: true }).click();
async function chapter(number, title, detail, tag) {
	await page.evaluate(caption => { window.demo.clearToasts(); window.demo.caption(caption); }, { number: String(number).padStart(2, '0'), title, detail, tag });
	await page.waitForTimeout(80);
}
async function shot(name, seconds = 3) {
	await page.evaluate(() => window.demo.clearToasts());
	await page.waitForTimeout(250);
	const file = path.join(out, `${String(shots.length + 1).padStart(2, '0')}-${name}.png`);
	await page.screenshot({ path: file, animations: 'disabled' });
	shots.push({ file: path.relative(process.cwd(), file), seconds, name });
	console.log(`Captured ${name}`);
}
async function download(button, name) {
	const pending = page.waitForEvent('download');
	await button.click();
	const item = await pending;
	await item.saveAs(path.resolve('.work', name));
}
async function openPrimary() {
	await page.evaluate(() => { window.demo.app.setView('jobs'); window.demo.app.openJob(window.demo.primary.fp); });
	await page.getByRole('tab', { name: 'Overview', exact: true }).waitFor();
}
try {
	await page.goto('http://127.0.0.1:4178', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => window.demo?.app.user && !window.demo.app.refreshing && window.demo.app.jobs.length > 0);
	const seedCheck = await page.evaluate(() => {
		const items = window.demo.app.user.tracker;
		return items.length === 12 && new Set(items.map(item => item.status)).size === 6 && items.every(item => item.history.every((event, index) => event.at <= Date.now() / 1000 && (index === 0 || event.at >= item.history[index - 1].at)));
	});
	if (!seedCheck) throw new Error('Seeded applications must cover all six stages with a consistent past timeline.');
	await page.waitForTimeout(300);
	await nav('Home');
	await chapter(1, 'Your entire job search. One workspace.', 'Real company listings. One fictional candidate.', 'JOBRADAR × ROCKETRIDE');
	await shot('home');

	await nav('Profile');
	await chapter(2, 'Start with your experience.', 'Resume or LinkedIn import · Preferences · Profile analysis');
	await page.getByRole('button', { name: 'Analyze my profile', exact: true }).click();
	await page.getByText('Strengths you can support', { exact: true }).waitFor();
	await page.getByText('Profile analysis', { exact: true }).scrollIntoViewIfNeeded();
	await shot('profile');

	await nav('Job Matches');
	await chapter(3, 'Find the roles that fit.', 'Search & filters · Match scores · Freshness · Duplicate merging');
	await openPrimary();
	await shot('matches');

	await openPrimary();
	await tab('Explain fit');
	await chapter(4, 'Know why you match.', 'Role-specific evidence, strengths and gaps.');
	await page.getByRole('button', { name: /Explain|Generate/, exact: false }).filter({ hasText: /fit/i }).first().click();
	await page.waitForTimeout(500);
	await shot('fit');

	await tab('Resume');
	await chapter(5, 'Tailor your resume. Keep the facts.', 'Editable versions · Keyword coverage · TXT & PDF export');
	await page.getByRole('button', { name: 'Tailor my resume', exact: true }).click();
	await page.getByLabel('Review and edit your resume', { exact: true }).waitFor();
	await page.getByRole('button', { name: 'Check keywords', exact: true }).click();
	await shot('resume-keywords', 1.5);
	await page.getByLabel('Review and edit your resume', { exact: true }).scrollIntoViewIfNeeded();
	await download(page.getByRole('button', { name: 'Download TXT', exact: true }), 'tailored-resume.txt');
	await shot('resume-editor', 1.5);

	await tab('Cover letter & drafts');
	await chapter(6, 'Write with a head start.', 'Cover letters · Short cover notes · Follow-up drafts');
	await page.getByRole('button', { name: /Draft cover letter|Create cover letter/, exact: false }).click();
	await page.waitForTimeout(500);
	await page.getByLabel(/cover letter text|Your cover letter|Review.*cover letter/i).first().scrollIntoViewIfNeeded();
	await shot('cover-letter');

	await nav('Job Tracker');
	await chapter(7, 'Track every next step.', 'Saved to offer · Notes · Follow-up reminders · CSV export');
	await download(page.getByRole('button', { name: 'Export CSV', exact: true }), 'applications.csv');
	await shot('tracker');

	await page.getByRole('button', { name: 'Add any job', exact: true }).click();
	await chapter(8, 'Bring every opportunity with you.', 'Capture any job URL · Archive descriptions · Application checklists');
	const primary = await page.evaluate(() => window.demo.primary);
	await page.getByLabel('Job title', { exact: true }).fill(primary.title);
	await page.getByLabel('Company', { exact: true }).fill(primary.company);
	await page.getByLabel('Posting URL', { exact: true }).fill(primary.absolute_url);
	await page.getByLabel('Saved job description', { exact: true }).fill(primary.content);
	await shot('capture-job', 1.5);
	await openPrimary();
	await page.getByRole('tab', { name: /^Tracker:/ }).click();
	await page.getByText('Application plan', { exact: true }).scrollIntoViewIfNeeded();
	await shot('application-plan', 1.5);

	await nav('Alerts');
	await chapter(9, 'Keep the right roles in view.', 'Score & age preferences · Unread alerts · Quick actions');
	await shot('alert-preferences', 1);
	await page.getByText(/Alert inbox \(/).evaluate(el => el.scrollIntoView({ block: 'start' }));
	await shot('alert-inbox', 2);

	await nav('Email');
	await chapter(10, 'Turn updates into next steps.', 'Read-only Gmail · Review a suggested tracker update', 'FICTIONAL EMAIL DEMONSTRATION');
	await page.getByRole('button', { name: 'Search Gmail', exact: true }).click();
	await page.locator('.jr-mail-row').first().click();
	await page.getByLabel('Related tracked application', { exact: true }).selectOption(primary.fp);
	await page.getByRole('button', { name: 'Review application update', exact: true }).click();
	await page.getByRole('button', { name: /Confirm tracker update/ }).waitFor();
	await page.getByRole('button', { name: /Confirm tracker update/ }).scrollIntoViewIfNeeded();
	await shot('email-review', 2);
	await page.getByRole('button', { name: /Confirm tracker update/ }).click();
	await page.waitForFunction(fp => window.demo.app.user.tracker.find(t => t.fp === fp)?.status === 'interview', primary.fp);
	await nav('Job Tracker');
	await shot('email-confirmed', 1);

	await nav('Assistant');
	await chapter(11, 'Ask with your search in context.', 'Matches, applications and reminders in one conversation.');
	const input = page.getByPlaceholder('Ask about jobs, your applications, or paste a job link');
	await input.fill('What should I focus on next?');
	await input.press('Enter');
	await page.waitForTimeout(700);
	await shot('assistant');

	await nav('Career tools');
	await tab('Networking');
	await chapter(12, 'Build relationships, thoughtfully.', 'Contacts · Outreach drafts · Follow-up dates');
	await page.getByRole('button', { name: 'Draft outreach', exact: true }).click();
	await page.getByLabel(/Outreach draft for/).waitFor();
	await page.getByLabel(/Outreach draft for/).scrollIntoViewIfNeeded();
	await shot('networking');

	await tab('Interviews');
	await chapter(13, 'Show up prepared.', 'Interview schedule · Calendar export · Resume-grounded practice');
	await download(page.getByRole('button', { name: /calendar/i }).first(), 'interview.ics');
	await shot('interview-schedule', 1);
	await page.getByRole('button', { name: 'Build practice plan', exact: true }).click();
	await page.getByLabel('Your practice answer', { exact: true }).waitFor();
	await page.getByLabel('Your practice answer', { exact: true }).fill('I built a React dashboard used by 200 students to find campus events. I implemented REST APIs and PostgreSQL queries for event search, and added automated tests and GitHub Actions.');
	await page.getByRole('button', { name: 'Get practice feedback', exact: true }).click();
	await page.locator('.jr-practice-feedback').waitFor();
	await page.locator('.jr-practice-feedback').scrollIntoViewIfNeeded();
	await shot('interview-feedback', 2);

	await tab('Answer bank');
	await chapter(14, 'Never start from a blank answer.', 'Saved answers · Experience-based drafts · Copy & export');
	await page.getByLabel('Application question', { exact: true }).fill('Tell us about a project you are proud of.');
	await page.getByRole('button', { name: 'Draft from my experience', exact: true }).click();
	await page.waitForTimeout(500);
	await page.locator('textarea[rows="9"]').scrollIntoViewIfNeeded();
	await shot('answer-bank');

	await tab('Search insights');
	await chapter(15, 'Find. Prepare. Follow through.', 'Funnel analytics · Weekly goals · Application cadence', 'JOBRADAR × ROCKETRIDE');
	await shot('insights');
	const total = shots.reduce((n, s) => n + s.seconds, 0);
	if (total !== 45) throw new Error(`Expected exactly 45 seconds, got ${total}`);
	if (errors.length) throw new Error(`Browser errors: ${errors.join('; ')}`);
	if (requests.length) throw new Error(`Unexpected external requests: ${requests.join('; ')}`);
	await writeFile('.work/shots.json', JSON.stringify(shots, null, 2));
	await writeFile('.work/verification.json', JSON.stringify({ seconds: total, shots: shots.length, pageErrors: errors, externalRequests: requests, recordedAt: new Date().toISOString(), trackerUpdatedFromSeededEmail: true, downloads: ['tailored-resume.txt', 'applications.csv', 'interview.ics'] }, null, 2));
} catch (error) {
	await page.screenshot({ path: '.work/failure.png' });
	console.error((await page.locator('body').innerText()).slice(-6000));
	throw error;
} finally { await browser.close(); }

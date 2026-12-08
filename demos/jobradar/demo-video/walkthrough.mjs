// Continuous, high-resolution browser capture for OpenScreen. No desktop takeover.
import { chromium } from 'playwright';
import { mkdir, readdir, access, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const dir = path.resolve('.work/walkthrough');
const framesDir = path.join(dir, 'frames');
await mkdir(framesDir, { recursive: true });
const viewport = { width: 1600, height: 900 };
const scale = 2;
const duration = 45000;
const rehearse = process.argv.includes('--rehearse');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const command = (name, args) => new Promise((resolve, reject) => {
	const child = spawn(name, args, { stdio: 'inherit' });
	child.on('error', reject);
	child.on('exit', code => code === 0 ? resolve() : reject(new Error(`${name} exited ${code}`)));
});
async function browserPath() {
	if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
	try { await access(chromium.executablePath()); return chromium.executablePath(); } catch {}
	const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
	const versions = (await readdir(base)).filter(name => name.startsWith('chromium_headless_shell-')).sort((a, b) => Number(b.split('-').at(-1)) - Number(a.split('-').at(-1)));
	if (!versions.length) throw new Error('Install Playwright Chromium or set CHROME_PATH.');
	return path.join(base, versions[0], 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
}
const browser = await chromium.launch({ executablePath: await browserPath(), headless: true, timeout: 25000 });
const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles', acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(5000);
const errors = [];
const external = [];
const events = [];
const milestones = [];
const frames = [];
const downloads = [];
page.on('pageerror', e => errors.push(e.message));
page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:4178') && !r.url().startsWith('blob:')) external.push(r.url()); });
page.on('download', d => { downloads.push(d.suggestedFilename()); void d.saveAs(path.join(dir, d.suggestedFilename())); });
let start = 0;
let pos = { x: 1320, y: 690 };
const time = () => Date.now() - start;
const log = interactionType => events.push({ timeMs: Math.max(0, time()), cx: pos.x / viewport.width, cy: pos.y / viewport.height, visible: true, assetId: null, cursorType: null, interactionType });
async function move(x, y, ms = 230) {
	const from = { ...pos };
	const began = Date.now();
	log('move');
	for (;;) {
		const k = Math.min(1, (Date.now() - began) / ms);
		const eased = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
		pos = { x: from.x + (x - from.x) * eased, y: from.y + (y - from.y) * eased };
		await page.mouse.move(pos.x, pos.y);
		log('move');
		if (k >= 1) break;
		await sleep(16);
	}
}
async function click(locator, hold = 150) {
	const target = locator.first();
	await target.waitFor({ state: 'visible' });
	await target.scrollIntoViewIfNeeded();
	const box = await target.boundingBox();
	if (!box) throw new Error('The click target is not visible.');
	await move(box.x + box.width / 2, box.y + box.height / 2);
	log('click');
	await page.mouse.down();
	await sleep(65);
	await page.mouse.up();
	log('mouseup');
	await sleep(hold);
}
const button = name => page.getByRole('button', { name, exact: true });
const nav = name => click(page.locator('nav[aria-label="JobRadar"]').getByRole('button', { name, exact: false }));
const tab = name => click(page.getByRole('tab', { name, exact: true }));
async function paste(locator, text) { await click(locator, 10); await page.keyboard.insertText(text); }
async function scrollTo(locator) {
	await locator.first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
	await sleep(260);
}
async function until(ms) {
	if (rehearse) return;
	const remaining = ms - time();
	if (remaining < -2000) throw new Error(`Walkthrough is ${-remaining} ms late at ${ms} ms. Adjust choreography before rendering.`);
	if (remaining > 0) await sleep(remaining);
}
async function mark(name) { milestones.push({ name, at: time() }); console.log(`${(time() / 1000).toFixed(2)}s ${name}`); }
let capturing = false;
let capture;
try {
	await page.goto('http://127.0.0.1:4178/?walkthrough', { waitUntil: 'networkidle' });
	await page.waitForFunction(() => window.demo?.app.user && !window.demo.app.refreshing && window.demo.app.jobs.length > 0);
	await page.evaluate(() => window.demo.app.setView('dashboard'));
	await page.waitForTimeout(350);
	const primary = await page.evaluate(() => window.demo.primary);
	const primaryMatch = await page.evaluate(() => window.demo.app.jobs.find(job => job.fp === window.demo.primary.fp));
	const manual = await page.evaluate(() => window.demo.app.jobs.find(job => !window.demo.app.user.tracker.some(item => item.fp === job.fp || item.url === job.url)));
	if (!manual) throw new Error('The real snapshots need one untracked role for manual capture.');
	await page.mouse.move(pos.x, pos.y);
	const cdp = await context.newCDPSession(page);
	capturing = true;
	start = Date.now();
	capture = rehearse ? Promise.resolve() : (async () => {
		while (capturing && time() < duration) {
			const at = time();
			const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true, clip: { x: 0, y: 0, ...viewport, scale } });
			const file = path.join(framesDir, `${String(frames.length).padStart(5, '0')}.jpg`);
			await writeFile(file, Buffer.from(data, 'base64'));
			frames.push({ file, at });
		}
	})();
	log('move');
	await mark('Dashboard');
	await until(2500);
	await nav('Job Matches');
	await click(page.getByRole('tab', { name: /All matches/i }), 50);
	await click(button('Hide stale'), 50);
	await paste(page.getByPlaceholder('Search title, company, city'), 'Figma');
	await sleep(250);
	await click(button(`View ${primaryMatch.title} at ${primary.company}`), 200);
	await tab('Explain fit');
	await click(button('Explain my fit'), 500);
	await mark('Real role and fit explanation');
	await until(7000);

	await tab('Resume');
	await click(button('Tailor my resume'), 300);
	await page.getByLabel('Review and edit your resume', { exact: true }).waitFor();
	await click(button('Check keywords'), 200);
	await scrollTo(page.getByLabel('Review and edit your resume', { exact: true }));
	await click(button('Download TXT'), 200);
	await mark('Tailored resume, keyword audit and export');
	await tab('Cover letter & drafts');
	await click(page.getByRole('button', { name: /Draft cover letter|Create cover letter/ }), 300);
	await scrollTo(page.getByLabel(/cover letter text|Your cover letter|Review.*cover letter/i));
	await sleep(500);
	await click(button('Save to tracker'), 50);
	await click(button('Mark applied'), 50);
	await page.getByRole('tab', { name: /^Tracker:/ }).scrollIntoViewIfNeeded();
	await click(page.getByRole('tab', { name: /^Tracker:/ }), 100);
	await scrollTo(page.getByText('Application plan', { exact: true }));
	await mark('Cover letter and application checklist');
	await until(16000);

	await nav('Job Tracker');
	await sleep(500);
	await click(button('Add any job'), 80);
	await paste(page.getByLabel('Job title', { exact: true }), manual.title);
	await paste(page.getByLabel('Company', { exact: true }), manual.company);
	await paste(page.getByLabel('Posting URL', { exact: true }), manual.url);
	await paste(page.getByLabel('Location', { exact: true }), manual.locations.join(', '));
	await paste(page.getByLabel('Saved job description', { exact: true }), manual.description || 'Public role metadata captured for this demo. Refer to the original posting for the full description.');
	await click(page.getByRole('button', { name: /Save.*tracker|Add to tracker|Save job/i }), 100);
	await mark('Manual capture saved to tracker');
	await click(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }), 100);
	await nav('Email');
	await click(button('Search Gmail'), 220);
	await click(page.locator('.jr-mail-row'), 220);
	await click(page.getByLabel('Related tracked application', { exact: true }), 10);
	await page.getByLabel('Related tracked application', { exact: true }).selectOption(primary.fp);
	await click(button('Review application update'), 260);
	await click(page.getByRole('button', { name: /Confirm tracker update/ }), 200);
	await page.waitForFunction(fp => window.demo.app.user.tracker.find(t => t.fp === fp)?.status === 'interview', primary.fp);
	await mark('Email update confirmed');
	await until(25000);

	await nav('Alerts');
	await scrollTo(page.getByText(/Alert inbox \(/));
	await sleep(400);
	await nav('Career tools');
	await tab('Networking');
	await click(button('Draft outreach'), 250);
	await scrollTo(page.getByLabel(/Outreach draft for/));
	await sleep(350);
	await tab('Interviews');
	await page.getByLabel(/^Practice application/).selectOption(primary.fp);
	await click(button('Build practice plan'), 300);
	await scrollTo(page.getByLabel('Your practice answer', { exact: true }));
	await paste(page.getByLabel('Your practice answer', { exact: true }), 'I built a React dashboard used by 200 students to find campus events. I implemented REST APIs and PostgreSQL queries for event search, and added automated tests and GitHub Actions.');
	await click(button('Get practice feedback'), 250);
	await scrollTo(page.locator('.jr-practice-feedback'));
	await mark('Alerts, networking and interview practice');
	await until(33000);

	await tab('Answer bank');
	await click(button('Edit answer'), 120);
	await scrollTo(page.locator('textarea[rows="9"]'));
	await sleep(350);
	await nav('Assistant');
	await paste(page.getByPlaceholder('Ask about jobs, your applications, or paste a job link'), 'What should I focus on next?');
	await page.keyboard.press('Enter');
	await sleep(650);
	await nav('Profile');
	await click(button('Analyze my profile'), 250);
	await scrollTo(page.getByText('Strengths you can support', { exact: true }));
	await mark('Answer bank, assistant and profile analysis');
	await until(40000);

	await nav('Career tools');
	await page.getByRole('heading', { name: 'Your search funnel', exact: true }).waitFor();
	await move(1380, 770, 400);
	await mark('Search insights');
	if (time() > 43000) throw new Error('The final result needs at least two seconds on screen.');
	await until(duration);
	const result = await page.evaluate(() => ({ applications: window.demo.app.user.tracker.length, stages: [...new Set(window.demo.app.user.tracker.map(t => t.status))], primaryStatus: window.demo.app.user.tracker.find(t => t.fp === window.demo.primary.fp)?.status }));
	if (result.applications !== 13 || result.primaryStatus !== 'interview') throw new Error('The recorded actions did not persist in the isolated workspace.');
	if (errors.length || external.length) throw new Error(`Browser errors or external requests: ${JSON.stringify({ errors, external })}`);
	await writeFile(path.join(dir, 'verification.json'), JSON.stringify({ result, errors, external, downloads, milestones, cursorClicks: events.filter(e => e.interactionType === 'click').length }, null, 2));
} catch (error) {
	await page.screenshot({ path: path.join(dir, 'failure.png') });
	console.error((await page.locator('body').innerText()).slice(-4500));
	throw error;
} finally {
	capturing = false;
	if (capture) await capture;
	await browser.close();
}

if (rehearse) { console.log('All walkthrough interactions verified.'); process.exit(0); }
const video = path.join(dir, 'jobradar-recording.mp4');
const list = frames.map((frame, i) => `file '${frame.file}'\nduration ${((Math.min(duration, frames[i + 1]?.at ?? duration) - frame.at) / 1000).toFixed(4)}`).join('\n');
await writeFile(path.join(dir, 'frames.ffconcat'), `${list}\nfile '${frames.at(-1).file}'\n`);
await command('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'frames.ffconcat'), '-vf', 'fps=30,format=yuv420p', '-t', '45', '-an', '-c:v', 'libx264', '-crf', '15', '-preset', 'fast', '-threads', '4', '-movflags', '+faststart', video]);
const samples = [...events, { ...events.at(-1), timeMs: duration, interactionType: 'move' }].filter(event => event.timeMs <= duration);
await writeFile(`${video}.cursor.json`, JSON.stringify({ version: 2, provider: 'native', samples, assets: [] }));
await writeFile(path.join(dir, 'milestones.json'), JSON.stringify(milestones, null, 2));
await rm(framesDir, { recursive: true });
console.log(`Continuous 45-second take: ${frames.length} frames, ${(frames.length / 45).toFixed(1)} captured fps, ${samples.length} pointer samples.`);

// Export the real browser take with OpenScreen's native cursor/camera compositor.
import { access, copyFile, mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';
import { highlightLayout, highlightCaptionHtml } from './caption-layout.mjs';

const run = (name, args, options = {}) => new Promise((resolve, reject) => {
	const child = spawn(name, args, { stdio: 'inherit', ...options });
	child.on('error', reject);
	child.on('exit', code => code === 0 ? resolve() : reject(new Error(`${name} exited ${code}`)));
});
async function executable() {
	for (const candidate of [process.env.OPENSCREEN_EXE, '/Applications/Openscreen.app/Contents/MacOS/Openscreen', path.join(os.homedir(), 'Applications/Openscreen.app/Contents/MacOS/Openscreen')].filter(Boolean)) {
		try { await access(candidate); return candidate; } catch {}
	}
	throw new Error('Install OpenScreen 2.4+ or set OPENSCREEN_EXE to its executable.');
}
const openscreen = await executable();
const highlights = process.argv.includes('--highlights');
const calm = !process.argv.includes('--quick');
const variant = highlights ? 'highlights' : calm ? 'calm' : 'walkthrough';
const work = path.resolve(`.work/${variant}`);
const output = path.resolve(`output/${variant}`);
await mkdir(work, { recursive: true });
await mkdir(output, { recursive: true });
const rawName = 'jobradar-recording.mp4';
let take = work;
try { await access(path.join(work, rawName)); } catch { take = output; }
if (take !== output) {
	await copyFile(path.join(take, rawName), path.join(output, rawName));
	await copyFile(path.join(take, `${rawName}.cursor.json`), path.join(output, `${rawName}.cursor.json`));
}
const verification = JSON.parse(await readFile(path.join(take, 'verification.json'), 'utf8'));
const durationMs = verification.durationMs ?? 45000;
const durationSeconds = durationMs / 1000;
const samples = JSON.parse(await readFile(path.join(output, `${rawName}.cursor.json`), 'utf8')).samples;
const clicks = samples.filter(point => point.interactionType === 'click');
if (clicks.length < (highlights ? 5 : 25)) throw new Error('The tour is missing its recorded cursor clicks.');

const quickZooms = [
	[4500, 7200, .74, .4, 2],
	[8100, 15100, .74, .58, 2],
	[19100, 24300, .69, .55, 2],
	[27400, 32300, .55, .6, 2],
	[34900, 39300, .52, .52, 2],
	[41200, 43800, .52, .5, 1],
].map(([startMs, endMs, cx, cy, depth], index) => ({ id: `focus-${index}`, startMs, endMs, focus: { cx, cy }, focusMode: index === 5 ? 'manual' : 'auto', source: 'manual', depth }));
const zooms = calm ? (verification.zoomHolds ?? ['fit', 'resume-editor', 'cover-letter']).map(name => {
	const hold = verification.readingHolds.find(item => item.name === name);
	if (!hold) throw new Error(`Missing reading pause for ${name}`);
	return { id: `reading-${name}`, startMs: hold.startMs + 1000, endMs: hold.endMs - 1000, focus: { cx: .72, cy: .52 }, focusMode: 'manual', source: 'manual', depth: 1 };
}) : quickZooms;
const quickLabels = [
	[0, 7000, 'Find your next opportunity.'],
	[7000, 16000, 'Make every application relevant.'],
	[16000, 25000, 'Keep every next step organized.'],
	[25000, 33000, 'Prepare for the conversation.'],
	[33000, 40000, 'Guidance with your search in context.'],
	[40000, 45000, 'See your progress. Keep moving.'],
].map(([startMs, endMs, text], index) => ({ id: `label-${index}`, startMs, endMs, type: 'text', content: text, textContent: text, space: 'frame', position: { x: 7.5, y: 94.5 }, size: { width: 85, height: 4.5 }, style: { fontSize: 28, fontFamily: 'Inter', fontWeight: 'bold', color: '#263b48', backgroundColor: 'transparent', textAlign: 'center', fontStyle: 'normal', textDecoration: 'none', textAnimation: 'fade' }, zIndex: 10 }));
const labels = calm ? verification.chapters.map((chapter, index) => ({ id: `feature-${index}`, chapter: chapter.name, startMs: chapter.startMs, endMs: chapter.endMs, textContent: chapter.title, detail: chapter.detail })) : quickLabels;
labels.push({ id: 'demo-disclosure', startMs: 0, endMs: durationMs, textContent: 'Employer snapshots: Dec 8, 2026 · Fictional applicant & activity · Recorded AI' });
const project = {
	version: 2,
	media: { screenVideoPath: path.join(output, rawName), cursorCaptureMode: 'editable-overlay' },
	editor: { wallpaper: '#e9edf5', wallpaperMotion: 'none', padding: highlights ? 0 : calm ? 40 : 30, borderRadius: 16, shadowIntensity: highlights ? 0 : .35, backgroundBlur: 0, motionBlurAmount: calm ? 0 : .18, depthOfField: false, frame: 'none', aspectRatio: '16:9', formatFollowCursor: false, cursorTheme: 'default', cursorSize: calm ? 1.5 : 1.8, cursorSmoothing: .2, cursorMotionBlur: calm ? 0 : .2, cursorClickBounce: calm ? 0 : .9, cursorAlwaysArrow: true, autoFocusAll: false, autoZoomEnabled: !calm, zoomRegions: zooms, annotationRegions: [], trimRegions: [], speedRegions: [], exportFormat: 'mp4', exportQuality: 'good' },
};
const projectName = 'jobradar.openscreen';
await writeFile(path.join(output, projectName), JSON.stringify(project, null, 2) + '\n');
await writeFile(path.join(output, 'callouts.json'), JSON.stringify(labels, null, 2) + '\n');
const native = path.join(work, 'native-export.mp4');
if (process.argv.includes('--reuse-render')) await access(native);
else await run(openscreen, ['export', projectName, '-o', native, '--quality', 'good', '--fps', '30', ...(!calm ? ['--auto-zoom'] : []), '--json'], { cwd: output });
// OpenScreen adds a silent AAC track to silent sources. Remove it and compress
// the native render at high quality for sharing, keeping all rendered effects.
// v2 migration drops frame-anchored annotation space. Add the short labels after
// the camera render so they remain centered and readable during every pan.
let chrome = process.env.CHROME_PATH ?? chromium.executablePath();
try { await access(chrome); } catch {
	const root = path.join(os.homedir(), 'Library/Caches/ms-playwright');
	const versions = (await import('node:fs/promises').then(fs => fs.readdir(root))).filter(name => name.startsWith('chromium_headless_shell-')).sort((a, b) => Number(b.split('-').at(-1)) - Number(a.split('-').at(-1)));
	if (!versions.length) throw new Error('Install Playwright Chromium or set CHROME_PATH.');
	chrome = path.join(root, versions[0], 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
}
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const captionPage = await browser.newPage({ viewport: { width: 1920, height: 80 } });
const pngs = [];
const captionChecks = [];
try {
	for (let i = 0; i < labels.length; i++) {
		const label = labels[i];
		const disclosure = label.id === 'demo-disclosure';
		if (highlights && !disclosure) {
			await captionPage.setViewportSize({ width: 1920, height: highlightLayout.footerHeight });
			await captionPage.setContent(highlightCaptionHtml(i, labels.length - 1));
			await captionPage.locator('.title').evaluate((el, text) => { el.textContent = text; }, label.textContent);
			await captionPage.locator('.kicker').evaluate((el, text) => { el.textContent = text; }, `${String(i + 1).padStart(2, '0')} / ${String(labels.length - 1).padStart(2, '0')}   ${label.chapter}`);
			await captionPage.evaluate(() => document.fonts.ready);
			const fit = await captionPage.locator('.title').evaluate(el => ({ fits: el.scrollWidth <= el.clientWidth && el.scrollHeight <= 42, width: el.scrollWidth, height: el.scrollHeight }));
			if (!fit.fits) throw new Error(`Caption does not fit its safe area: ${label.textContent}`);
			captionChecks.push({ id: label.id, ...fit });
			const file = path.join(work, `callout-${i}.png`);
			await captionPage.screenshot({ path: file, omitBackground: true });
			pngs.push(file);
			continue;
		}
		await captionPage.setViewportSize({ width: 1920, height: disclosure ? 32 : calm ? 104 : 80 });
		await captionPage.setContent(`<html><style>html,body{margin:0;background:transparent;width:100%;height:100%}body{display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}.caption{max-width:1580px;color:${disclosure ? '#647584' : '#263b48'};font-size:${disclosure ? 11 : 28}px;font-weight:${disclosure ? 400 : 600};line-height:1.2;background:${highlights ? 'transparent' : 'rgba(233,237,245,.97)'};padding:${disclosure ? '4px 8px' : '10px 18px'};border-radius:7px;text-align:center}.detail{display:block;font-size:20px;font-weight:400;margin-top:7px;color:#465c69}</style><body><div class="caption"><span class="title"></span></div></body></html>`);
		await captionPage.locator('.title').evaluate((el, text) => { el.textContent = text; }, label.textContent);
		if (label.detail) await captionPage.locator('.caption').evaluate((el, text) => { const detail = document.createElement('span'); detail.className = 'detail'; detail.textContent = text; el.append(detail); }, label.detail);
		const file = path.join(work, `callout-${i}.png`);
		await captionPage.screenshot({ path: file, omitBackground: true });
		pngs.push(file);
	}
} finally { await browser.close(); }
// One timed caption stream avoids decoding every feature label on every frame.
const captionList = labels.filter(label => label.id !== 'demo-disclosure').map((label, index) => `file '${pngs[index].replaceAll("'", "'\\''")}'\nduration ${((label.endMs - label.startMs) / 1000).toFixed(4)}`).join('\n');
const captionFile = path.join(work, 'captions.ffconcat');
await writeFile(captionFile, `${captionList}\nfile '${pngs.at(-2).replaceAll("'", "'\\''")}'\n`);
const destination = path.join(output, highlights ? 'jobradar-60s-demo.mp4' : calm ? 'jobradar-calm-demo.mp4' : 'jobradar-cursor-demo.mp4');
const encode = ['-y', '-hide_banner', '-loglevel', 'error', '-filter_complex_threads', '2', '-threads', '1', '-i', native];
encode.push('-threads', '1', '-f', 'concat', '-safe', '0', '-i', captionFile, '-loop', '1', '-framerate', '30', '-threads', '1', '-i', pngs.at(-1));
// OpenScreen can round a 60-second source down by one frame. Hold the last
// frame briefly before the exact output trim so the highlight has 1,800 frames.
const finish = highlights ? ',fps=30,tpad=stop_mode=clone:stop_duration=0.1' : '';
const app = highlightLayout.app;
const stage = highlights ? `[0:v]scale=${app.width}:${app.height},pad=1920:1080:${app.x}:${app.y}:color=${highlightLayout.background}[stage];` : '';
const base = highlights ? 'stage' : '0:v';
encode.push('-filter_complex', `${stage}[${base}][1:v]overlay=x=0:y=H-h[captioned];[captioned][2:v]overlay=x=0:y=0${finish}[film]`, '-map', '[film]', '-c:v', 'libx264', '-crf', calm ? '18' : '16', '-preset', 'medium', '-threads', '4', '-pix_fmt', 'yuv420p', '-an', '-t', String(durationSeconds), '-movflags', '+faststart', destination);
await run('ffmpeg', encode);
await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-ss', calm ? '3' : '4.7', '-i', destination, '-frames:v', '1', path.join(output, 'poster.jpg')]);
await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', destination, '-vf', `fps=${15 / durationSeconds},scale=480:270,tile=5x3`, '-frames:v', '1', path.join(output, 'storyboard.jpg')]);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', destination], { encoding: 'utf8' }));
const video = probe.streams.find(stream => stream.codec_type === 'video');
if (probe.streams.some(stream => stream.codec_type === 'audio') || Math.abs(Number(probe.format.duration) - durationSeconds) > .1 || video.width !== 1920 || video.height !== 1080) throw new Error('The export must be silent, 1920 × 1080, and preserve the complete take.');
if (highlights && (Number(probe.format.duration) !== 60 || Number(video.nb_frames) !== 1800)) throw new Error('The highlight must be exactly 60 seconds at 30 fps.');
await writeFile(path.join(output, 'verification.json'), JSON.stringify({ ...verification, ...(highlights ? { captionLayout: { ...highlightLayout, checks: captionChecks } } : {}), renderer: 'OpenScreen 2.4.0 native compositor', seconds: Number(probe.format.duration), width: video.width, height: video.height, fps: video.r_frame_rate, audioTracks: 0, cursorSamples: samples.length, cursorClicks: clicks.length, cursorFollowingZooms: zooms.filter(zoom => zoom.focusMode === 'auto').length, zoomRegions: zooms.length, sizeBytes: (await stat(destination)).size }, null, 2) + '\n');
console.log(`Finished: ${destination}`);

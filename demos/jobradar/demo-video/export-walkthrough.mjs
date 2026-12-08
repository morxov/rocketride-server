// Export the real browser take with OpenScreen's native cursor/camera compositor.
import { access, copyFile, mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';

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
const work = path.resolve('.work/walkthrough');
const output = path.resolve('output/walkthrough');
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
const samples = JSON.parse(await readFile(path.join(output, `${rawName}.cursor.json`), 'utf8')).samples;
const clicks = samples.filter(point => point.interactionType === 'click');
if (clicks.length < 25) throw new Error('The tour is missing its recorded cursor clicks.');

const zooms = [
	[4500, 7200, .74, .4, 2],
	[8100, 15100, .74, .58, 2],
	[19100, 24300, .69, .55, 2],
	[27400, 32300, .55, .6, 2],
	[34900, 39300, .52, .52, 2],
	[41200, 43800, .52, .5, 1],
].map(([startMs, endMs, cx, cy, depth], index) => ({ id: `focus-${index}`, startMs, endMs, focus: { cx, cy }, focusMode: index === 5 ? 'manual' : 'auto', source: 'manual', depth }));
const labels = [
	[0, 7000, 'Find your next opportunity.'],
	[7000, 16000, 'Make every application relevant.'],
	[16000, 25000, 'Keep every next step organized.'],
	[25000, 33000, 'Prepare for the conversation.'],
	[33000, 40000, 'Guidance with your search in context.'],
	[40000, 45000, 'See your progress. Keep moving.'],
].map(([startMs, endMs, text], index) => ({ id: `label-${index}`, startMs, endMs, type: 'text', content: text, textContent: text, space: 'frame', position: { x: 7.5, y: 94.5 }, size: { width: 85, height: 4.5 }, style: { fontSize: 28, fontFamily: 'Inter', fontWeight: 'bold', color: '#263b48', backgroundColor: 'transparent', textAlign: 'center', fontStyle: 'normal', textDecoration: 'none', textAnimation: 'fade' }, zIndex: 10 }));
labels.push({ id: 'demo-disclosure', startMs: 0, endMs: 45000, type: 'text', content: 'Employer snapshots: Dec 8, 2026 · Fictional applicant & activity · Recorded AI', textContent: 'Employer snapshots: Dec 8, 2026 · Fictional applicant & activity · Recorded AI', space: 'frame', position: { x: 7.5, y: .6 }, size: { width: 85, height: 2.2 }, style: { fontSize: 11, fontFamily: 'Inter', fontWeight: 'normal', color: '#647584', backgroundColor: 'transparent', textAlign: 'center', fontStyle: 'normal', textDecoration: 'none', textAnimation: 'none' }, zIndex: 11 });
const project = {
	version: 2,
	media: { screenVideoPath: path.join(output, rawName), cursorCaptureMode: 'editable-overlay' },
	editor: { wallpaper: '#e9edf5', wallpaperMotion: 'none', padding: 30, borderRadius: 16, shadowIntensity: .35, backgroundBlur: 0, motionBlurAmount: .18, depthOfField: false, frame: 'none', aspectRatio: '16:9', formatFollowCursor: false, cursorTheme: 'default', cursorSize: 1.8, cursorSmoothing: .28, cursorMotionBlur: .2, cursorClickBounce: .9, cursorAlwaysArrow: true, autoFocusAll: false, autoZoomEnabled: true, zoomRegions: zooms, annotationRegions: [], trimRegions: [], speedRegions: [], exportFormat: 'mp4', exportQuality: 'good' },
};
const projectName = 'jobradar.openscreen';
await writeFile(path.join(output, projectName), JSON.stringify(project, null, 2) + '\n');
await writeFile(path.join(output, 'callouts.json'), JSON.stringify(labels, null, 2) + '\n');
const native = path.join(work, 'native-export.mp4');
if (process.argv.includes('--reuse-render')) await access(native);
else await run(openscreen, ['export', projectName, '-o', native, '--quality', 'good', '--fps', '30', '--auto-zoom', '--json'], { cwd: output });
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
try {
	for (let i = 0; i < labels.length; i++) {
		const label = labels[i];
		const disclosure = label.id === 'demo-disclosure';
		await captionPage.setViewportSize({ width: 1920, height: disclosure ? 32 : 80 });
		await captionPage.setContent(`<html><style>html,body{margin:0;background:transparent;width:100%;height:100%}body{display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}span{color:${disclosure ? '#647584' : '#263b48'};font-size:${disclosure ? 11 : 28}px;font-weight:${disclosure ? 400 : 600};line-height:1.2;background:rgba(233,237,245,.94);padding:${disclosure ? '4px 8px' : '8px 16px'};border-radius:7px}</style><body><span></span></body></html>`);
		await captionPage.locator('span').evaluate((el, text) => { el.textContent = text; }, label.textContent);
		const file = path.join(work, `callout-${i}.png`);
		await captionPage.screenshot({ path: file, omitBackground: true });
		pngs.push(file);
	}
} finally { await browser.close(); }
const filters = [];
let previous = '0:v';
for (let i = 0; i < labels.length; i++) {
	const label = labels[i];
	const disclosure = label.id === 'demo-disclosure';
	const next = `caption${i}`;
	filters.push(`[${previous}][${i + 1}:v]overlay=x=0:y=${disclosure ? '0' : 'H-h'}:enable='gte(t,${label.startMs / 1000})*lt(t,${label.endMs / 1000})'[${next}]`);
	previous = next;
}
const destination = path.join(output, 'jobradar-cursor-demo.mp4');
const encode = ['-y', '-hide_banner', '-loglevel', 'error', '-filter_complex_threads', '2', '-threads', '1', '-i', native];
for (const png of pngs) encode.push('-loop', '1', '-framerate', '30', '-threads', '1', '-i', png);
encode.push('-filter_complex', filters.join(';'), '-map', `[${previous}]`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-threads', '4', '-pix_fmt', 'yuv420p', '-an', '-t', '45', '-movflags', '+faststart', destination);
await run('ffmpeg', encode);
await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-ss', '4.7', '-i', destination, '-frames:v', '1', path.join(output, 'poster.jpg')]);
await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', destination, '-vf', 'fps=1/3,scale=480:270,tile=5x3', '-frames:v', '1', path.join(output, 'storyboard.jpg')]);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', destination], { encoding: 'utf8' }));
const video = probe.streams.find(stream => stream.codec_type === 'video');
if (probe.streams.some(stream => stream.codec_type === 'audio') || Math.abs(Number(probe.format.duration) - 45) > .05 || video.width !== 1920 || video.height !== 1080) throw new Error('The export must be silent, 1920 × 1080, and exactly 45 seconds.');
await writeFile(path.join(output, 'verification.json'), JSON.stringify({ ...verification, renderer: 'OpenScreen 2.4.0 native compositor', seconds: Number(probe.format.duration), width: video.width, height: video.height, fps: video.r_frame_rate, audioTracks: 0, cursorSamples: samples.length, cursorClicks: clicks.length, cursorFollowingZooms: zooms.filter(zoom => zoom.focusMode === 'auto').length, zoomRegions: zooms.length, sizeBytes: (await stat(destination)).size }, null, 2) + '\n');
console.log(`Finished: ${destination}`);

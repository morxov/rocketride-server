// A one-minute editorial cut from the verified browser take, at original speed.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';

const work = path.resolve('.work/highlights');
const source = path.resolve('output/calm');
await mkdir(work, { recursive: true });
const run = (name, args) => new Promise((resolve, reject) => {
	const child = spawn(name, args, { stdio: 'inherit' });
	child.on('error', reject);
	child.on('exit', code => code === 0 ? resolve() : reject(new Error(`${name} exited ${code}`)));
});
// Five normal-speed shots form four feature chapters. Only the resume chapter
// has an internal edit, from generation to the finished editable draft.
const shots = [
	{ name: 'matches', sourceStartMs: 20000, durationMs: 12000 },
	{ name: 'fit', sourceStartMs: 32933, durationMs: 14000 },
	{ name: 'resume-generation', sourceStartMs: 76767, durationMs: 6000 },
	{ name: 'resume-editor', sourceStartMs: 94200, durationMs: 10000 },
	{ name: 'email-update', sourceStartMs: 210333, durationMs: 18000 },
];
const chapters = [
	{ name: 'Job matches', title: 'Find relevant jobs.', detail: 'Real companies, match scores, and freshness warnings.', startMs: 0, endMs: 12000 },
	{ name: 'Explain fit', title: 'Know why you match.', detail: 'Compare each requirement with evidence from your resume.', startMs: 12000, endMs: 26000 },
	{ name: 'Resume tailoring', title: 'Tailor your resume.', detail: 'Review an editable draft, check keywords, and export.', startMs: 26000, endMs: 42000 },
	{ name: 'Interview update', title: 'Turn email into progress.', detail: 'Review an interview invitation, then confirm its tracker update.', startMs: 42000, endMs: 60000 },
];
const telemetry = JSON.parse(await readFile(path.join(source, 'jobradar-recording.mp4.cursor.json'), 'utf8'));
const sourceVerification = JSON.parse(await readFile(path.join(source, 'verification.json'), 'utf8'));
const samples = [];
const clips = [];
let timelineMs = 0;
for (const [index, shot] of shots.entries()) {
	shot.startMs = timelineMs;
	shot.endMs = timelineMs + shot.durationMs;
	shot.speed = 1;
	const clip = path.join(work, `shot-${index}.mp4`);
	await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(shot.sourceStartMs / 1000), '-i', path.join(source, 'jobradar-recording.mp4'), '-t', String(shot.durationMs / 1000), '-an', '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '15', '-preset', 'fast', '-threads', '4', clip]);
	clips.push(clip);
	const first = telemetry.samples.findLast(point => point.timeMs <= shot.sourceStartMs) ?? telemetry.samples[0];
	samples.push({ ...first, timeMs: timelineMs, interactionType: 'move' });
	for (const point of telemetry.samples) {
		if (point.timeMs > shot.sourceStartMs && point.timeMs < shot.sourceStartMs + shot.durationMs) samples.push({ ...point, timeMs: timelineMs + point.timeMs - shot.sourceStartMs });
	}
	const last = samples.at(-1);
	samples.push({ ...last, timeMs: shot.endMs - 1, interactionType: 'move' });
	timelineMs = shot.endMs;
}
if (timelineMs !== 60000) throw new Error('The highlight cut must be exactly one minute.');
const concat = path.join(work, 'shots.ffconcat');
await writeFile(concat, clips.map(file => `file '${file.replaceAll("'", "'\\''")}'`).join('\n') + '\n');
const recording = path.join(work, 'jobradar-recording.mp4');
await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', concat, '-c', 'copy', '-an', '-movflags', '+faststart', recording]);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', recording], { encoding: 'utf8' }));
if (Math.abs(Number(probe.format.duration) - 60) > .05 || samples.some((point, i) => point.timeMs < 0 || point.timeMs >= 60000 || (i && point.timeMs < samples[i - 1].timeMs))) throw new Error('Invalid cut duration or cursor timing.');
await writeFile(`${recording}.cursor.json`, JSON.stringify({ ...telemetry, samples }) + '\n');
await writeFile(path.join(work, 'verification.json'), JSON.stringify({
	mode: 'highlights', durationMs: 60000, viewport: sourceVerification.viewport, scale: sourceVerification.scale,
	source: 'output/calm/jobradar-recording.mp4', sourceResult: sourceVerification.result,
	errors: sourceVerification.errors, external: sourceVerification.external, shots, chapters,
	zoomHolds: ['fit', 'resume-editor'],
	readingHolds: [
		{ name: 'fit', startMs: 18000, endMs: 25500 },
		{ name: 'resume-editor', startMs: 32500, endMs: 41500 },
	],
}, null, 2) + '\n');
await run(process.execPath, ['export-walkthrough.mjs', '--highlights']);

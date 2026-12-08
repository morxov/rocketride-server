// Public employer snapshots plus recorded output from the existing writer.
// Never reads or writes the account's personal file store.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { RocketRideClient, Question } from 'rocketride';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

await mkdir('data', { recursive: true });
const targets = ['stripe', 'databricks', 'figma', 'notion', 'ramp', 'roblox', 'asana', 'cloudflare'];
const companies = process.argv.includes('--reuse-snapshots') ? JSON.parse(await readFile('data/companies.json', 'utf8')) : (await Promise.all(targets.map(async (slug) => {
	const url = `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`;
	let board;
	try { const result = await run('curl', ['-fsSL', '--compressed', '--max-time', '45', '--retry', '1', url], { maxBuffer: 30 * 1024 * 1024 }); board = JSON.parse(result.stdout); }
	catch { console.log(`${slug}: unavailable`); return null; }
	const eligible = board.jobs.filter(j => /\b(intern(ship)?|new grad|university grad)\b/i.test(j.title) && /software|engineer|data scien/i.test(j.title) && !/phd|doctoral|senior|manager|high school|master's/i.test(j.title));
	eligible.sort((a, b) => Number(/united states|san francisco|california|seattle|new york|bellevue|san mateo/i.test(b.location?.name ?? '')) - Number(/united states|san francisco|california|seattle|new york|bellevue|san mateo/i.test(a.location?.name ?? '')));
	const jobs = await Promise.all(eligible.slice(0, 2).map(async j => {
		const result = await run('curl', ['-fsSL', '--compressed', '--max-time', '45', `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs/${j.id}`], { maxBuffer: 2 * 1024 * 1024 });
		const detail = JSON.parse(result.stdout);
		return { id: j.id, title: j.title, absolute_url: j.absolute_url, location: j.location, first_published: j.first_published ?? j.updated_at, updated_at: j.updated_at, content: detail.content, company_name: j.company_name };
	}));
	console.log(`${slug}: ${jobs.length} real roles`);
	return jobs.length ? { slug, name: ({ stripe: 'Stripe', databricks: 'Databricks', figma: 'Figma', notion: 'Notion', ramp: 'Ramp', roblox: 'Roblox', asana: 'Asana', cloudflare: 'Cloudflare' })[slug], source: url, retrievedAt: new Date().toISOString(), jobs } : null;
}))).filter(Boolean);
if (companies.length < 3) throw new Error('Need at least three verified employer boards.');
if (!process.argv.includes('--reuse-snapshots')) {
	const sources = companies.map(c => ({ url: c.source, retrievedAt: c.retrievedAt, kind: 'employer board' }));
	await Promise.all([['intern', `Summer${new Date().getFullYear() + 1}-Internships`], ['new_grad', 'New-Grad-Positions']].map(async ([level, repo]) => {
		const url = `https://raw.githubusercontent.com/SimplifyJobs/${repo}/dev/.github/scripts/listings.json`;
		const { stdout } = await run('curl', ['-fsSL', '--compressed', '--max-time', '90', url], { maxBuffer: 40 * 1024 * 1024 });
		const rows = JSON.parse(stdout).filter(row => row.active && targets.some(slug => row.company_name.toLowerCase().includes(slug)) && /software|data|engineer/i.test(row.title) && !/\b(senior|staff|principal|phd|doctoral|master'?s|high school)\b/i.test(row.title));
		await writeFile(`data/simplify-${level}.json`, JSON.stringify(rows, null, 2) + '\n');
		sources.push({ url, retrievedAt: new Date().toISOString(), kind: 'community list' });
	}));
	await writeFile('data/sources.json', JSON.stringify(sources, null, 2) + '\n');
}
// Descriptions are paraphrased for the film rather than republishing full postings.
const strip = html => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const source = `JORDAN LEE\nFictional demo candidate | jordan.lee@example.com | Santa Clara, CA\n\nEDUCATION\nSanta Clara University | BS Computer Science | Expected June 2027\nRelevant coursework: Data Structures, Algorithms, Databases, Computer Networks.\n\nPROJECTS\nCampusConnect | React, TypeScript, Python, PostgreSQL\nBuilt a React dashboard used by 200 students to find campus events.\nCreated a Python data pipeline for lab sensor data.\nImplemented REST APIs and PostgreSQL queries for event search.\nAdded automated tests and GitHub Actions for repeatable releases.\n\nEXPERIENCE\nStudent Developer | University computing lab | September 2025 to June 2026\nBuilt internal Python tools for cleaning research datasets.\nWorked with a four-person team to review code and document releases.\n\nSKILLS\nPython, TypeScript, JavaScript, React, SQL, PostgreSQL, Git, GitHub Actions, REST APIs, data structures, algorithms.\n\nTARGET\nSoftware engineering and data internships in the San Francisco Bay Area or remote.`;
await writeFile('data/resume.txt', source);
const client = new RocketRideClient({ uri: process.env.ROCKETRIDE_URI, env: {}, persist: false });
try {
	await client.connect(process.env.ROCKETRIDE_APIKEY);
	const pipeline = JSON.parse(await readFile('../apps/jobradar-ui/src/pipelines/writer.pipe', 'utf8'));
	const validation = await client.validate({ pipeline });
	if (validation.errors?.length) throw new Error('Existing writer pipeline failed validation.');
	const { token } = await client.use({ pipeline, useExisting: true, ttl: 600, name: 'JobRadar demo preparation' });
	async function ask(task, facts) {
		const q = new Question();
		q.addQuestion(JSON.stringify({ task, source_resume: source, resume_excerpt: source, ...facts }));
		const result = await client.chat({ token, question: q });
		const text = String(result.answers?.at(-1) ?? '');
		if (text.length < 30) throw new Error(`Empty writer output for ${task}`);
		return text.replace(/\u2014/g, ', ');
	}
	for (const company of process.argv.includes('--reuse-snapshots') ? [] : companies) {
		for (const job of company.jobs) {
			const text = await ask('ask', { question: 'Paraphrase this real job posting in 65 words or fewer. Mention only supported duties and technical requirements, preserving any named programming languages. Return plain text only.', posting: strip(job.content).slice(0, 20000) });
			job.content = text;
			console.log(`Summarized ${company.name}: ${job.title}`);
		}
	}
	await writeFile('data/companies.json', JSON.stringify(companies, null, 2) + '\n');
	const company = companies.find(c => c.slug === 'figma') ?? companies[0];
	const posting = company.jobs.find(j => /\bIntern\b/i.test(j.title)) ?? company.jobs[0];
	const job = { title: posting.title, company: company.name, description: posting.content };
	const mail = { subject: `${company.name}: interview invitation`, from: `Demo recruiting <recruiting@example.com>`, text: `Hi Jordan, thank you for applying for the ${job.title} role at ${company.name}. We would like to invite you to a technical interview on December 11 at 10:00 AM Pacific. Please reply with your availability. This is a fictional message for the JobRadar demo.` };
	const tasks = {
		profile_review: { target_roles: ['software engineer intern', 'data engineer intern'] },
		fit: { job, profile: { name: 'Jordan Lee', skills: ['React', 'Python', 'TypeScript', 'SQL'] } },
		resume: { job },
		cover_letter: { job, tone: 'professional', max_words: 140, focus: 'CampusConnect and Python data tooling' },
		cover: { job },
		followup: { job, application: { status: 'applied', applied_on: '2026-11-27', today: '2026-12-08', notes: 'Following up on the internship application.' } },
		interview_prep: { job },
		practice_feedback: { job, question: 'Tell me about a project you built.', answer: 'I built a React dashboard used by 200 students to find campus events. I implemented REST APIs and PostgreSQL queries for event search, and added automated tests and GitHub Actions.' },
		outreach: { job, contact: { name: 'Taylor Morgan', company: company.name, role: 'Software engineer', connection_notes: 'Fictional networking contact. We have not met.' } },
		application_answer: { job, question: 'Tell us about a project you are proud of.', max_words: 100, user_notes: 'Use CampusConnect.' },
		mail: { email: mail, application: { title: job.title, company: job.company, status: 'applied' } },
		assistant: { question: 'What should I focus on next?', digest: { profile: 'Jordan Lee, fictional student developer', applications: [{ company: job.company, title: job.title, status: 'applied' }], reminders: ['Prepare for technical interview on December 11', 'Follow up on the internship application'], goal: '5 applications per week' } },
	};
	const answers = {};
	for (const [task, facts] of Object.entries(tasks)) { answers[task] = await ask(task, facts); console.log(`Recorded real writer output: ${task}`); }
	await writeFile('data/answers.json', JSON.stringify({ recordedAt: new Date().toISOString(), writerVersion: pipeline.project_id, job, mail, answers }, null, 2) + '\n');
} finally { await client.disconnect(); }
process.exit(0);

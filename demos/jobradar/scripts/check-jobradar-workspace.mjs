// Fictional-source Cloud checks. Does not replace profile data or send alerts.
import { readFileSync } from 'node:fs';
import { RocketRideClient, Question } from 'rocketride';
const client = new RocketRideClient({
	uri: process.env.ROCKETRIDE_DEPLOY_URI,
	env: {},
	persist: false,
});
const source =
	'Jordan Lee\nStudent developer, BS Computer Science, May 2027.\n' +
	'Built a React dashboard used by 200 students.\n' +
	'Created a Python data pipeline for lab sensor data.\nSkills: React, Python, SQL.';
const parse = (text) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
try {
	await client.connect(process.env.ROCKETRIDE_DEPLOY_APIKEY);
	const pipes = {};
	for (const name of ['profile', 'writer']) {
		const pipeline = JSON.parse(
			readFileSync(`apps/jobradar-ui/src/pipelines/${name}.pipe`, 'utf8')
		);
		const result = await client.validate({ pipeline });
		if (result.errors?.length || result.warnings?.length)
			throw Error(`${name} validation failed`);
		pipes[name] = pipeline;
		console.log(name, 'validated without errors or warnings');
	}
	const profileTask = await client.use({ pipeline: pipes.profile, useExisting: true, ttl: 600 });
	const imported = await client.send(
		profileTask.token,
		new TextEncoder().encode(source),
		{ name: 'linkedin-profile.txt' },
		'application/octet-stream'
	);
	const profile = parse(String(imported.answers?.at(-1) ?? ''));
	if (!profile.name?.includes('Jordan') || !profile.skills?.some((skill) => /React/i.test(skill)))
		throw Error('LinkedIn text extraction failed');
	if (!String(imported.text).includes('200')) throw Error('Imported source text missing');
	console.log('LinkedIn-style text extraction passed');
	const writer = await client.use({ pipeline: pipes.writer, useExisting: true, ttl: 600 });
	async function ask(task, extra) {
		const question = new Question();
		question.addQuestion(JSON.stringify({ task, source_resume: source, ...extra }));
		return String((await client.chat({ token: writer.token, question })).answers?.at(-1) ?? '');
	}
	const review = parse(
		await ask('profile_review', { target_roles: ['software engineer intern'] })
	);
	if (
		!review.summary ||
		!review.improvements?.length ||
		!review.strengths?.some((row) =>
			source.toLowerCase().includes(String(row.evidence).toLowerCase())
		)
	)
		throw Error('Profile analysis failed evidence checks');
	console.log('Profile analysis and source quote checks passed');
	const letter = await ask('cover_letter', {
		job: {
			title: 'Software Engineer Intern',
			company: 'Example',
			description: 'Build React dashboards and Python data tools. SQL is useful.',
		},
		tone: 'professional',
		max_words: 200,
		focus: 'The dashboard project',
	});
	if (
		!/React|dashboard/i.test(letter) ||
		!letter.includes('200') ||
		letter.trim().split(/\s+/).length > 210
	)
		throw Error('Cover letter context or word target failed');
	console.log('Cover letter passed; words:', letter.trim().split(/\s+/).length);
} finally {
	await client.disconnect();
}
process.exit();

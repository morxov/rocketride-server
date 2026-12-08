// Fully isolated in-memory account. No credentials, mailbox, or account files.
// AI responses are recordings from the real writer, not canned product claims.
import { companies, makeSnapshots, primary, recording } from './seed';
import internshipRows from './data/simplify-intern.json';
import graduateRows from './data/simplify-new_grad.json';
const files = makeSnapshots();
if (new URLSearchParams(window.location.search).has('walkthrough')) {
	// The cursor tour demonstrates saving and marking this real role applied.
	// Start it outside the fictional tracker so these are real UI operations.
	const file = '.jobradar/v1/user.json';
	const snapshot = JSON.parse(files.get(file)!);
	delete snapshot[`app:${primary.fp}`];
	delete snapshot['remind:followup'];
	const career = JSON.parse(snapshot.career.value);
	const otherInterview = Object.entries(snapshot).filter(([key]) => key.startsWith('app:')).map(([, row]) => JSON.parse((row as { value: string }).value)).find(item => item.status === 'interview');
	if (otherInterview) career.interviews = career.interviews.map(event => ({ ...event, jobFp: otherInterview.fp }));
	snapshot.career.value = JSON.stringify(career);
	files.set(file, JSON.stringify(snapshot));
}
const delay = () => new Promise(resolve => setTimeout(resolve, 180));
export const demoClient = {
	async fsReadString(path: string) { if (!files.has(path)) throw new Error('File not found'); return files.get(path)!; },
	async fsWriteString(path: string, value: string) { if (!path.startsWith('.jobradar/v1/')) throw new Error('Demo scope only'); files.set(path, value); },
	async use() { return { token: 'isolated-demo' }; },
	async terminate() {},
	async chat({ question }: { question: { questions: { text: string }[] } }) {
		await delay();
		const input = JSON.parse(question.questions.at(-1)?.text ?? '{}');
		const task = input.task ?? 'assistant';
		if (!(task in recording.answers)) throw new Error(`No recorded output for ${task}`);
		return { answers: [recording.answers[task as keyof typeof recording.answers]] };
	},
	async send() { throw new Error('Use the preloaded fictional resume in the demo.'); },
	async tool({ tool, input }: { tool: string; input: Record<string, string> }) {
		await delay();
		const message = { id: 'demo-invitation', headers: { subject: recording.mail.subject, from: recording.mail.from, date: 'Tue, 08 Dec 2026 09:00:00 -0800' }, snippet: 'Fictional demo message: invitation to a technical interview.', internalDate: String(Date.now()) };
		if (tool === 'check_connection') return { connection_ok: true };
		if (tool === 'message_search') return { messages: [{ id: message.id }] };
		if (tool === 'message_get') return message;
		if (tool === 'message_get_body') return { text: recording.mail.text };
		if (tool === 'scrape_url') return { content: primary.content };
		throw new Error(`Unsupported demo tool: ${tool}`);
	},
};
export function installDemoSources() {
	const original = window.fetch.bind(window);
	window.fetch = async (input, init) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		if (url.includes('raw.githubusercontent.com/SimplifyJobs/')) return Response.json(url.includes('New-Grad') ? graduateRows : internshipRows);
		if (url.includes('boards-api.greenhouse.io')) {
			const slug = new URL(url).pathname.match(/boards\/([^/]+)/)?.[1];
			const company = companies.find(c => c.slug === slug);
			if (!company) return new Response('Not found', { status: 404 });
			const id = new URL(url).pathname.match(/jobs\/(\d+)/)?.[1];
			return Response.json(id ? company.jobs.find(j => String(j.id) === id) : { jobs: company.jobs.map(j => ({ ...j, company_name: company.name })) });
		}
		if (/^https?:/.test(url) && !url.startsWith(window.location.origin)) throw new Error('External network disabled in isolated film');
		return original(input, init);
	};
}

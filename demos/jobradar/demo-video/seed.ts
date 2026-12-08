import companies from './data/companies.json';
import recording from './data/answers.json';
import resume from './data/resume.txt';
import internships from './data/simplify-intern.json';
import graduates from './data/simplify-new_grad.json';
import { fingerprint } from '../apps/jobradar-ui/src/lib/sources';
import { DEFAULT_PREFS, scoreJob } from '../apps/jobradar-ui/src/lib/match';
import { isoWeek } from '../apps/jobradar-ui/src/lib/store';
export { companies, recording, resume };
export const roles = [
	...companies.flatMap(company => company.jobs.filter(job => /\b(intern(ship)?|new grad|university grad)\b/i.test(job.title) && !/high school|master's/i.test(job.title)).map(job => ({ ...job, company: company.name, slug: company.slug, fp: fingerprint(company.name, job.title, /intern/i.test(job.title) ? 'intern' : 'new_grad') }))),
	...[...internships.map(row => ({ ...row, level: 'intern' as const })), ...graduates.map(row => ({ ...row, level: 'new_grad' as const }))].map(row => ({ id: row.id, title: row.title, absolute_url: row.url, location: { name: row.locations.join(', ') }, first_published: new Date(row.date_posted * 1000).toISOString(), updated_at: new Date(row.date_posted * 1000).toISOString(), content: 'Public role metadata captured from the community job list. The full posting description is not included in this snapshot.', company: row.company_name, slug: row.company_name.toLowerCase(), fp: fingerprint(row.company_name, row.title, row.level) })),
];
export const primary = roles.find(job => job.slug === 'figma' && /\bIntern\b/i.test(job.title)) ?? roles[0];
export function makeSnapshots() {
	const now = Math.floor(Date.now() / 1000);
	const day = 86400;
	const user: Record<string, { value: string; expires: number }> = {};
	const put = (key: string, value: unknown) => { user[key] = { value: typeof value === 'string' ? value : JSON.stringify(value), expires: 0 }; };
	put('profile', { name: 'Jordan Lee', headline: 'CS student building useful software', level: 'intern', graduation: 'June 2027', target_roles: ['software engineer', 'data engineer'], skills: ['Python', 'TypeScript', 'React', 'SQL', 'PostgreSQL', 'Git', 'REST APIs', 'GitHub Actions'], locations: ['San Francisco', 'Santa Clara', 'Remote'], evidence: ['Built a React dashboard used by 200 students to find campus events.', 'Created a Python data pipeline for lab sensor data.'] });
	put('resume', resume);
	put('identity', { kind: 'resume', name: 'Jordan-Lee-demo-resume.txt', url: '', importedAt: Date.now() - day * 1000 });
	put('prefs', { ...DEFAULT_PREFS, levels: ['intern', 'new_grad'], roles: ['software engineer', 'data engineer'], locations: [], minScore: 40, maxAgeDays: 365, watched: companies.map(c => ({ ats: 'greenhouse', slug: c.slug, name: c.name })) });
	put('state', { since: now - 3 * day, lastActive: now - 4 * 3600 });
	const stages = ['applied', 'saved', 'assessment', 'interview', 'applied', 'offer', 'closed', 'applied', 'saved', 'interview', 'applied', 'saved'];
	const unique = [primary, ...new Map(roles.filter(job => job.fp !== primary.fp).map(job => [job.fp, job])).values()];
	const tracked = unique.slice(0, 12).map((job, i) => {
		const status = stages[i % stages.length];
		const posted = Math.min(now - 3600, Date.parse(job.first_published) / 1000);
		const at = Math.max(now - (i * 3 + 4) * day, Math.min(now - 3600, posted + day));
		const savedAt = Math.max(posted, at - 2 * day);
		return { fp: job.fp, company: job.company, title: job.title, url: job.absolute_url, location: job.location.name, description: job.content, status, createdAt: savedAt, updatedAt: now - i * 60, ...(status !== 'saved' ? { appliedAt: at } : {}), history: [{ status: 'saved', at: savedAt }, ...(status !== 'saved' ? [{ status: 'applied', at }] : []), ...(!['saved', 'applied'].includes(status) ? [{ status, at: Math.min(now - 60, at + 2 * day) }] : [])], notes: i === 0 ? 'Fictional demo application. Resume reviewed; preparing project examples for the technical round.' : 'Fictional demo activity. Review the role and next steps.', priority: i % 3 === 0 ? 'high' : 'normal', deadline: '2026-12-14', checklist: [{ id: 'read', label: 'Review the posting', done: true }, { id: 'resume', label: 'Tailor my resume', done: true }, { id: 'answers', label: 'Prepare application answers', done: false }, { id: 'review', label: 'Review before submitting', done: false }], ...(status === 'closed' ? { outcome: 'withdrawn' } : {}) };
	});
	tracked.forEach(item => put(`app:${item.fp}`, item));
	put('remind:followup', { fp: primary.fp, text: `Follow up on your ${primary.company} application`, due: '2026-12-08' });
	put('remind:prep', { fp: primary.fp, text: 'Prepare two project stories for the technical interview', due: '2026-12-10' });
	put('notes:plan', { text: 'Focus on software and data internships. Personalize every application; keep the weekly goal realistic.', created: '2026-12-07' });
	put(`stat:applied:${isoWeek()}`, tracked.filter(t => t.appliedAt && isoWeek(new Date(t.appliedAt * 1000)) === isoWeek()).length);
	put('career', { weeklyGoal: 5, contacts: [{ id: 'demo-contact', name: 'Taylor Morgan (demo)', company: primary.company, role: 'Software engineer, fictional contact', email: 'taylor.morgan@example.com', link: '', jobFp: primary.fp, notes: 'Fictional networking contact for this demonstration. Ask about internship team projects.', lastContact: '2026-12-01', followUp: '2026-12-08' }], interviews: [{ id: 'demo-interview', jobFp: primary.fp, title: 'Technical interview (demo)', start: '2026-12-11T18:00:00Z', minutes: 45, location: 'Video call, fictional demo appointment', notes: 'Review CampusConnect, REST APIs, and data structures.' }], answers: [{ id: 'demo-answer', question: 'Tell us about a project you are proud of.', text: recording.answers.application_answer, updatedAt: Date.now() }] });
	const alertRoles = unique.filter(job => /software engineer|software engineering|data engineer/i.test(job.title)).slice(-3);
	const profile = JSON.parse(user.profile.value);
	const prefs = JSON.parse(user.prefs.value);
	put('alerts', { enabled: true, minScore: 60, maxAgeHours: 168, notified: alertRoles.map(j => j.fp), items: alertRoles.map((job, i) => {
		const posted = Date.parse(job.first_published) / 1000;
		const discovered = Math.min(now - 3600, posted + 3600);
		const score = scoreJob({ fp: job.fp, company: job.company, title: job.title, url: job.absolute_url, locations: [job.location.name], posted, firstPosted: posted, postCount: 1, level: /intern/i.test(job.title) ? 'intern' : 'new_grad', remote: /remote/i.test(job.location.name), sources: [{ label: 'Public snapshot', url: job.absolute_url }], firstSeen: discovered }, profile, prefs, true, discovered).score;
		return { fp: job.fp, title: job.title, company: job.company, url: job.absolute_url, score, posted, discoveredAt: discovered * 1000, readAt: i === 2 ? Date.now() : 0 };
	}) });
	const jobs: Record<string, { value: string; expires: number }> = { 'meta:initialized': { value: '1', expires: 0 } };
	roles.forEach(job => { jobs[`desc:${job.fp}`] = { value: job.content, expires: 0 }; });
	return new Map([['.jobradar/v1/user.json', JSON.stringify(user)], ['.jobradar/v1/jobs.json', JSON.stringify(jobs)], ['.jobradar/v1/seen.json', '{}']]);
}

/** Source-bound application documents and private role alerts. */
import type { Profile, ScoredJob } from './match';
import { jsonAnswer, sourceHash } from './documents';
import { webUrl } from './career';
export interface IdentitySource {
	kind: 'resume' | 'linkedin';
	name: string;
	url: string;
	importedAt: number;
}
export function linkedinProfileUrl(raw: string): string {
	if (!raw.trim()) return '';
	const url = new URL(raw);
	if (url.protocol !== 'https:' || !/^(www\.)?linkedin\.com$/i.test(url.hostname) || !/^\/in\/[^/]+\/?$/.test(url.pathname) || url.username || url.password || url.port) throw new Error('Use an HTTPS LinkedIn profile URL, such as https://www.linkedin.com/in/your-name.');
	return `https://www.linkedin.com${url.pathname.replace(/\/$/, '')}`;
}
export interface ProfileReview {
	summary: string;
	strengths: { point: string; evidence: string }[];
	improvements: { area: string; action: string }[];
	contextHash: string;
	writerVersion: string;
	updatedAt: number;
}
export const profileReviewHash = (source: string, roles: string[]) => sourceHash(JSON.stringify([source, roles]));
export function readProfileReview(raw: string, source: string, roles: string[], version: string): ProfileReview {
	const value = jsonAnswer(raw);
	if (typeof value.summary !== 'string' || !value.summary.trim()) throw new Error('The profile review was incomplete. Try again.');
	const normalized = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
	const strengths = (Array.isArray(value.strengths) ? value.strengths : []).filter((row): row is { point: string; evidence: string } => !!row && typeof row.point === 'string' && typeof row.evidence === 'string' && row.evidence.trim().length > 8 && normalized(source).includes(normalized(row.evidence))).slice(0, 5);
	const improvements = (Array.isArray(value.improvements) ? value.improvements : []).filter((row): row is { area: string; action: string } => !!row && typeof row.area === 'string' && typeof row.action === 'string').slice(0, 5);
	return { summary: value.summary.slice(0, 3000), strengths, improvements, contextHash: profileReviewHash(source, roles), writerVersion: version, updatedAt: Date.now() };
}
export interface CoverLetter {
	text: string;
	sourceHash: string;
	writerVersion: string;
	updatedAt: number;
	tone: 'professional' | 'conversational';
	maxWords: number;
	focus: string;
}
export interface RoleAlert {
	fp: string;
	title: string;
	company: string;
	url: string;
	score: number;
	posted: number;
	discoveredAt: number;
	readAt: number;
}
export interface AlertData {
	enabled: boolean;
	minScore: number;
	maxAgeHours: number;
	items: RoleAlert[];
	notified: string[];
}
export const EMPTY_ALERTS: AlertData = { enabled: true, minScore: 60, maxAgeHours: 72, items: [], notified: [] };
export function normalizeAlerts(raw: unknown): AlertData {
	const value = raw && typeof raw === 'object' ? (raw as Partial<AlertData>) : {};
	const items = (Array.isArray(value.items) ? value.items : [])
		.filter((item) => {
			try {
				return !!item && typeof item.fp === 'string' && typeof item.title === 'string' && typeof item.company === 'string' && typeof item.score === 'number' && Number.isFinite(item.posted) && Number.isFinite(item.discoveredAt) && Number.isFinite(item.readAt) && webUrl(item.url).startsWith('https://');
			} catch {
				return false;
			}
		})
		.slice(0, 100);
	return { enabled: typeof value.enabled === 'boolean' ? value.enabled : true, minScore: Number.isInteger(value.minScore) && value.minScore! >= 0 && value.minScore! <= 100 ? value.minScore! : 60, maxAgeHours: [24, 72, 168].includes(value.maxAgeHours!) ? value.maxAgeHours! : 72, items, notified: Array.isArray(value.notified) ? value.notified.filter((fp): fp is string => typeof fp === 'string').slice(-2000) : [] };
}
export function eligibleAlert(job: ScoredJob, settings: AlertData, excluded: Set<string>, now = Date.now()): boolean {
	return settings.enabled && !excluded.has(job.fp) && job.score >= settings.minScore && !job.flags.includes('stale') && Number.isFinite(job.posted) && job.posted * 1000 <= now + 300000 && now - job.posted * 1000 <= settings.maxAgeHours * 3600000;
}
export function appendRoleAlerts(current: AlertData, jobs: ScoredJob[], excluded: Set<string>, now = Date.now()): AlertData {
	const known = new Set([...current.notified, ...current.items.map((item) => item.fp)]);
	const added: RoleAlert[] = [];
	for (const job of jobs) {
		if (known.has(job.fp) || !eligibleAlert(job, current, excluded, now)) continue;
		let url: string;
		try {
			url = webUrl(job.url);
		} catch {
			continue;
		}
		if (!url.startsWith('https://')) continue;
		known.add(job.fp);
		added.push({ fp: job.fp, title: job.title, company: job.company, url, score: job.score, posted: job.posted, discoveredAt: now, readAt: 0 });
	}
	return { ...current, items: [...added.sort((a, b) => b.score - a.score), ...current.items].slice(0, 100), notified: [...known].slice(-2000) };
}
export function importedIdentity(profile: Profile, text: string, source: IdentitySource) {
	if (text.trim().length < 80 || text.length > 40000) throw new Error('Use readable profile text between 80 and 40,000 characters.');
	if (!profile.name.trim() || !profile.headline.trim()) throw new Error('Review your name and headline before saving.');
	const clean = (values: string[], max: number) => [...new Set(values.map((value) => value.trim()).filter(Boolean))].slice(0, max);
	return { profile: { ...profile, name: profile.name.trim(), headline: profile.headline.trim(), skills: clean(profile.skills, 25), target_roles: clean(profile.target_roles, 5) }, resume: text.trim(), identity: { ...source, url: source.kind === 'linkedin' ? linkedinProfileUrl(source.url) : '' } };
}

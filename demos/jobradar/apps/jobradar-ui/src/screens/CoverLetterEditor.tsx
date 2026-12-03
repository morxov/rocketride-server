import React, { useEffect, useState } from 'react';
import { Banner, Button } from 'shell';
import { write, WRITER_VERSION } from '../lib/ai';
import { downloadText, sourceHash } from '../lib/documents';
import type { CoverLetter } from '../lib/workspace';
import { dataStore } from '../lib/storage';
import { useApp } from '../state';
import { s } from '../ui';
import { CareerField } from './CareerForms';
export const CoverLetterEditor: React.FC<{ fp: string; title: string; company: string; loadDescription: () => Promise<string> }> = ({ fp, title, company, loadDescription }) => {
	const { client, user } = useApp();
	const [saved, setSaved] = useState<CoverLetter | null>(null);
	const [text, setText] = useState('');
	const [tone, setTone] = useState<CoverLetter['tone']>('professional');
	const [maxWords, setMaxWords] = useState(250);
	const [focus, setFocus] = useState('');
	const [busy, setBusy] = useState(false);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const hash = sourceHash(user?.resume ?? '');
	useEffect(() => {
		let alive = true;
		setSaved(null);
		setText('');
		setError('');
		setLoading(true);
		if (client)
			void dataStore(client, 'user')
				.getJson<CoverLetter>(`letter:${fp}`)
				.then((value) => {
					if (alive && value?.sourceHash === hash) {
						setSaved(value);
						setText(value.text);
						setTone(value.tone);
						setMaxWords(value.maxWords);
						setFocus(value.focus);
					}
				})
				.catch((e: unknown) => alive && setError(String(e)))
				.finally(() => alive && setLoading(false));
		return () => {
			alive = false;
		};
	}, [client, fp, hash]);
	const run = async (work: () => Promise<void>) => {
		setBusy(true);
		setError('');
		setNotice('');
		try {
			await work();
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy(false);
		}
	};
	if (!client || !user) return null;
	const words = text.trim() ? text.trim().split(/\s+/).length : 0;
	const validLimit = Number.isInteger(maxWords) && maxWords >= 100 && maxWords <= 500;
	return (
		<div className="jr-cover-letter">
			<h3>A cover letter for {company}</h3>
			<p>Connect your actual experience to this role. Your draft stays here for review.</p>
			{error && <Banner variant="error">{error}</Banner>}
			{notice && <Banner variant="info">{notice}</Banner>}
			{!user.resume ? (
				<p>Import your experience on Profile to draft a cover letter.</p>
			) : (
				<fieldset className="jr-career-form" disabled={busy || loading}>
					<div className="jr-career-grid">
						<CareerField label="Cover letter tone">
							<select value={tone} onChange={(event) => setTone(event.target.value as CoverLetter['tone'])}>
								<option value="professional">Professional</option>
								<option value="conversational">Conversational</option>
							</select>
						</CareerField>
						<CareerField label="Cover letter word target">
							<input type="number" min={100} max={500} value={maxWords} onChange={(event) => setMaxWords(Number(event.target.value))} />
						</CareerField>
					</div>
					<CareerField label="Experience to emphasize">
						<input maxLength={1500} placeholder="For example, my React project and testing experience" value={focus} onChange={(event) => setFocus(event.target.value)} />
					</CareerField>
					<Button
						small
						disabled={busy || loading || !validLimit}
						onClick={() =>
							void run(async () => {
								const description = await loadDescription();
								if (!description.trim()) throw new Error('Load or save the posting first so the letter can address this role.');
								const answer = (await write(client, 'cover_letter', { source_resume: user.resume, job: { title, company, description: description.slice(0, 16000) }, tone, max_words: maxWords, focus })).trim();
								if (answer.length < 80 || answer.length > 12000) throw new Error('The writer did not return a complete letter. Please try again.');
								setText(answer);
								setNotice('Draft created. Review it, then save the version you want to keep.');
							})
						}
					>
						{busy ? 'Working...' : text ? 'Generate a new letter draft' : 'Draft cover letter'}
					</Button>
					<CareerField label="Your cover letter">
						<textarea rows={13} maxLength={12000} value={text} onChange={(event) => setText(event.target.value)} />
					</CareerField>
					<p className={words > maxWords ? 'jr-overdue' : ''} style={s.small}>
						{words} words · target {maxWords}
						{words > maxWords ? '. Shorten the letter to meet your target.' : ''}
					</p>
					<div style={s.row}>
						<Button
							small
							disabled={busy || !text.trim() || !validLimit || (text === saved?.text && focus === saved.focus && tone === saved.tone && maxWords === saved.maxWords)}
							onClick={() =>
								void run(async () => {
									const value = { text, sourceHash: hash, writerVersion: WRITER_VERSION, updatedAt: Date.now(), tone, maxWords, focus };
									await dataStore(client, 'user').setJson(`letter:${fp}`, value, 0);
									setSaved(value);
									setNotice('Cover letter saved for this role.');
								})
							}
						>
							Save cover letter
						</Button>
						<Button
							small
							variant="secondary"
							disabled={!text.trim()}
							onClick={() =>
								void navigator.clipboard
									.writeText(text)
									.then(() => setNotice('Cover letter copied.'))
									.catch(() => setError('Copy failed. Select the text to copy it manually.'))
							}
						>
							Copy cover letter
						</Button>
						<Button small variant="ghost" disabled={!text.trim()} onClick={() => downloadText(text, `${company}-${title}-cover-letter`)}>
							Download letter TXT
						</Button>
					</div>
					<p style={s.small}>{saved ? `Last saved ${new Date(saved.updatedAt).toLocaleString()}. ` : ''}Your original source is preserved. Review names, facts and wording before using the letter. Nothing is sent.</p>
				</fieldset>
			)}
		</div>
	);
};

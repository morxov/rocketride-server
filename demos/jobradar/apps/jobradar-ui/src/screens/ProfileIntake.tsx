import React, { useState } from 'react';
import { Banner, Button, DropZone } from 'shell';
import type { Profile } from '../lib/match';
import { importResume, sampleResume } from '../lib/ai';
import { importedIdentity, linkedinProfileUrl, type IdentitySource } from '../lib/workspace';
import { useApp } from '../state';
import { Panel, s } from '../ui';
import { CareerField } from './CareerForms';
export const ProfileIntake: React.FC<{ onApply: (value: ReturnType<typeof importedIdentity>) => Promise<void> }> = ({ onApply }) => {
	const { client, user } = useApp();
	const [kind, setKind] = useState<'resume' | 'linkedin'>('resume');
	const [text, setText] = useState('');
	const [url, setUrl] = useState('');
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const [draft, setDraft] = useState<{ profile: Profile; text: string; source: IdentitySource } | null>(null);
	const read = async (file: File) => {
		if (!client) return;
		setBusy('read');
		setError('');
		try {
			if (file.size > 8 * 1024 * 1024) throw new Error('Choose a file smaller than 8 MB.');
			if (!/\.(pdf|docx?|txt|md)$/i.test(file.name)) throw new Error('Choose a PDF, DOCX, TXT or Markdown file.');
			const source = { kind, name: file.name, url: kind === 'linkedin' ? linkedinProfileUrl(url) : '', importedAt: Date.now() };
			const result = await importResume(client, file);
			if (result.text.trim().length < 80 || result.text.length > 40000) throw new Error('Use readable profile text between 80 and 40,000 characters.');
			setDraft({ ...result, source });
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy('');
		}
	};
	const editField = (key: 'name' | 'headline' | 'skills' | 'target_roles') => ({
		value: draft ? (Array.isArray(draft.profile[key]) ? (draft.profile[key] as string[]).join(', ') : draft.profile[key]) : '',
		onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((current) => current && { ...current, profile: { ...current.profile, [key]: key === 'skills' || key === 'target_roles' ? event.target.value.split(',').map((value) => value.trim()) : event.target.value } }),
	});
	return (
		<Panel header={draft ? 'Review your imported profile' : 'Start with your experience'}>
			{error && <Banner variant="error">{error}</Banner>}
			{draft ? (
				<fieldset className="jr-career-form" disabled={!!busy}>
					<p>Review these details before replacing your saved source. Your applications stay in the tracker.</p>
					<div className="jr-career-grid">
						<CareerField label="Profile name">
							<input maxLength={150} {...editField('name')} />
						</CareerField>
						<CareerField label="Profile headline">
							<input maxLength={300} {...editField('headline')} />
						</CareerField>
					</div>
					<CareerField label="Skills, separated by commas">
						<textarea rows={2} maxLength={2000} {...editField('skills')} />
					</CareerField>
					<CareerField label="Suggested role titles, separated by commas">
						<input maxLength={600} {...editField('target_roles')} />
					</CareerField>
					<details>
						<summary>Review extracted source text</summary>
						<pre className="jr-source-preview">{draft.text}</pre>
					</details>
					<p style={s.small}>Only keep facts you can support. Existing search preferences stay as you set them; you can adjust them below.</p>
					<div style={s.row}>
						<Button
							disabled={!!busy}
							onClick={() => {
								setBusy('save');
								setError('');
								void Promise.resolve()
									.then(() => onApply(importedIdentity(draft.profile, draft.text, draft.source)))
									.then(() => {
										setDraft(null);
										setText('');
									})
									.catch((e: unknown) => setError(String(e)))
									.finally(() => setBusy(''));
							}}
						>
							{busy === 'save' ? 'Saving profile...' : 'Save reviewed profile'}
						</Button>
						<Button
							variant="ghost"
							disabled={!!busy}
							onClick={() => {
								setDraft(null);
								setError('');
							}}
						>
							Discard import
						</Button>
					</div>
				</fieldset>
			) : (
				<div className="jr-career-form">
					<div style={s.row}>
						<Button small pressed={kind === 'resume'} variant={kind === 'resume' ? 'primary' : 'secondary'} disabled={!!busy} onClick={() => setKind('resume')}>
							Resume
						</Button>
						<Button small pressed={kind === 'linkedin'} variant={kind === 'linkedin' ? 'primary' : 'secondary'} disabled={!!busy} onClick={() => setKind('linkedin')}>
							LinkedIn profile
						</Button>
					</div>
					{kind === 'linkedin' && (
						<>
							<p>Paste the About, Experience, Education and Skills sections from your own profile, or upload a profile PDF you already have.</p>
							<CareerField label="LinkedIn profile URL (optional)">
								<input type="url" maxLength={1000} value={url} disabled={!!busy} placeholder="https://www.linkedin.com/in/your-name" onChange={(event) => setUrl(event.target.value)} />
							</CareerField>
							<p style={s.small}>The link is a reference. JobRadar reads the text or file you provide; it does not sign in to LinkedIn.</p>
						</>
					)}
					{busy ? (
						<p role="status">Reading your source and extracting a profile...</p>
					) : (
						<DropZone
							title={kind === 'linkedin' ? 'Upload your LinkedIn profile PDF' : user?.profile ? 'Upload a new resume' : 'Upload your resume'}
							hint="PDF, DOCX, TXT or Markdown · up to 8 MB"
							onFiles={(files) => {
								const file = files[0];
								if (file) void read(file);
							}}
						/>
					)}
					<CareerField label={kind === 'linkedin' ? 'Paste LinkedIn profile text' : 'Paste resume text'}>
						<textarea rows={6} maxLength={40000} disabled={!!busy} value={text} placeholder="Paste the experience you want JobRadar to use." onChange={(event) => setText(event.target.value)} />
					</CareerField>
					<div style={s.row}>
						<Button small disabled={!!busy || text.trim().length < 80} onClick={() => void read(new File([text.trim()], kind === 'linkedin' ? 'linkedin-profile.txt' : 'resume.txt', { type: 'text/plain' }))}>
							Review imported text
						</Button>
						{!user?.profile && (
							<Button
								small
								variant="ghost"
								disabled={!!busy}
								onClick={() =>
									void sampleResume()
										.then(read)
										.catch((e: unknown) => setError(String(e)))
								}
							>
								Try a fictional sample
							</Button>
						)}
					</div>
					<p style={s.small}>Nothing changes until you review and save. Your imported text becomes the source for analysis, tailored resumes and cover letters.</p>
				</div>
			)}
		</Panel>
	);
};

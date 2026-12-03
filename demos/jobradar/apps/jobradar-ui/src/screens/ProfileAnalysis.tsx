import React, { useEffect, useRef, useState } from 'react';
import { Banner, Button } from 'shell';
import { write, WRITER_VERSION } from '../lib/ai';
import { profileReviewHash, readProfileReview, type ProfileReview } from '../lib/workspace';
import { dataStore } from '../lib/storage';
import { useApp } from '../state';
import { Panel, s } from '../ui';
export const ProfileAnalysis: React.FC = () => {
	const { client, user } = useApp();
	const [review, setReview] = useState<ProfileReview | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const context = profileReviewHash(user?.resume ?? '', user?.prefs.roles ?? []);
	const latestContext = useRef(context);
	latestContext.current = context;
	useEffect(() => {
		let alive = true;
		setReview(null);
		setError('');
		if (client)
			void dataStore(client, 'user')
				.getJson<ProfileReview>('profile-review')
				.then((value) => {
					if (alive && value?.contextHash === context && value.writerVersion === WRITER_VERSION) setReview(value);
				})
				.catch((e: unknown) => alive && setError(String(e)));
		return () => {
			alive = false;
		};
	}, [client, context]);
	if (!user?.resume || !client) return null;
	return (
		<Panel
			header="Profile analysis"
			headerActions={
				<Button
					small
					disabled={busy}
					onClick={() => {
						setBusy(true);
						setError('');
						void write(client, 'profile_review', { source_resume: user.resume, target_roles: user.prefs.roles })
							.then((raw) => readProfileReview(raw, user.resume, user.prefs.roles, WRITER_VERSION))
							.then(async (value) => {
								if (latestContext.current !== value.contextHash) throw new Error('Your source changed. Run the profile analysis again.');
								await dataStore(client, 'user').setJson('profile-review', value, 0);
								setReview(value);
							})
							.catch((e: unknown) => setError(String(e)))
							.finally(() => setBusy(false));
					}}
				>
					{busy ? 'Reviewing profile...' : review ? 'Refresh profile analysis' : 'Analyze my profile'}
				</Button>
			}
		>
			<p style={s.small}>Review your experience against your target roles. This is writing guidance, not an ATS score or a hiring prediction.</p>
			{error && <Banner variant="error">{error}</Banner>}
			{review ? (
				<div className="jr-career-stack">
					<p>{review.summary}</p>
					<div className="jr-career-grid">
						<div>
							<h3>Strengths you can support</h3>
							{review.strengths.map((item, index) => (
								<article key={index}>
									<strong>{item.point}</strong>
									<blockquote className="jr-evidence-quote">{item.evidence}</blockquote>
								</article>
							))}
							{!review.strengths.length && <p>No source quotes passed verification. Add more detail to your source.</p>}
						</div>
						<div>
							<h3>What to improve next</h3>
							{review.improvements.map((item, index) => (
								<article key={index}>
									<strong>{item.area}</strong>
									<p>{item.action}</p>
								</article>
							))}
						</div>
					</div>
					<p style={s.small}>Saved {new Date(review.updatedAt).toLocaleString()}. Strength evidence is checked against your imported text.</p>
				</div>
			) : (
				<p>Find the experience to emphasize, missing context to add, and practical steps to improve your applications.</p>
			)}
		</Panel>
	);
};

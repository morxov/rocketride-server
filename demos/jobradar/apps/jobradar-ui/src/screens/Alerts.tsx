import React, { useEffect, useState } from 'react';
import { Banner, Button } from 'shell';
import { changeAlerts } from '../lib/store';
import { ago } from '../lib/match';
import { eligibleAlert, type AlertData } from '../lib/workspace';
import { useApp } from '../state';
import { Panel, PageHeader, s } from '../ui';
import { CareerField } from './CareerForms';
export const Alerts: React.FC = () => {
	const app = useApp();
	const { client, user, jobs } = app;
	const [settings, setSettings] = useState({ enabled: true, minScore: 60, maxAgeHours: 72 });
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [unreadOnly, setUnreadOnly] = useState(false);
	useEffect(() => {
		if (user) setSettings({ enabled: user.alerts.enabled, minScore: user.alerts.minScore, maxAgeHours: user.alerts.maxAgeHours });
	}, [user?.alerts.enabled, user?.alerts.minScore, user?.alerts.maxAgeHours]);
	if (!client || !user) return null;
	const save = async (update: (current: AlertData) => AlertData, message = '') => {
		setBusy(true);
		setError('');
		setNotice('');
		try {
			const alerts = await changeAlerts(client, update);
			app.patchUser((current) => ({ ...current, alerts }));
			setNotice(message);
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	};
	const dirty = settings.enabled !== user.alerts.enabled || settings.minScore !== user.alerts.minScore || settings.maxAgeHours !== user.alerts.maxAgeHours;
	const valid = Number.isInteger(settings.minScore) && settings.minScore >= 0 && settings.minScore <= 100;
	const rows = user.alerts.items.filter((item) => !unreadOnly || !item.readAt);
	const excluded = new Set([...user.hidden, ...user.tracker.map((item) => item.fp)]);
	const preview = jobs.filter((job) => eligibleAlert(job, { ...user.alerts, ...settings, enabled: true }, excluded)).length;
	return (
		<div style={s.page}>
			<div style={s.inner}>
				<PageHeader
					title="New-role alerts"
					subtitle="Spot a relevant opening, prepare your documents, and choose when to apply."
					actions={
						<Button small disabled={app.refreshing} onClick={() => void app.refreshNow()}>
							{app.refreshing ? 'Checking...' : 'Check for new roles'}
						</Button>
					}
				/>
				<div className="jr-career-stack">
					{error && <Banner variant="error">{error}</Banner>}
					{notice && <Banner variant="info">{notice}</Banner>}
					<Panel header="Your alert preferences">
						<fieldset className="jr-career-form" disabled={busy}>
							<label style={s.row}>
								<input type="checkbox" checked={settings.enabled} onChange={(event) => setSettings({ ...settings, enabled: event.target.checked })} />
								Collect new-role alerts in JobRadar
							</label>
							<div className="jr-career-grid">
								<CareerField label="Minimum alert match score">
									<input type="number" min={0} max={100} value={settings.minScore} onChange={(event) => setSettings({ ...settings, minScore: Number(event.target.value) })} />
								</CareerField>
								<CareerField label="Posting age for alerts">
									<select value={settings.maxAgeHours} onChange={(event) => setSettings({ ...settings, maxAgeHours: Number(event.target.value) })}>
										<option value={24}>Last 24 hours</option>
										<option value={72}>Last 3 days</option>
										<option value={168}>Last 7 days</option>
									</select>
								</CareerField>
							</div>
							<div style={s.row}>
								<Button small disabled={busy || !dirty || !valid} onClick={() => void save((current) => ({ ...current, ...settings }), 'Alert preferences saved.')}>
									Save alert preferences
								</Button>
								<span style={s.small}>{preview} current roles meet this filter. Existing roles are not added as new alerts.</span>
							</div>
							<p style={s.small}>Checks run every 10 minutes while JobRadar is open. Only newly discovered roles trigger alerts. Hidden, tracked, stale and previously notified roles are excluded. Alerts are private to this account; external channels are not connected.</p>
						</fieldset>
					</Panel>
					<Panel
						header={`Alert inbox (${user.alerts.items.filter((item) => !item.readAt).length} unread)`}
						headerActions={
							<Button small variant="ghost" disabled={busy || !user.alerts.items.some((item) => !item.readAt)} onClick={() => void save((current) => ({ ...current, items: current.items.map((item) => ({ ...item, readAt: item.readAt || Date.now() })) }))}>
								Mark all alerts read
							</Button>
						}
					>
						<label style={{ ...s.row, marginBottom: 18 }}>
							<input type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} />
							Show unread alerts only
						</label>
						{rows.map((item) => {
							const available = jobs.some((job) => job.fp === item.fp) || user.tracker.some((job) => job.fp === item.fp);
							const open = (tab?: 'resume' | 'write') => {
								app.openJob(item.fp, tab);
								void save((current) => ({ ...current, items: current.items.map((row) => (row.fp === item.fp ? { ...row, readAt: row.readAt || Date.now() } : row)) }));
							};
							return (
								<article className="jr-alert-row" key={item.fp}>
									<div>
										<span className="jr-eyebrow">
											{item.readAt ? 'Read' : 'New role'} · match {item.score}
										</span>
										<h3>{item.title}</h3>
										<p>
											{item.company} · posted {ago(item.posted)} · found {ago(item.discoveredAt / 1000)}
										</p>
									</div>
									<div style={s.row}>
										<Button small disabled={busy || !available} onClick={() => open()}>
											Review role
										</Button>
										<Button small variant="secondary" disabled={busy || !available} onClick={() => open('resume')}>
											Prepare resume
										</Button>
										<Button small variant="secondary" disabled={busy || !available} onClick={() => open('write')}>
											Cover letter
										</Button>
										<a className="jr-career-text-button" href={item.url} target="_blank" rel="noreferrer">
											Open application ↗
										</a>
									</div>
									{!available && <p style={s.small}>This role is outside the current feed. Check the source posting for its current status.</p>}
								</article>
							);
						})}
						{!rows.length && (
							<div className="jr-career-empty">
								<h3>{unreadOnly && user.alerts.items.length ? 'You have read all your alerts.' : 'Your next opening will appear here.'}</h3>
								<p>Keep JobRadar open to collect matching new roles. You can explore current matches now.</p>
								<Button small variant="secondary" onClick={() => app.setView('jobs')}>
									Explore current matches
								</Button>
							</div>
						)}
					</Panel>
				</div>
			</div>
		</div>
	);
};

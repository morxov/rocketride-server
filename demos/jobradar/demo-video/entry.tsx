import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../apps/jobradar-ui/src/App';
import { useApp, dismissToast } from '../apps/jobradar-ui/src/state';
import { installDemoSources } from './client';
import { primary } from './seed';
import '../apps/jobradar-ui/node_modules/shell/dist/themes/rocketride-default.css';
import './film.css';
installDemoSources();
sessionStorage.setItem('jobradar:gmail:task', 'isolated-demo');
const walkthrough = new URLSearchParams(window.location.search).has('walkthrough');
if (walkthrough) document.documentElement.classList.add('walkthrough-mode');
type Caption = { number: string; title: string; detail: string; tag?: string };
function Film() {
	const app = useApp();
	const [caption, setCaption] = useState<Caption>({ number: '01', title: 'Your next opportunity starts here.', detail: 'JobRadar, powered by RocketRide', tag: 'THE COMPLETE JOB SEARCH' });
	(window as any).demo = { app, primary, caption: setCaption, clearToasts: () => app.toasts.forEach(t => dismissToast(t.id)) };
	if (walkthrough) return <main className="walkthrough"><div className="walkthrough-app"><App /></div><div className="walkthrough-disclosure">DEMO WORKSPACE · Real employer snapshots · Fictional applicant, applications and email · Recorded AI output</div></main>;
	return <main className="film">
		<div className="film-top"><span className="film-wordmark"><span className="film-mark">◎</span> JobRadar</span><span className="film-top-right">PRODUCT TOUR <span>45 SECONDS</span></span></div>
		<div className="film-window"><div className="film-chrome"><i/><i/><i/><span>JobRadar workspace</span><b>DEMO ACCOUNT</b></div><div className="film-app"><App /></div></div>
		<footer className="film-caption"><div className="film-step">{caption.number}<span>/ 15</span></div><div><div className="film-tag">{caption.tag ?? 'FIND. PREPARE. FOLLOW THROUGH.'}</div><h1>{caption.title}</h1><p>{caption.detail}</p></div><span className="film-powered">Built on<br/><strong>RocketRide ↗</strong></span></footer>
		<div className="film-disclosure">Real employer listings · Snapshot: Dec 8, 2026 · Fictional candidate, applications, contacts and email · Recorded AI output</div>
	</main>;
}
createRoot(document.getElementById('root')!).render(<Film />);

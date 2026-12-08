// Deliberate choreography: one feature at a time, followed by a real reading pause.
export async function runCalmStory(s) {
	const { page, button, click, nav, tab, paste, scrollTo, read, chapter, primary, primaryMatch, manual } = s;
	chapter('Home', 'A clear place to start.', 'New matches, upcoming follow-ups, and application progress in one workspace.');
	await read('dashboard', 8);

	chapter('Job matches', 'Find relevant opportunities.', 'Search real company listings. Review match scores, freshness warnings, and merged sources.');
	await nav('Job Matches');
	await click(page.getByRole('tab', { name: /All matches/i }));
	await click(button('Hide stale'));
	await paste(page.getByPlaceholder('Search title, company, city'), 'Figma');
	await read('job-matches', 8);
	await click(button(`View ${primaryMatch.title} at ${primary.company}`));
	await read('role-overview', 7);

	chapter('Explain fit', 'Understand the match.', 'See which experience supports the role, and which requirements still need review.');
	await tab('Explain fit');
	await click(button('Explain my fit'), 650);
	await scrollTo(page.getByRole('heading', { name: 'Verdict', exact: true }));
	await read('fit', 25);
	await scrollTo(page.getByRole('heading', { name: 'Gaps to be honest about', exact: true }));
	await read('fit-gaps', 12);

	chapter('Resume tailoring', 'Make your experience relevant.', 'Create an editable version for this role. Check keywords without inventing skills or experience.');
	await tab('Resume');
	await click(button('Tailor my resume'), 650);
	await page.getByLabel('Review and edit your resume', { exact: true }).waitFor();
	await click(button('Check keywords'));
	await read('keywords', 8);
	await scrollTo(page.getByLabel('Review and edit your resume', { exact: true }));
	await click(button('Download TXT'));
	await read('resume-editor', 10);

	chapter('Cover letters', 'Start with a role-specific draft.', 'Review and edit the letter before using it. Short cover notes and follow-up drafts are also available.');
	await tab('Cover letter & drafts');
	await click(page.getByRole('button', { name: /Draft cover letter|Create cover letter/ }), 650);
	const coverLetter = page.getByLabel(/cover letter text|Your cover letter|Review.*cover letter/i).first();
	await scrollTo(coverLetter);
	await read('cover-letter', 18);
	await coverLetter.evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }));
	await page.waitForTimeout(900);
	await read('cover-letter-close', 12);

	chapter('Application plans', 'Keep the next steps clear.', 'Save the role, record your application, and organize deadlines, priorities, and preparation tasks.');
	await click(button('Save to tracker'));
	await click(button('Mark applied'));
	await click(page.getByRole('tab', { name: /^Tracker:/ }));
	await scrollTo(page.getByText('Application plan', { exact: true }));
	await read('application-plan', 9);

	chapter('Job tracker', 'See every application stage.', 'Follow roles from Saved through Interview and Offer, with notes, reminders, and CSV export.');
	await nav('Job Tracker');
	await read('tracker', 10);

	chapter('Manual capture', 'Bring a role from any job board.', 'Save its public URL and description so the posting stays available in your workspace.');
	await click(button('Add any job'));
	await paste(page.getByLabel('Job title', { exact: true }), manual.title);
	await paste(page.getByLabel('Company', { exact: true }), manual.company);
	await paste(page.getByLabel('Posting URL', { exact: true }), manual.url);
	await paste(page.getByLabel('Location', { exact: true }), manual.locations.join(', '));
	await paste(page.getByLabel('Saved job description', { exact: true }), manual.description || 'Public role metadata captured for this demo. Refer to the original posting for the full description.');
	await read('manual-capture', 7);
	await click(page.getByRole('button', { name: /Save.*tracker|Add to tracker|Save job/i }));
	await click(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }));

	chapter('Recruiting email', 'Turn an update into a next step.', 'Read a sample interview invitation, review the proposed change, then confirm the tracker update.');
	await nav('Email');
	await click(button('Search Gmail'), 650);
	await click(page.locator('.jr-mail-row'), 650);
	await page.getByLabel('Related tracked application', { exact: true }).selectOption(primary.fp);
	await scrollTo(page.locator('.jr-mail-body'));
	await read('email-message', 14);
	await click(button('Review application update'), 650);
	await scrollTo(page.locator('.jr-mail-analysis'));
	await read('email-review', 10);
	await click(page.getByRole('button', { name: /Confirm tracker update/ }));
	await page.waitForFunction(fp => window.demo.app.user.tracker.find(t => t.fp === fp)?.status === 'interview', primary.fp);
	await read('email-confirmed', 4);

	chapter('Role alerts', 'Keep relevant roles in view.', 'Set score and age preferences. Review saved alerts and jump to a role, resume, or cover letter.');
	await nav('Alerts');
	await scrollTo(page.getByText(/Alert inbox \(/));
	await read('alerts', 10);

	chapter('Networking', 'Follow up thoughtfully.', 'Keep contacts and follow-up dates together. Draft outreach from your own experience for review.');
	await nav('Career tools');
	await tab('Networking');
	await click(button('Draft outreach'), 650);
	await scrollTo(page.getByLabel(/Outreach draft for/));
	await read('networking', 18);

	chapter('Interview preparation', 'Arrive with a plan.', 'Keep interview dates, download a calendar event, and practice using evidence from your resume.');
	await tab('Interviews');
	await read('interview-calendar', 7);
	await click(button('Download calendar file'));
	await page.getByLabel(/^Practice application/).selectOption(primary.fp);
	await click(button('Build practice plan'), 650);
	await scrollTo(page.locator('.jr-question-list'));
	await read('interview-plan', 10);
	await paste(page.getByLabel('Your practice answer', { exact: true }), 'I built a React dashboard used by 200 students to find campus events. I implemented REST APIs and PostgreSQL queries for event search, and added automated tests and GitHub Actions.');
	await click(button('Get practice feedback'), 650);
	await scrollTo(page.locator('.jr-practice-feedback'));
	await read('interview-feedback', 18);

	chapter('Answer bank', 'Reuse your strongest examples.', 'Save application answers, adapt them to a role, and copy or download the version you have reviewed.');
	await tab('Answer bank');
	await click(button('Edit answer'));
	await scrollTo(page.locator('textarea[rows="9"]'));
	await read('answer-bank', 10);

	chapter('Search assistant', 'Ask with your search in context.', 'Get guidance based on your matches, applications, and reminders, with you deciding what happens next.');
	await nav('Assistant');
	await paste(page.getByPlaceholder('Ask about jobs, your applications, or paste a job link'), 'What should I focus on next?');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(900);
	await read('assistant', 18);

	chapter('Profile and preferences', 'Build from your real experience.', 'Import resume or LinkedIn text, review it, and get source-grounded suggestions for improvement.');
	await nav('Profile');
	await read('profile-intake', 8);
	await click(button('Analyze my profile'), 650);
	await scrollTo(page.getByText('Profile analysis', { exact: true }));
	await read('profile-analysis', 18);

	chapter('Search insights', 'See your progress over time.', 'Review the application funnel, response rates, weekly goals, and application cadence.');
	await nav('Career tools');
	await page.getByRole('heading', { name: 'Your search funnel', exact: true }).waitFor();
	await read('insights', 16);
}

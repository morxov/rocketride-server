// Fixed safe areas for the one-minute film. Video and captions never overlap.
export const highlightLayout = {
	background: '#f4f7fa',
	app: { x: 176, y: 32, width: 1568, height: 882 },
	footerHeight: 148,
	footerY: 932,
	captionLeft: 176,
	captionRight: 1744,
};

export function highlightCaptionHtml(index, total) {
	const marks = Array.from({ length: total }, (_, i) => `<span class="mark${i === index ? ' active' : i < index ? ' complete' : ''}"></span>`).join('');
	return `<!doctype html><html><head><style>
		* { box-sizing: border-box; }
		html, body { margin: 0; width: 1920px; height: ${highlightLayout.footerHeight}px; background: transparent; }
		footer { position: relative; height: 100%; margin: 0 ${1920 - highlightLayout.captionRight}px 0 ${highlightLayout.captionLeft}px; border-top: 1px solid #dce5eb; }
		.kicker { position: absolute; left: 0; top: 22px; margin: 0; color: #398b9f;
			font: 500 12px/18px ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 1.6px; text-transform: uppercase; }
		.title { position: absolute; left: 0; top: 48px; width: 1280px; margin: 0; color: #243239;
			font: 600 34px/42px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; letter-spacing: -0.8px; white-space: nowrap; }
		.progress { position: absolute; right: 0; top: 69px; display: flex; gap: 8px; }
		.mark { width: 26px; height: 3px; background: #dbe4e9; }
		.mark.complete { background: #accdd6; }
		.mark.active { background: #4a9eb6; }
	</style></head><body><footer><p class="kicker"></p><h1 class="title"></h1><div class="progress" aria-hidden="true">${marks}</div></footer></body></html>`;
}

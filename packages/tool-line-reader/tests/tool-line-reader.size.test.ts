import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

await import("../tool-line-reader.svelte");

// A custom element mounts its component on a microtask, and the DOM updates on one.
const flush = async () => {
	for (let i = 0; i < 5; i++) await Promise.resolve();
};

// happy-dom resolves no containing block, so the viewport stands in for it.
const browserPage = (
	window as unknown as {
		happyDOM: { setViewport(size: { width: number; height: number }): void };
	}
).happyDOM;
const DEFAULT_VIEWPORT = {
	width: window.innerWidth,
	height: window.innerHeight,
};

async function mountVisible() {
	const reader = document.createElement("pie-tool-line-reader");
	reader.setAttribute("visible", "true");
	document.body.append(reader);
	await flush();
	const panel = reader.shadowRoot?.querySelector<HTMLElement>(
		".pie-tool-line-reader",
	);
	if (!panel) throw new Error("line reader panel did not render");
	return panel;
}

/** Presses `key` on `target` `times` over, as a learner holding it down. */
async function hold(target: Element, key: string, times: number) {
	for (let i = 0; i < times; i++) {
		target.dispatchEvent(
			new KeyboardEvent("keydown", {
				key,
				bubbles: true,
				composed: true,
				cancelable: true,
			}),
		);
	}
	await flush();
}

const handle = (panel: HTMLElement, which: "pane" | "frame") => {
	const found = panel.querySelector(
		`.pie-tool-line-reader__resize-handle--${which}`,
	);
	if (!found) throw new Error(`no ${which} resize handle`);
	return found;
};

const heightOf = (panel: HTMLElement) => Number.parseFloat(panel.style.height);

afterEach(async () => {
	browserPage.setViewport(DEFAULT_VIEWPORT);
	document.body.replaceChildren();
	await flush();
});

test("the frame grows the reader to 1500px tall", async () => {
	browserPage.setViewport({ width: 2560, height: 2000 });
	const panel = await mountVisible();

	await hold(handle(panel, "frame"), "ArrowDown", 100);

	expect(heightOf(panel)).toBe(1500);
});

test("the reader's 1500px is the same however the window and the frame share it", async () => {
	browserPage.setViewport({ width: 2560, height: 2000 });
	const panel = await mountVisible();

	// The frame first: the window then cannot take the reader past it.
	await hold(handle(panel, "frame"), "ArrowDown", 100);
	await hold(handle(panel, "pane"), "ArrowDown", 30);
	expect(heightOf(panel)).toBe(1500);

	// The window first, at its tallest, then the frame.
	await hold(handle(panel, "frame"), "ArrowUp", 100);
	await hold(handle(panel, "pane"), "ArrowDown", 30);
	await hold(handle(panel, "frame"), "ArrowDown", 100);
	expect(heightOf(panel)).toBe(1500);
});

test("the reader grows no taller than the box it was placed on", async () => {
	browserPage.setViewport({ width: 1440, height: 600 });
	const panel = await mountVisible();

	await hold(handle(panel, "frame"), "ArrowDown", 100);
	await hold(handle(panel, "pane"), "ArrowDown", 30);

	// The box less the gutter kept clear at each edge.
	expect(heightOf(panel)).toBe(592);
});

test("a box made shorter than the reader shrinks the reader to fit", async () => {
	browserPage.setViewport({ width: 2560, height: 2000 });
	const panel = await mountVisible();
	await hold(handle(panel, "frame"), "ArrowDown", 100);

	browserPage.setViewport({ width: 2560, height: 600 });
	await flush();

	expect(heightOf(panel)).toBe(592);
});

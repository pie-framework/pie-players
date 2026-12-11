import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

await import("../tool-line-reader.svelte");

// A custom element mounts its component on a microtask, and the DOM updates on one.
const flush = async () => {
	for (let i = 0; i < 5; i++) await Promise.resolve();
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

/** Presses `target` with a primary pointer; returns whether a drag claimed it. */
function press(target: Element): boolean {
	const event = new PointerEvent("pointerdown", {
		bubbles: true,
		composed: true,
		cancelable: true,
		button: 0,
		pointerId: 1,
	});
	target.dispatchEvent(event);
	return event.defaultPrevented;
}

afterEach(async () => {
	document.body.replaceChildren();
	await flush();
});

// The browser routes a press inside the reading window to the content beneath
// (PIE-1747); in a real page the root never receives it. One that reaches it
// anyway, as here, is still not claimed for a drag.
test("a press on the panel outside its frame does not start a drag", async () => {
	const panel = await mountVisible();
	expect(press(panel)).toBe(false);
	expect(press(panel.querySelector(".pie-tool-line-reader__frame")!)).toBe(
		false,
	);
});

test("each band and edge of the frame starts a drag", async () => {
	const panel = await mountVisible();
	const grips = [...panel.querySelectorAll(".pie-tool-line-reader__grip")];
	expect(
		grips.map((grip) => grip.className.match(/__grip--(\w+)/)?.[1]),
	).toEqual(["top", "bottom", "left", "right"]);
	for (const grip of grips) {
		expect(press(grip)).toBe(true);
		// Ends the gesture, so the next press can claim one.
		panel.dispatchEvent(
			new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }),
		);
	}
});

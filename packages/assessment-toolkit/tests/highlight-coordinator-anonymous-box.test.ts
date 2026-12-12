/**
 * Safari 26 and older paint no `::highlight()` on text in an anonymous box, so
 * a highlight over all the text of the element generating one marks the
 * element, and every other range keeps painting as a range.
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from "bun:test";
import { anonymousBoxOwner } from "../src/services/anonymous-box";
import {
	HighlightColor,
	HighlightCoordinator,
} from "../src/services/HighlightCoordinator";

class SetHighlight extends Set<Range> {}

let highlights: Map<string, SetHighlight>;
let savedCss: PropertyDescriptor | undefined;
let savedHighlight: PropertyDescriptor | undefined;

const define = (name: string, value: unknown) =>
	Object.defineProperty(globalThis, name, {
		value,
		configurable: true,
		writable: true,
	});

const installHighlights = () => {
	highlights = new Map();
	define("CSS", { highlights });
	define("Highlight", SetHighlight);
};

const mount = (html: string): HTMLElement => {
	const host = document.createElement("div");
	host.innerHTML = html;
	document.body.append(host);
	return host;
};

/** A range over `word` in the first text node under `root` that holds it. */
const rangeOverWord = (root: Node, word: string): Range => {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const index = (node as Text).data.indexOf(word);
		if (index < 0) continue;
		const range = document.createRange();
		range.setStart(node, index);
		range.setEnd(node, index + word.length);
		return range;
	}
	throw new Error(`no text holds ${word}`);
};

const painted = (name: string): string[] =>
	[...(highlights.get(name) ?? [])].map((range) => range.toString());

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
	savedCss = Object.getOwnPropertyDescriptor(globalThis, "CSS");
	savedHighlight = Object.getOwnPropertyDescriptor(globalThis, "Highlight");
});

afterEach(() => {
	document.body.replaceChildren();
	document.getElementById("pie-highlight-styles-v2")?.remove();
	document.documentElement.removeAttribute("style");
	for (const [name, descriptor] of [
		["CSS", savedCss],
		["Highlight", savedHighlight],
	] as const) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else delete (globalThis as Record<string, unknown>)[name];
	}
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

describe("anonymousBoxOwner", () => {
	test.each([
		["an inline-flex label", `<span id="o" style="display:inline-flex"> drive </span>`],
		["a flex container", `<div id="o" style="display:flex">drive</div>`],
		["a grid container", `<div id="o" style="display:grid">drive</div>`],
		["a block beside an empty block child", `<div id="o">drive<div></div></div>`],
		[
			"a flex container through display: contents",
			`<div id="o" style="display:flex"><span style="display:contents">drive</span></div>`,
		],
	])("is the element generating the box for text filling %s", (_, html) => {
		const host = mount(html);
		expect(anonymousBoxOwner(rangeOverWord(host, "drive"))).toBe(
			host.querySelector("#o"),
		);
	});

	test.each([
		["a plain span", `<span>drive</span>`],
		["an inline-block", `<div style="display:inline-block">drive</div>`],
		[
			"an inline-flex label whose text sits in its own span",
			`<span style="display:inline-flex"><span>drive</span></span>`,
		],
		["part of a flex container's text", `<div style="display:flex">drive home</div>`],
		["text beside a block child with text", `<li>drive<ul><li>nested</li></ul></li>`],
		[
			"text beside another flex item",
			`<div style="display:flex"><b>bold</b> drive</div>`,
		],
	])("is null for %s", (_, html) => {
		const host = mount(html);
		expect(anonymousBoxOwner(rangeOverWord(host, "drive"))).toBeNull();
	});

	test("looks through a slot to the flex container rendering it", () => {
		const host = mount(`<span id="o">drive</span>`);
		const owner = host.querySelector("#o") as HTMLElement;
		const root = owner.attachShadow({ mode: "open" });
		root.innerHTML = `<span id="box" style="display:inline-flex"><slot></slot></span>`;
		// happy-dom assigns no slot to text; a browser does.
		Object.defineProperty(owner.firstChild as Text, "assignedSlot", {
			value: root.querySelector("slot"),
		});
		expect(anonymousBoxOwner(rangeOverWord(owner, "drive"))).toBe(
			root.querySelector("#box"),
		);
	});
});

describe("HighlightCoordinator anonymous-box marking", () => {
	test("marks a choice label in place of the word and sentence ranges", () => {
		installHighlights();
		const coordinator = new HighlightCoordinator();
		const host = mount(
			`<p>I am going to the car.</p><span id="choice" style="display:inline-flex">drive</span>`,
		);
		const choice = host.querySelector("#choice") as HTMLElement;

		coordinator.highlightTTSSentence([rangeOverWord(host, "drive")]);
		coordinator.highlightTTSWord([rangeOverWord(host, "drive")]);
		expect(choice.getAttribute("data-pie-tts-word-element")).toBe("true");
		expect(choice.getAttribute("data-pie-tts-sentence-element")).toBe("true");
		expect(painted("pie-tts-word")).toEqual([]);
		expect(painted("pie-tts-sentence")).toEqual([]);

		coordinator.highlightTTSWord([rangeOverWord(host, "car")]);
		expect(choice.hasAttribute("data-pie-tts-word-element")).toBe(false);
		expect(painted("pie-tts-word")).toEqual(["car"]);

		coordinator.clearTTS();
		expect(choice.hasAttribute("data-pie-tts-sentence-element")).toBe(false);
		coordinator.destroy();
	});

	test("an annotation over a whole label marks it in its colour and keeps its range", () => {
		installHighlights();
		const coordinator = new HighlightCoordinator();
		const host = mount(`<span id="choice" style="display:inline-flex">drive</span>`);
		const choice = host.querySelector("#choice") as HTMLElement;

		const first = coordinator.addAnnotation(
			rangeOverWord(host, "drive"),
			HighlightColor.YELLOW,
		);
		expect(choice.getAttribute("data-pie-annotation-element")).toBe("yellow");
		expect(painted("pie-annotation-yellow")).toEqual(["drive"]);

		const second = coordinator.addAnnotation(
			rangeOverWord(host, "drive"),
			HighlightColor.GREEN,
		);
		expect(choice.getAttribute("data-pie-annotation-element")).toBe("green");

		coordinator.changeAnnotationColor(first, HighlightColor.PINK);
		expect(choice.getAttribute("data-pie-annotation-element")).toBe("green");

		coordinator.removeAnnotation(second);
		expect(choice.getAttribute("data-pie-annotation-element")).toBe("pink");

		coordinator.clearAnnotations();
		expect(choice.hasAttribute("data-pie-annotation-element")).toBe(false);
		coordinator.destroy();
	});

	test("an annotation over part of a label stays a range", () => {
		installHighlights();
		const coordinator = new HighlightCoordinator();
		const host = mount(`<span id="choice" style="display:inline-flex">drive home</span>`);

		coordinator.addAnnotation(rangeOverWord(host, "home"), HighlightColor.BLUE);
		expect(
			host.querySelector("#choice")?.hasAttribute("data-pie-annotation-element"),
		).toBe(false);
		expect(painted("pie-annotation-blue")).toEqual(["home"]);
		coordinator.destroy();
	});
});

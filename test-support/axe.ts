import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { mediaDisabledAxeRules } from "./a11y-media";

/**
 * The axe rules every PIE accessibility test runs: WCAG 2.0, 2.1 and 2.2 at
 * levels A and AA, and axe's best practices.
 *
 * Without tags axe runs its default set, which leaves out `target-size` (2.5.8,
 * AA since WCAG 2.2). With the WCAG tags alone it leaves out the best practices,
 * `heading-order` and the landmark rules among them. Naming all six keeps every
 * scan on the same rules.
 */
export const AXE_TAGS = [
	"wcag2a",
	"wcag2aa",
	"wcag21a",
	"wcag21aa",
	"wcag22aa",
	"best-practice",
] as const;

/**
 * An axe scan of `page` on `AXE_TAGS`, without the rules the current media
 * project turns off (see `a11y-media.ts`). Scope it with `include` and
 * `exclude`, then `analyze()`.
 *
 * A rule the spec turns off itself goes in `disableRules`, with the reason
 * beside it. Do not call `disableRules` on the builder: it replaces the list,
 * which would turn the media project's rules back on.
 */
export function axeBuilder(
	page: Page,
	{ disableRules = [] }: { disableRules?: readonly string[] } = {},
): AxeBuilder {
	return new AxeBuilder({ page })
		.withTags([...AXE_TAGS])
		.disableRules([...disableRules, ...mediaDisabledAxeRules()]);
}

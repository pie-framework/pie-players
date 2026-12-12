import type { ToolkitCoordinator } from "@pie-players/pie-assessment-toolkit";
import type { ToolkitCoordinatorWithSectionController } from "@pie-players/pie-section-player-tools-shared";
import { expect, test } from "bun:test";

import type {
	SectionControllerLike,
	ToolkitCoordinatorLike,
} from "../element-props.js";

// Compile-time: the toolkit's coordinator satisfies the panel's structural prop
// type, so a host passes its coordinator unchanged, and the prop type satisfies
// the one the shared subscription helpers take, which the panel hands it to.
// The coordinator class, not `ToolkitCoordinatorApi`, because the panel also
// calls `onSectionControllerLifecycle`. `typecheck` fails if either drifts.
const accepts = (coordinator: ToolkitCoordinator): ToolkitCoordinatorLike =>
	coordinator;
const handsOn = (
	coordinator: ToolkitCoordinatorLike,
): ToolkitCoordinatorWithSectionController<SectionControllerLike> =>
	coordinator;

test("the toolkit coordinator satisfies the panel's coordinator prop", () => {
	expect(typeof accepts).toBe("function");
	expect(typeof handsOn).toBe("function");
});

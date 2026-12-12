import type { ToolRegistry } from "@pie-players/pie-assessment-toolkit";
import {
	createCalculatorToolRegistration,
	createPackagedToolRegistry,
} from "@pie-players/pie-default-tool-loaders";

export type SectionDemoCalculatorProvider = "desmos" | "geogebra" | "cortex";

// The packaged set covers Desmos and GeoGebra; the demos add Cortex, the way a
// host composes in a backend the packaged set leaves out. Which backend runs
// still comes from `tools.providers.calculator`.
const calculatorToolRegistration = createCalculatorToolRegistration({
	providers: {
		"calculator-cortex": {
			providerName: "PIE Open-Source Calculator",
			version: "1",
			requiresAuth: false,
			backend: "cortex",
			load: async () =>
				(await import("@pie-players/pie-calculator-cortex"))
					.CortexCalculatorProvider,
			initializationErrorMessage:
				"Failed to initialize the PIE open-source calculator provider. Confirm that this browser supports module workers and that the bundled worker assets are available.",
		},
	},
});

export function createSectionDemoToolRegistry(): ToolRegistry {
	return createPackagedToolRegistry({
		overrides: { calculator: calculatorToolRegistration },
	});
}

/** The demo app's Desmos key, from its auth route. */
async function fetchDesmosAuthConfig() {
	const response = await fetch("/api/tools/desmos/auth");
	if (!response.ok) {
		throw new Error(`Desmos auth request failed (${response.status})`);
	}
	const payload = await response.json();
	return payload?.apiKey ? { apiKey: payload.apiKey } : {};
}

/**
 * A demo's `tools.providers.calculator`: `provider` picks the adapter, Desmos
 * unless named, and `config` sits beside it as the vendor-neutral fields the
 * adapter reads (`restrictedMode`, `settings`).
 */
export function sectionDemoCalculatorProvider(
	provider: SectionDemoCalculatorProvider = "desmos",
	config?: { restrictedMode?: boolean; settings?: Record<string, unknown> },
) {
	return {
		provider:
			provider === "cortex"
				? { id: "calculator-cortex" }
				: provider === "geogebra"
					? { id: "calculator-geogebra" }
					: {
							id: "calculator-desmos",
							runtime: { authFetcher: fetchDesmosAuthConfig },
						},
		...config,
	};
}

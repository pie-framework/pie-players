<svelte:options
	customElement={{
		tag: 'pie-tool-answer-eliminator',
		shadow: 'open',
		props: {
			visible: { type: 'Boolean', attribute: 'visible' },
			strategy: { type: 'String', attribute: 'strategy' },
			interaction: { type: 'String', attribute: 'interaction' },
			alwaysOn: { type: 'Boolean', attribute: 'always-on' },

			// Store key per PIE element, by model id (JS property only)
			elementStateKeys: { type: 'Object', reflect: false },
			// Model ids of the elements whose choices take a toggle (JS property only)
			elementIds: { type: 'Array', reflect: false }
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Process-of-elimination tool for the item in its enclosing `<pie-item-scope>`: it
adds a toggle to each choice an element supplies for `answer-masking` that
strikes the choice through, crosses it out, masks it or hatches it, per `strategy`;
with `interaction="masking"` the tool is a masking mode instead, in which the whole
choice is the toggle and no choice can be selected while the tool is on. The
toggle renders as the NDS icon button when the runtime context sets `ndsIcons`. It renders nothing of
its own and is active while `visible` or `always-on` is set; `elementIds` limits
the toggles to those elements' choices. Eliminations
persist in the runtime context's element tool state store, under the key
`elementStateKeys` gives each PIE element, and show with the tool off as well.
`data-available` on the element is `false` while the item offers no choice to
eliminate, as outside gather mode, where the masking mode is withheld.

@fires {CustomEvent<{ available: boolean }>} pie-answer-eliminator-availability-change - Each time `data-available` changes.
-->

<!-- Answer Eliminator Tool - Process-of-Elimination Support (Inline Toggle Mode)

  Allows students to mark answer choices as "eliminated" during test-taking,
  supporting the process-of-elimination strategy.

  **Interaction Pattern (Industry Standard):**
  - Student toggles tool ON via toolbar button
  - A small toggle (×) appears in each answer choice
  - Student clicks X buttons to eliminate/restore choices
  - Tool can be toggled OFF to hide all elimination buttons
  - OR can be "always-on" via student profile (alwaysOn prop)

  **Features:**
  - CSS Custom Highlight API, so struck text keeps its DOM nodes
  - Elements supply their choices through `pieSupportTargets('answer-masking')`
  - Strikethrough visual (WCAG 2.2 AA compliant, best for accessibility)
  - Eliminations persist across question navigation through the toolkit's element tool state store
  - Keyboard accessible with proper ARIA attributes

  **WCAG 2.2 Level AA Compliant:**
  - 1.3.1 Info and Relationships (maintains structure)
  - 2.4.3 Focus Order (no layout shift)
  - 3.3.1 Error Identification (easy to identify/correct)
  - 4.1.2 Name, Role, Value (proper ARIA)
-->

<script lang="ts">
	import type {
		AnswerEliminatorProps,
		ElementStateKeys,
	} from "./element-props.js";
	import { coerceBooleanAttributes } from '@pie-players/pie-players-shared/ui/attribute-coercion';
	import { resolveInterfaceI18n } from '@pie-players/pie-players-shared/i18n/provider';
	import {
		ensureFontAwesome,
		isNdsIconButtonDefined,
		loadNdsIconButton
	} from '@pie-players/pie-players-shared/ui/fontawesome';

	import {
		connectToolRuntimeContext,
		connectToolShellContext,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import type {
		AssessmentToolkitShellContext,
		AssessmentToolkitRuntimeContext,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import { untrack } from 'svelte';
	import {
		AnswerEliminatorCore,
	} from './answer-eliminator-core.js';
	import {
		AVAILABILITY_CHANGE_EVENT,
		AVAILABLE_ATTR,
	} from './element-props.js';

	let {
		visible = false,
		strategy = 'strikethrough' as 'strikethrough' | 'cross' | 'mask' | 'hatch',
		interaction = 'toggle' as 'toggle' | 'masking',
		alwaysOn = false, // Set true for profile-based accommodation
		elementStateKeys = {} as ElementStateKeys, // Store key per PIE element, by model id
		elementIds = undefined as readonly string[] | undefined // Elements whose choices take a toggle; unset for all
	}: AnswerEliminatorProps = $props();

	let contextHostElement = $state<HTMLElement | null>(null);
	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	let shellContext = $state<AssessmentToolkitShellContext | null>(null);
	// Where eliminations persist across question navigation.
	const elementToolStateStore = $derived(runtimeContext?.elementToolStateStore ?? null);
	let core = $state<AnswerEliminatorCore | null>(null);
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));
	let lastShellContextVersion = $state<number | null>(null);
	// The toggles render as <pie-nds-icon-button> only when the host opts in
	// (`ndsIcons === true`), and only once the tag is registered: created
	// before, the element would take its attributes literally. The bundle loads
	// the first time it is wanted, so a page that never sets `ndsIcons` neither
	// loads it nor takes its tag; `loadNdsIconButton` (players-shared
	// `ui/fontawesome`) reports a failed load, and the toggles stay plain.
	const useNdsIcons = $derived(runtimeContext?.ndsIcons === true);
	let ndsIconButtonReady = $state(isNdsIconButtonDefined());
	$effect(() => {
		if (!useNdsIcons || ndsIconButtonReady) return;
		void loadNdsIconButton().then((ready) => {
			ndsIconButtonReady = ready;
		});
	});
	// Every NDS glyph is FA Solid, which FA Free carries.
	$effect(() => {
		if (useNdsIcons) ensureFontAwesome(runtimeContext?.itemPlayer?.loaderOptions);
	});

	// Determine if tool should be active (either toggled on OR always-on mode)
	let isActive = $derived(alwaysOn || visible);
	// A masking mode that is never turned off would leave no choice selectable.
	const effectiveInteraction = $derived(alwaysOn ? 'toggle' : interaction);

	$effect(() => {
		if (!contextHostElement) return;
		return connectToolRuntimeContext(contextHostElement, (value: AssessmentToolkitRuntimeContext) => {
			runtimeContext = value;
		});
	});

	$effect(() => {
		if (!contextHostElement) return;
		return connectToolShellContext(contextHostElement, (value: AssessmentToolkitShellContext) => {
			shellContext = value;
		});
	});

	function resolveQuestionRoot(): HTMLElement | null {
		return shellContext?.scopeElement || null;
	}

	// Tracked on or off: an eliminated choice shows and stays blocked with the
	// tool off, and a tool mounting off, as on the learner's return to an item,
	// restores what the store holds.
	function initializeForCurrentQuestion() {
		if (!core) return;
		const questionRoot = resolveQuestionRoot();

		if (!questionRoot) {
			if (isActive) console.warn('[AnswerEliminator] Missing shell scope context for question root');
			return;
		}

		core.initializeForQuestion(questionRoot, isActive);
	}

	// Deferred, so a toolbar listening for the event never runs inside this
	// component's flush.
	const toolElement = $host();
	function reflectAvailability(available: boolean) {
		queueMicrotask(() => {
			const value = String(available);
			if (toolElement.getAttribute(AVAILABLE_ATTR) === value) return;
			toolElement.setAttribute(AVAILABLE_ATTR, value);
			toolElement.dispatchEvent(
				new CustomEvent(AVAILABILITY_CHANGE_EVENT, { detail: { available } })
			);
		});
	}

	function handleItemChange() {
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				initializeForCurrentQuestion();
			});
		});
	}

	// Relabel in place on a locale change: a rebuild would drop the eliminations
	// of choices whose element has no store key.
	$effect(() => {
		core?.setInterfaceI18n(interfaceI18n);
	});

	$effect(() => {
		core?.setNdsIcons(useNdsIcons && ndsIconButtonReady);
	});

	// Update store integration when the store or the element keys change
	$effect(() => {
		core?.setStoreIntegration(elementToolStateStore, elementStateKeys ?? {});
	});

	// Re-scan the question when the elements whose choices take a toggle change.
	let appliedElementIds: string | null = null;
	$effect(() => {
		const ids = elementIds ? [...elementIds] : null;
		const signature = ids ? JSON.stringify(ids) : null;
		untrack(() => {
			if (!core) return;
			core.setElementIds(ids);
			if (signature === appliedElementIds) return;
			appliedElementIds = signature;
			initializeForCurrentQuestion();
		});
	});

	// One core for the component's life. The toolbar owns this tool's
	// coordinator entry and passes its visibility in `visible`, which the effect
	// below turns into initialization.
	$effect(() => {
		const next = untrack(() => {
			const created = new AnswerEliminatorCore(strategy);
			created.setInteraction(effectiveInteraction);
			created.setStoreIntegration(elementToolStateStore, elementStateKeys ?? {});
			created.setElementIds(elementIds ? [...elementIds] : null);
			created.setInterfaceI18n(interfaceI18n);
			created.setNdsIcons(useNdsIcons && ndsIconButtonReady);
			created.setAvailabilityListener(reflectAvailability);
			return created;
		});
		core = next;
		reflectAvailability(next.isAvailable());
		return () => {
			next.setAvailabilityListener(null);
			next.destroy();
			if (core === next) core = null;
		};
	});

	// Repainted in place, whether or not the tool is on, so every elimination,
	// toggle and focus survives the change.
	$effect(() => {
		core?.setStrategy(strategy);
	});

	$effect(() => {
		core?.setInteraction(effectiveInteraction);
	});

	$effect(() => {
		const shellVersion = shellContext?.contextVersion ?? null;
		if (shellVersion === null) return;
		if (lastShellContextVersion === null) {
			lastShellContextVersion = shellVersion;
			return;
		}
		if (shellVersion === lastShellContextVersion) return;
		lastShellContextVersion = shellVersion;
		handleItemChange();
	});

	// Turning the tool off keeps the eliminated choices eliminated; the other
	// choices' toggles leave the layout.
	$effect(() => {
		if (!core) return;
		if (isActive) core.enableStateRestoration();
		initializeForCurrentQuestion();
	});
</script>

<!-- No visible UI - tool operates entirely through injected buttons next to choices -->
<!-- The toolbar button visibility is managed by tool-toolbar.svelte -->
<div bind:this={contextHostElement} style="display: none;" aria-hidden="true"></div>

<script lang="ts">
	/**
	 * Demo: magnifier.
	 *
	 * `?page=` switches between a profile that grants `magnification` at a starting
	 * zoom of 2.5 and one that prohibits it, which withdraws the placed magnifier
	 * from the toolbar.
	 *
	 * A policy page rather than the demo shell because the profile is host-owned:
	 * policy takes it from a bound `AssessmentEntity`, so the page hands one per
	 * profile to `PolicyProfileDemoPage`, which binds it with
	 * `ToolkitCoordinator.updateAssessment(...)`, as the sign-language demo does.
	 * The magnifier is in the packaged capability set, so the page registers
	 * nothing.
	 */
	import type { ToolkitCoordinatorApi } from '@pie-players/pie-assessment-toolkit';
	import type {
		AssessmentEntity,
		PersonalNeedsProfile
	} from '@pie-players/pie-players-shared/types';
	import { demoMagnifierProfiles } from '#lib/content/demo-magnifier.js';
	import PolicyProfileDemoPage from '#lib/demo-runtime/components/PolicyProfileDemoPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const placement = {
		section: ['theme', 'magnification'],
		item: [],
		passage: []
	};

	const activeSection = $derived(data.section as any);
	const sectionId = $derived(String(activeSection?.identifier || 'magnifier-granted'));
	const attemptId = $derived(`magnifier-attempt-${data.activeDemoPageId || 'default'}`);
	const profile = $derived<PersonalNeedsProfile>(
		demoMagnifierProfiles[sectionId] ?? { supports: [] }
	);
	const assessmentEntity = $derived({
		id: `section-demos.magnifier.${data.activeDemoPageId || 'default'}`,
		name: 'Magnifier demo assessment',
		personalNeedsProfile: profile
	} as AssessmentEntity);

	let decisionText = $state<string>('pending');

	function refreshDecision(coord: ToolkitCoordinatorApi) {
		if (typeof coord.decideFeaturePolicy !== 'function') return;
		const decision = coord.decideFeaturePolicy('magnification');
		const zoom = (decision.parameters as { zoom?: number } | undefined)?.zoom;
		decisionText = `${decision.granted ? 'granted' : 'not granted'}${
			zoom === undefined ? '' : `, zoom ${zoom}`
		} — ${decision.reason}`;
	}
</script>

<PolicyProfileDemoPage
	{data}
	slug="magnifier"
	name="Magnifier"
	{placement}
	{sectionId}
	{attemptId}
	assessment={assessmentEntity}
	onPolicyChange={refreshDecision}
>
	{#snippet readout()}
		<div>
			<code>magnification</code> feature decision:
			<strong data-testid="magnifier-decision">{decisionText}</strong>
		</div>
	{/snippet}
	{#snippet help()}
		Open the magnifier from the section toolbar and move it over the passage. Arrow
		keys move the lens, <kbd>+</kbd> and <kbd>-</kbd> zoom, the corner grip resizes
		it, and <kbd>Esc</kbd> closes it.
	{/snippet}
</PolicyProfileDemoPage>

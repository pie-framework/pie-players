<script lang="ts">
	/**
	 * Demo: PNP default-on (M8 PR 4 smoke fixture).
	 *
	 * The host never sets `tools.pnpEnforcement`. Instead it
	 * binds an `AssessmentEntity` that carries profile policy material via
	 * `ToolkitCoordinator.updateAssessment(...)`, which `PolicyProfileDemoPage`
	 * calls with the assessment below. The coordinator's
	 * narrow auto-on rule (see
	 * `packages/assessment-toolkit/src/policy/core/pnp-policy-inputs.ts`)
	 * flips `pnpEnforcement` to `'on'` without any extra wiring.
	 *
	 * The page reads back `coord.getPolicyInputs().pnpEnforcement` and
	 * the engine decision so the resolved mode is observable from the
	 * DOM, both for humans browsing the demo and for any automated
	 * smoke fixture that wants to assert the auto-default chain.
	 */
	import type { ToolkitCoordinatorApi } from '@pie-players/pie-assessment-toolkit';
	import type { AssessmentEntity } from '@pie-players/pie-players-shared/types';
	import PolicyProfileDemoPage from '#lib/demo-runtime/components/PolicyProfileDemoPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const placement = {
		section: ['theme', 'graph'],
		item: ['textToSpeech'],
		passage: [],
	};

	// Profile policy material: PNP supports + district requirement. Either one
	// alone is enough to flip the auto-on rule; both are present so
	// the demo also exercises `alwaysAvailable` (PNP support) and
	// `required` (district `requiredTools`) in one decision.
	// With no `tools.pnpEnforcement` in the layout CE's runtime, the
	// coordinator's auto-on rule is what resolves `pnpEnforcement` to 'on' here.
	const assessmentEntity: AssessmentEntity = {
		id: 'section-demos.pnp-default-on',
		name: 'PNP default-on assessment',
		personalNeedsProfile: { supports: ['graph'] },
		settings: {
			districtPolicy: { requiredTools: ['graph'] },
		},
	} as AssessmentEntity;

	const sectionId = $derived(
		String((data.section as any)?.identifier || 'pnp-default-on-section'),
	);
	const attemptId = 'pnp-default-on-attempt';

	let resolvedPnpEnforcement = $state<'on' | 'off' | 'pending'>('pending');
	let sectionDecisionVisibleTools = $state<string[]>([]);

	function refreshPolicySnapshot(coord: ToolkitCoordinatorApi) {
		try {
			resolvedPnpEnforcement = coord.getPolicyInputs().pnpEnforcement;
			const decision = coord.decideToolPolicy({
				level: 'section',
				scope: { level: 'section', scopeId: sectionId },
			});
			sectionDecisionVisibleTools = decision.visibleTools.map(
				(entry) => `${entry.toolId}${entry.alwaysAvailable ? ' (alwaysAvailable)' : ''}${entry.required ? ' (required)' : ''}`,
			);
		} catch (error) {
			console.warn('[pnp-default-on demo] policy snapshot failed:', error);
		}
	}
</script>

<PolicyProfileDemoPage
	{data}
	slug="pnp-default-on"
	name="PNP Default On (Auto-detect)"
	{placement}
	{sectionId}
	{attemptId}
	assessment={assessmentEntity}
	onPolicyChange={refreshPolicySnapshot}
>
	{#snippet readout()}
		<div>
			resolved <code>pnpEnforcement</code>:
			<strong data-testid="pnp-default-on-resolved-mode">{resolvedPnpEnforcement}</strong>
		</div>
		<div>
			section visible tools:
			<code data-testid="pnp-default-on-section-visible-tools"
				>{sectionDecisionVisibleTools.join(', ') || 'pending'}</code
			>
		</div>
	{/snippet}
	{#snippet help()}
		Expected: <code>pnpEnforcement = "on"</code> as soon as the
		toolkit binds the assessment, even though the player's runtime
		sets no <code>tools.pnpEnforcement</code>.
	{/snippet}
</PolicyProfileDemoPage>

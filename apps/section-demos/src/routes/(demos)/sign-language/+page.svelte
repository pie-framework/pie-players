<script lang="ts">
	/**
	 * Demo: sign language (ASL) region.
	 *
	 * Signed alternates render in the item card's `data-region="media"` slot when
	 * BOTH halves of availability hold: the item carries a matching
	 * `sign-language` catalog card, and policy grants the `signLanguage` PNP
	 * support. `?page=` switches between a profile that grants it and one that
	 * does not.
	 *
	 * This is a policy page rather than the demo shell because eligibility is
	 * host-owned: policy takes the learner's profile from a bound
	 * `AssessmentEntity`, so the page hands `PolicyProfileDemoPage` one per
	 * profile — the same `ToolkitCoordinator.updateAssessment(...)` wiring the
	 * pnp-default-on demo uses.
	 *
	 * It is also where signing is *contributed*: `@pie-players/pie-tool-sign-language`
	 * is not in the packaged capability set, because an accommodation with an
	 * authored-content dependency is a deployment's decision. So this page adds
	 * the capability to the packaged registry the player is handed. Nothing in
	 * section-player or the toolkit names signing — this import and the
	 * `registrations` prop below are the whole opt-in.
	 */
	import type { ToolkitCoordinatorApi } from '@pie-players/pie-assessment-toolkit';
	import { signLanguageRegistration } from '@pie-players/pie-tool-sign-language';
	import type {
		AssessmentEntity,
		PersonalNeedsProfile
	} from '@pie-players/pie-players-shared/types';
	import { demoSignLanguageProfiles } from '#lib/content/demo-sign-language.js';
	import PolicyProfileDemoPage from '#lib/demo-runtime/components/PolicyProfileDemoPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const placement = {
		section: ['theme'],
		item: ['textToSpeech'],
		passage: []
	};

	const activeSection = $derived(data.section as any);
	const sectionId = $derived(
		String(activeSection?.identifier || 'sign-language-section')
	);
	const attemptId = $derived(`sign-language-attempt-${data.activeDemoPageId || 'default'}`);
	const profile = $derived<PersonalNeedsProfile>(
		demoSignLanguageProfiles[sectionId] ?? { supports: [] }
	);
	const assessmentEntity = $derived({
		id: `section-demos.sign-language.${data.activeDemoPageId || 'default'}`,
		name: 'Sign language demo assessment',
		personalNeedsProfile: profile
	} as AssessmentEntity);

	let signingDecision = $state<string>('pending');

	function refreshDecision(coord: ToolkitCoordinatorApi) {
		if (typeof coord.decideFeaturePolicy !== 'function') return;
		const decision = coord.decideFeaturePolicy('signLanguage');
		signingDecision = `${decision.granted ? 'granted' : 'not granted'} — ${decision.reason}`;
	}
</script>

<PolicyProfileDemoPage
	{data}
	slug="sign-language"
	name="Sign Language (ASL) Region"
	{placement}
	registrations={[signLanguageRegistration]}
	{sectionId}
	{attemptId}
	assessment={assessmentEntity}
	onPolicyChange={refreshDecision}
>
	{#snippet readout()}
		<div>
			<code>signLanguage</code> feature decision:
			<strong data-testid="sign-language-decision">{signingDecision}</strong>
		</div>
	{/snippet}
	{#snippet help()}
		Question 1 authors its signing video inline; question 3 carries an authored
		catalog card; question 4 is verbatim importer output; question 2 has no signing
		content and must show no region even when signing is granted. The bundled clip
		is a real public-domain ASL recording, but it does not sign these prompts — see
		<code>static/demo-assets/sign-language/README.md</code>.
	{/snippet}
</PolicyProfileDemoPage>

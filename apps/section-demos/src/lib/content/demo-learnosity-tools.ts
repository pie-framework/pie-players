import type { AssessmentSection } from "@pie-players/pie-players-shared/types";

/*
 * Two items for the Learnosity-style tools: a reading question with lines long
 * enough to track with the line reader, and a second question to mask answers
 * on. Both are the current multiple choice, which declares `answer-masking`. The
 * section is only how the demo registry carries the items: the page renders
 * each in its own item scope.
 */

const PASSAGE = [
	"Every spring the river below the old mill rises with snowmelt from the hills.",
	"For a few weeks the water runs fast and brown, carrying branches, silt and the",
	"odd fence post down to the lake. Then the flow slows, the water clears, and the",
	"herons return to stand in the shallows, waiting for the fish that follow the",
	"warmer water upstream.",
].join(" ");

export const demoLearnosityToolsSection: AssessmentSection = {
	identifier: "demo-learnosity-tools",
	title: "Learnosity-style tools",
	assessmentItemRefs: [
		{
			identifier: "lt-reading",
			required: true,
			item: {
				id: "lt-reading",
				name: "Item 1",
				baseId: "lt-reading",
				version: { major: 1, minor: 0, patch: 0 },
				config: {
					markup: '<multiple-choice id="lt-reading"></multiple-choice>',
					elements: {
						"multiple-choice": "@pie-element/multiple-choice@latest",
					},
					models: [
						{
							id: "lt-reading",
							element: "multiple-choice",
							prompt: `<p>${PASSAGE}</p><p>Why do the herons return once the water clears?</p>`,
							choiceMode: "radio",
							keyMode: "letters",
							lockChoiceOrder: true,
							choices: [
								{ value: "a", label: "The river stops rising", correct: false },
								{
									value: "b",
									label: "Fish follow the warmer water upstream",
									correct: true,
								},
								{ value: "c", label: "The mill stops working", correct: false },
								{ value: "d", label: "The snow has melted", correct: false },
							],
						},
					],
				},
			},
		},
		{
			identifier: "lt-sizes",
			required: true,
			item: {
				id: "lt-sizes",
				name: "Item 2",
				baseId: "lt-sizes",
				version: { major: 1, minor: 0, patch: 0 },
				config: {
					markup: '<multiple-choice id="lt-sizes"></multiple-choice>',
					elements: {
						"multiple-choice": "@pie-element/multiple-choice@latest",
					},
					models: [
						{
							id: "lt-sizes",
							element: "multiple-choice",
							prompt: "Which of these animals is the largest?",
							choiceMode: "radio",
							keyMode: "letters",
							lockChoiceOrder: true,
							choices: [
								{ value: "a", label: "Cat", correct: false },
								{ value: "b", label: "Horse", correct: false },
								{ value: "c", label: "Elephant", correct: true },
								{ value: "d", label: "Mouse", correct: false },
							],
						},
					],
				},
			},
		},
	],
};

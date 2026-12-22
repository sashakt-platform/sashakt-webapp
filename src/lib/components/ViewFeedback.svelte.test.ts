import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import ViewFeedback from './ViewFeedback.svelte';
import {
	mockCandidate,
	mockSingleChoiceQuestion,
	mockMultipleChoiceQuestion,
	mockSubjectiveQuestion,
	mockSubjectiveQuestionNoLimit,
	mockNumericalIntegerQuestion,
	mockNumericalDecimalQuestion,
	mockSectionedTestQuestionsResponse,
	mockTestQuestionsResponse,
	mockQuestionWithMedia,
	mockImageMedia,
	mockYoutubeMedia,
	mockMatrixInputTextQuestion,
	mockMatrixInputNumberQuestion,
	mockMatrixMatchQuestion,
	mockMatrixRatingQuestion,
	mockQuestionSets
} from '$lib/test-utils';

const createFeedback = (
	questionRevisionId: number,
	submittedAnswer: number[],
	correctAnswer: number[]
) => ({
	question_revision_id: questionRevisionId,
	submitted_answer: submittedAnswer,
	correct_answer: correctAnswer
});

/**
 * Render with feedback given as a list, as the first-open payload returns it.
 * ViewFeedback takes it keyed by question revision id.
 */
const renderView = ({
	props: { feedback = [], ...props }
}: {
	props: Record<string, any> & { feedback?: Array<{ question_revision_id: number }> };
}) =>
	render(ViewFeedback, {
		props: {
			...props,
			feedbackById: Object.fromEntries(feedback.map((fb) => [fb.question_revision_id, fb]))
		} as any
	});

/** Let the mount-time fetch of a page's missing feedback settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ViewFeedback', () => {
	describe('Answer Review heading', () => {
		it('should display the Answer Review heading', () => {
			renderView({
				props: { candidate: mockCandidate, feedback: [], testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByRole('heading', { name: 'Answer Review' })).toBeInTheDocument();
		});

		it('should display the Answer Review heading even when there are questions', () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByRole('heading', { name: 'Answer Review' })).toBeInTheDocument();
		});
	});

	describe('rendering feedback cards', () => {
		it('should render a card for each feedback entry', () => {
			const feedback = [createFeedback(1, [102], [102]), createFeedback(2, [201, 203], [201, 202])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText(mockSingleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockMultipleChoiceQuestion.question_text)).toBeInTheDocument();
		});

		it('should display question badges', async () => {
			const feedback = [createFeedback(1, [102], [102]), createFeedback(2, [201], [201, 202])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(screen.getByText('Q1')).toBeInTheDocument();
			expect(screen.getByText('Q2')).toBeInTheDocument();
			expect(screen.getByText('Q3')).toBeInTheDocument();
		});

		it('should display marks when marking_scheme is present', async () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(screen.getAllByText(/\d+ marks?/i)).toHaveLength(3);
		});

		it('should display question instructions when present', () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText(mockSingleChoiceQuestion.instructions)).toBeInTheDocument();
		});

		it('should render sectioned payloads in the existing flat feedback flow', () => {
			const feedback = [createFeedback(1, [102], [102]), createFeedback(2, [201], [201, 202])];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: mockSectionedTestQuestionsResponse
				}
			});

			expect(screen.getByText(mockSingleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockMultipleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(container.querySelector('label[for="1-A"]')).toBeInTheDocument();
		});

		it('should render question html and option html content', () => {
			const feedback = [createFeedback(1, [102], [102])];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: {
						...mockTestQuestionsResponse,
						question_revisions: [
							{
								...mockSingleChoiceQuestion,
								question_text: '<p>What is <strong>2 + 2</strong>?</p>',
								instructions: '<p>Pick the <em>best</em> answer.</p>',
								options: [
									{ ...mockSingleChoiceQuestion.options[0], value: '<p>3</p>' },
									{ ...mockSingleChoiceQuestion.options[1], value: '<p><strong>4</strong></p>' },
									{ ...mockSingleChoiceQuestion.options[2], value: '<p>5</p>' },
									{ ...mockSingleChoiceQuestion.options[3], value: '<p>6</p>' }
								]
							},
							...mockTestQuestionsResponse.question_revisions.slice(1)
						]
					}
				}
			});

			expect(container.textContent).toContain('What is 2 + 2?');
			expect(container.textContent).toContain('Pick the best answer.');
			const optionBLabel = container.querySelector('label[for="1-B"]');
			expect(optionBLabel).toBeTruthy();
			expect(optionBLabel?.textContent).toContain('4');
			expect(screen.queryByText(/<p>What is/)).not.toBeInTheDocument();
		});

		it('should render section summaries when question sets are present', () => {
			const feedback = [createFeedback(1, [102], [102]), createFeedback(2, [201], [201, 202])];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: mockSectionedTestQuestionsResponse
				}
			});

			expect(screen.getByText('Physics')).toBeInTheDocument();
			expect(screen.getByText('Section A')).toBeInTheDocument();
		});
	});

	describe('solution panel', () => {
		it('should display the solution when the feedback entry has one', () => {
			const feedback = [
				{ ...createFeedback(1, [102], [102]), solution: 'Option B is correct because 2 + 2 = 4.' }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText('Solution')).toBeInTheDocument();
			expect(screen.getByText('Option B is correct because 2 + 2 = 4.')).toBeInTheDocument();
		});

		it('should not display a solution panel when the feedback entry has no solution', () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.queryByText('Solution')).not.toBeInTheDocument();
		});

		it('should not display a solution panel when solution is explicitly null', () => {
			const feedback = [{ ...createFeedback(1, [102], [102]), solution: null }];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.queryByText('Solution')).not.toBeInTheDocument();
		});

		it('should only display a solution panel for the question that has one', () => {
			const feedback = [
				{ ...createFeedback(1, [102], [102]), solution: 'Solution for question 1 only.' },
				createFeedback(2, [201], [201, 202])
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getAllByText('Solution')).toHaveLength(1);
			expect(screen.getByText('Solution for question 1 only.')).toBeInTheDocument();
		});
	});

	describe('tags panel', () => {
		it('should display a tag_type label and its value', () => {
			const feedback = [
				{ ...createFeedback(1, [102], [102]), tags: [{ tag_type: 'Difficulty', tag: ['Easy'] }] }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText('Difficulty:')).toBeInTheDocument();
			expect(screen.getByText('Easy')).toBeInTheDocument();
		});

		it('should display multiple values for a single tag_type', () => {
			const feedback = [
				{
					...createFeedback(1, [102], [102]),
					tags: [{ tag_type: 'Subject', tag: ['Math', 'Algebra'] }]
				}
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText('Subject:')).toBeInTheDocument();
			expect(screen.getByText('Math')).toBeInTheDocument();
			expect(screen.getByText('Algebra')).toBeInTheDocument();
		});

		it('should display multiple tag_type groups', () => {
			const feedback = [
				{
					...createFeedback(1, [102], [102]),
					tags: [
						{ tag_type: 'Difficulty', tag: ['Easy'] },
						{ tag_type: 'Subject', tag: ['Math'] }
					]
				}
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText('Difficulty:')).toBeInTheDocument();
			expect(screen.getByText('Subject:')).toBeInTheDocument();
		});

		it('should not display a tags panel when the feedback entry has no tags', () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.queryByText('Difficulty:')).not.toBeInTheDocument();
		});

		it('should not display a tags panel when tags is an empty array', () => {
			const feedback = [{ ...createFeedback(1, [102], [102]), tags: [] }];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.queryByText(/:$/)).not.toBeInTheDocument();
		});

		it('should only display a tags panel for the question that has tags', () => {
			const feedback = [
				{ ...createFeedback(1, [102], [102]), tags: [{ tag_type: 'Difficulty', tag: ['Easy'] }] },
				createFeedback(2, [201], [201, 202])
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getAllByText('Difficulty:')).toHaveLength(1);
		});
	});

	describe('single-choice questions', () => {
		it('should render all options for a single-choice question', () => {
			const feedback = [createFeedback(1, [102], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(container.querySelector('label[for="1-A"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="1-B"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="1-C"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="1-D"]')).toBeInTheDocument();
		});

		it('should highlight correct answer with green class', () => {
			const feedback = [createFeedback(1, [101], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionBLabel = container.querySelector('label[for="1-B"]');
			expect(optionBLabel?.className).toContain('bg-success-subtle');
			expect(optionBLabel?.className).toContain('border-success');
		});

		it('should highlight wrong submitted answer with red class', () => {
			const feedback = [createFeedback(1, [101], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionALabel = container.querySelector('label[for="1-A"]');
			expect(optionALabel?.className).toContain('bg-error-subtle');
			expect(optionALabel?.className).toContain('border-error');
		});

		it('should not highlight options that are neither correct nor submitted', () => {
			const feedback = [createFeedback(1, [101], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionCLabel = container.querySelector('label[for="1-C"]');
			expect(optionCLabel?.className).not.toContain('bg-success-subtle');
			expect(optionCLabel?.className).not.toContain('bg-error-subtle');
		});

		it('should show green when candidate picked the correct answer', () => {
			const feedback = [createFeedback(1, [102], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionBLabel = container.querySelector('label[for="1-B"]');
			expect(optionBLabel?.className).toContain('bg-success-subtle');
			expect(optionBLabel?.className).not.toContain('bg-error-subtle');
		});
	});

	describe('multiple-choice questions', () => {
		it('should render all options for a multiple-choice question', () => {
			const feedback = [createFeedback(2, [201, 202], [201, 202])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(container.querySelector('label[for="2-A"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="2-B"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="2-C"]')).toBeInTheDocument();
			expect(container.querySelector('label[for="2-D"]')).toBeInTheDocument();
		});

		it('should highlight correct options green and wrong submitted options red', () => {
			const feedback = [createFeedback(2, [201, 203], [201, 202])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionA = container.querySelector('label[for="2-A"]');
			expect(optionA?.className).toContain('bg-success-subtle');

			const optionB = container.querySelector('label[for="2-B"]');
			expect(optionB?.className).toContain('bg-success-subtle');

			const optionC = container.querySelector('label[for="2-C"]');
			expect(optionC?.className).toContain('bg-error-subtle');

			const optionD = container.querySelector('label[for="2-D"]');
			expect(optionD?.className).not.toContain('bg-success-subtle');
			expect(optionD?.className).not.toContain('bg-error-subtle');
		});

		it('should display marks for multiple-choice question', () => {
			const feedback = [createFeedback(2, [201], [201, 202])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
		});
	});

	describe('edge cases', () => {
		it('should show all questions even when feedback has extra entries', async () => {
			const feedback = [createFeedback(999, [1], [2])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(screen.getByText(mockSingleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockMultipleChoiceQuestion.question_text)).toBeInTheDocument();
		});

		it('should show all questions with empty feedback (unattempted)', async () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback: [], testQuestions: mockTestQuestionsResponse }
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(container.querySelectorAll('[class*="shadow-none"]')).toHaveLength(3);
		});

		it('should handle empty submitted_answer (unanswered question)', () => {
			const feedback = [createFeedback(1, [], [102])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			const optionB = container.querySelector('label[for="1-B"]');
			expect(optionB?.className).toContain('bg-success-subtle');

			const redLabels = container.querySelectorAll('[class*="bg-error-subtle"]');
			expect(redLabels).toHaveLength(0);
		});

		it('should handle multiple feedback entries with mixed question types', () => {
			const feedback = [createFeedback(1, [101], [102]), createFeedback(2, [201, 202], [201, 202])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: mockTestQuestionsResponse }
			});

			expect(screen.getByText(mockSingleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockMultipleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText('Q1')).toBeInTheDocument();
			expect(screen.getByText('Q2')).toBeInTheDocument();
		});

		it('should handle testQuestions being null', () => {
			const feedback = [createFeedback(1, [102], [102])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: null }
			});

			expect(
				screen.getByText('No feedback available. You did not attempt any questions.')
			).toBeInTheDocument();
		});
	});

	describe('numerical integer question feedback', () => {
		const testQuestionsWithNumericalInteger = {
			question_revisions: [mockNumericalIntegerQuestion],
			question_pagination: 5
		};

		it('should render numerical-integer question text', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '8', correct_answer: 8 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(screen.getByText(mockNumericalIntegerQuestion.question_text)).toBeInTheDocument();
		});

		it('should display the submitted integer answer', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '8', correct_answer: 8 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(screen.getByText('8')).toBeInTheDocument();
		});

		it('should show Correct and apply green styling when integer answer exactly matches', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '8', correct_answer: 8 }];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
			expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
			expect(container.querySelector('.bg-success-subtle.border-success')).toBeInTheDocument();
		});

		it('should show Incorrect and apply red styling when integer answer does not match', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '5', correct_answer: 8 }];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
			expect(container.querySelector('.bg-error-subtle.border-error')).toBeInTheDocument();
		});

		it('should display the correct answer panel when integer answer is wrong', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '5', correct_answer: 8 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			// '5' (submitted) and '8' (correct answer in the panel) should both appear
			expect(screen.getByText('5')).toBeInTheDocument();
			expect(screen.getByText('8')).toBeInTheDocument();
		});

		it('should show Not Attempted when submitted_answer is empty', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '', correct_answer: 8 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(screen.getByText('Not Attempted')).toBeInTheDocument();
		});

		it('should show Not Attempted when numerical-integer question has no feedback entry', async () => {
			renderView({
				props: {
					candidate: mockCandidate,
					feedback: [],
					testQuestions: testQuestionsWithNumericalInteger
				}
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(screen.getByText('Not Attempted')).toBeInTheDocument();
		});

		it('should apply gray styling when no correct_answer is provided', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '8', correct_answer: null }];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			expect(container.querySelector('.border-border.bg-card')).toBeInTheDocument();
		});

		it('should not show Wrong mark in the response area when correct_answer is not provided', () => {
			const feedback = [{ question_revision_id: 6, submitted_answer: '8', correct_answer: null }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalInteger
				}
			});

			// isNumericalAnswerCorrect returns null → no Wrong indicator on the response.
			// The correct-answer panel below still shows its own "Correct" label, so we
			// only assert that Wrong is absent.
			expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
		});

		describe('correct answer is zero (integer)', () => {
			it('should show Correct when submitted answer is "0" and correct_answer is 0', () => {
				const feedback = [{ question_revision_id: 6, submitted_answer: '0', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalInteger
					}
				});

				expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
				expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
			});

			it('should show green styling when integer answer is 0 and correct answer is 0', () => {
				const feedback = [{ question_revision_id: 6, submitted_answer: '0', correct_answer: 0 }];

				const { container } = renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalInteger
					}
				});

				expect(container.querySelector('.bg-success-subtle.border-success')).toBeInTheDocument();
			});

			it('should show Incorrect when submitted answer is non-zero and correct_answer is 0', () => {
				const feedback = [{ question_revision_id: 6, submitted_answer: '5', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalInteger
					}
				});

				expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
			});

			it('should display "0" as the correct answer when integer response is wrong and correct_answer is 0', () => {
				const feedback = [{ question_revision_id: 6, submitted_answer: '5', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalInteger
					}
				});

				// '5' is the submitted wrong answer, '0' is the correct answer in the panel
				expect(screen.getByText('5')).toBeInTheDocument();
				expect(screen.getByText('0')).toBeInTheDocument();
			});
		});
	});

	describe('numerical decimal question feedback', () => {
		const testQuestionsWithNumericalDecimal = {
			question_revisions: [mockNumericalDecimalQuestion],
			question_pagination: 5
		};

		it('should render numerical-decimal question text', () => {
			const feedback = [
				{ question_revision_id: 7, submitted_answer: '3.14', correct_answer: 3.14 }
			];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText(mockNumericalDecimalQuestion.question_text)).toBeInTheDocument();
		});

		it('should show Correct when decimal answer exactly matches', () => {
			const feedback = [
				{ question_revision_id: 7, submitted_answer: '3.14', correct_answer: 3.14 }
			];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
			expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
		});

		it('should show Correct when decimal answer is within 0.05 tolerance', () => {
			// |3.16 - 3.14| = 0.02 <= 0.05
			const feedback = [
				{ question_revision_id: 7, submitted_answer: '3.16', correct_answer: 3.14 }
			];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
		});

		it('should show Incorrect when decimal answer is outside 0.05 tolerance', () => {
			// |2.5 - 3.14| = 0.64 > 0.05
			const feedback = [{ question_revision_id: 7, submitted_answer: '2.5', correct_answer: 3.14 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
		});

		it('should apply green styling when decimal answer is correct', () => {
			const feedback = [
				{ question_revision_id: 7, submitted_answer: '3.14', correct_answer: 3.14 }
			];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(container.querySelector('.bg-success-subtle.border-success')).toBeInTheDocument();
		});

		it('should apply red styling when decimal answer is wrong', () => {
			const feedback = [{ question_revision_id: 7, submitted_answer: '2.5', correct_answer: 3.14 }];

			const { container } = renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(container.querySelector('.bg-error-subtle.border-error')).toBeInTheDocument();
		});

		it('should display the correct answer panel when decimal answer is wrong', () => {
			const feedback = [{ question_revision_id: 7, submitted_answer: '2.5', correct_answer: 3.14 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText('2.5')).toBeInTheDocument();
			expect(screen.getByText('3.14')).toBeInTheDocument();
		});

		it('should show Not Attempted when submitted_answer is empty', () => {
			const feedback = [{ question_revision_id: 7, submitted_answer: '', correct_answer: 3.14 }];

			renderView({
				props: {
					candidate: mockCandidate,
					feedback,
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});

			expect(screen.getByText('Not Attempted')).toBeInTheDocument();
		});

		it('should show Not Attempted when numerical-decimal question has no feedback entry', async () => {
			renderView({
				props: {
					candidate: mockCandidate,
					feedback: [],
					testQuestions: testQuestionsWithNumericalDecimal
				}
			});
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			expect(screen.getByText('Not Attempted')).toBeInTheDocument();
		});

		describe('correct answer is zero (decimal)', () => {
			it('should show Correct when submitted answer is "0" and correct_answer is 0', () => {
				const feedback = [{ question_revision_id: 7, submitted_answer: '0', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalDecimal
					}
				});

				// |0 - 0| = 0 <= 0.5
				expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
				expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
			});

			it('should show Correct when decimal answer is within 0.05 tolerance of 0', () => {
				const feedback = [{ question_revision_id: 7, submitted_answer: '0.03', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalDecimal
					}
				});

				// |0.03 - 0| = 0.03 <= 0.05
				expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
			});

			it('should show Incorrect when decimal answer is outside 0.05 tolerance of 0', () => {
				const feedback = [{ question_revision_id: 7, submitted_answer: '0.6', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalDecimal
					}
				});

				// |0.6 - 0| = 0.6 > 0.05
				expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
			});

			it('should apply green styling when decimal answer is 0 and correct answer is 0', () => {
				const feedback = [{ question_revision_id: 7, submitted_answer: '0', correct_answer: 0 }];

				const { container } = renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalDecimal
					}
				});

				expect(container.querySelector('.bg-success-subtle.border-success')).toBeInTheDocument();
			});

			it('should display "0" as the correct answer when decimal response is wrong and correct_answer is 0', () => {
				const feedback = [{ question_revision_id: 7, submitted_answer: '0.6', correct_answer: 0 }];

				renderView({
					props: {
						candidate: mockCandidate,
						feedback,
						testQuestions: testQuestionsWithNumericalDecimal
					}
				});

				expect(screen.getByText('0.6')).toBeInTheDocument();
				expect(screen.getByText('0')).toBeInTheDocument();
			});
		});
	});

	describe('mixed numerical question types in feedback', () => {
		it('should render both integer and decimal numerical questions together', () => {
			const testQuestionsWithBoth = {
				question_revisions: [mockNumericalIntegerQuestion, mockNumericalDecimalQuestion],
				question_pagination: 5
			};
			const feedback = [
				{ question_revision_id: 6, submitted_answer: '8', correct_answer: 8 },
				{ question_revision_id: 7, submitted_answer: '3.14', correct_answer: 3.14 }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: testQuestionsWithBoth }
			});

			expect(screen.getByText(mockNumericalIntegerQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockNumericalDecimalQuestion.question_text)).toBeInTheDocument();
		});

		it('should independently show Correct for integer and Wrong for decimal', () => {
			const testQuestionsWithBoth = {
				question_revisions: [mockNumericalIntegerQuestion, mockNumericalDecimalQuestion],
				question_pagination: 5
			};
			const feedback = [
				{ question_revision_id: 6, submitted_answer: '8', correct_answer: 8 },
				// |2.5 - 3.14| = 0.64 > 0.5 → wrong
				{ question_revision_id: 7, submitted_answer: '2.5', correct_answer: 3.14 }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: testQuestionsWithBoth }
			});

			// Integer correct: header badge shows "Correct: ..."
			// Decimal wrong: header badge shows "Incorrect: ..."
			expect(screen.getAllByText(/^Correct:/)).toHaveLength(1);
			expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
		});
	});

	describe('media support in feedback', () => {
		const testQuestionsWithMedia = {
			question_revisions: [mockQuestionWithMedia],
			question_pagination: 5
		};

		it('should render question-level media image in feedback', () => {
			const feedback = [createFeedback(10, [1001], [1002])];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: testQuestionsWithMedia }
			});

			const images = screen.getAllByRole('img');
			const questionImage = images.find(
				(img) => img.getAttribute('src') === mockImageMedia.image!.url
			);
			expect(questionImage).toBeInTheDocument();
			expect(questionImage).toHaveAttribute('alt', mockImageMedia.image!.alt_text);
		});

		it('should render option-level media in feedback for single-choice', () => {
			const feedback = [createFeedback(10, [1001], [1002])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: testQuestionsWithMedia }
			});

			// Option B has YouTube embed media
			const iframes = container.querySelectorAll('iframe');
			const youtubeIframe = Array.from(iframes).find(
				(iframe) => iframe.getAttribute('src') === mockYoutubeMedia.external_media!.embed_url
			);
			expect(youtubeIframe).toBeInTheDocument();
		});

		it('should render option-level media in feedback for multi-choice', () => {
			const multiChoiceWithMedia = {
				...mockQuestionWithMedia,
				id: 11,
				question_type: 'multi-choice' as any
			};
			const testQuestions = {
				question_revisions: [multiChoiceWithMedia],
				question_pagination: 5
			};
			const feedback = [createFeedback(11, [1001], [1002])];

			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			// Option B has YouTube embed media
			const iframes = container.querySelectorAll('iframe');
			const youtubeIframe = Array.from(iframes).find(
				(iframe) => iframe.getAttribute('src') === mockYoutubeMedia.external_media!.embed_url
			);
			expect(youtubeIframe).toBeInTheDocument();
		});
	});

	describe('subjective question display', () => {
		it('should include subjective questions in feedback list', () => {
			const testQuestionsWithSubjective = {
				question_revisions: [
					mockSingleChoiceQuestion,
					mockMultipleChoiceQuestion,
					mockSubjectiveQuestion
				],
				question_pagination: 5
			};
			const feedback = [
				createFeedback(1, [102], [102]),
				createFeedback(2, [201], [201, 202]),
				{ question_revision_id: 4, submitted_answer: 'My subjective answer', correct_answer: [] }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: testQuestionsWithSubjective }
			});

			expect(screen.getByText(mockSingleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockMultipleChoiceQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText(mockSubjectiveQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText('My subjective answer')).toBeInTheDocument();
		});

		it('should show not attempted for subjective question with no answer', () => {
			const subjectiveOnlyQuestions = {
				question_revisions: [mockSubjectiveQuestion],
				question_pagination: 5
			};
			const feedback = [{ question_revision_id: 4, submitted_answer: '', correct_answer: [] }];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: subjectiveOnlyQuestions }
			});

			expect(screen.getByText(mockSubjectiveQuestion.question_text)).toBeInTheDocument();
			expect(screen.getByText('Not Attempted')).toBeInTheDocument();
		});

		it('should not show Correct/Incorrect badge for subjective question', () => {
			const subjectiveOnlyQuestions = {
				question_revisions: [mockSubjectiveQuestion],
				question_pagination: 5
			};
			const feedback = [
				{ question_revision_id: 4, submitted_answer: 'My answer', correct_answer: [] }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: subjectiveOnlyQuestions }
			});

			expect(screen.queryByText(/^Correct:/)).not.toBeInTheDocument();
			expect(screen.queryByText(/^Incorrect:/)).not.toBeInTheDocument();
		});

		it('should show character limit note when subjective_answer_limit is set', () => {
			// mockSubjectiveQuestion has subjective_answer_limit: 500
			const subjectiveOnlyQuestions = {
				question_revisions: [mockSubjectiveQuestion],
				question_pagination: 5
			};
			const feedback = [
				{ question_revision_id: 4, submitted_answer: 'My answer', correct_answer: [] }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: subjectiveOnlyQuestions }
			});

			expect(screen.getByText(/500/)).toBeInTheDocument();
		});

		it('should not show character limit note when subjective_answer_limit is 0', () => {
			// mockSubjectiveQuestionNoLimit has subjective_answer_limit: 0
			const subjectiveNoLimitQuestions = {
				question_revisions: [mockSubjectiveQuestionNoLimit],
				question_pagination: 5
			};
			const feedback = [
				{ question_revision_id: 5, submitted_answer: 'My answer', correct_answer: [] }
			];

			renderView({
				props: { candidate: mockCandidate, feedback, testQuestions: subjectiveNoLimitQuestions }
			});

			expect(screen.queryByText(/characters/i)).not.toBeInTheDocument();
		});
	});

	describe('matrix-input question feedback', () => {
		describe('text input type', () => {
			const testQuestions = {
				question_revisions: [mockMatrixInputTextQuestion],
				question_pagination: 5
			};
			const feedback = [
				{
					question_revision_id: mockMatrixInputTextQuestion.id,
					submitted_answer: '{"1":"Paris","2":"Tokyo"}',
					correct_answer: []
				}
			];

			it('should render question text', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText(mockMatrixInputTextQuestion.question_text)).toBeInTheDocument();
			});

			it('should render the rows label as a column header', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText('Country')).toBeInTheDocument();
			});

			it('should render the columns label as a column header', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText('Capital City')).toBeInTheDocument();
			});

			it('should render row values', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText('France')).toBeInTheDocument();
				expect(screen.getByText('Japan')).toBeInTheDocument();
			});

			it('should render one text input per row (2 rows = 2 inputs)', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getAllByRole('textbox')).toHaveLength(2);
			});

			it('should display submitted values inside the inputs', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				const inputs = screen.getAllByRole('textbox') as HTMLInputElement[];
				const values = inputs.map((i) => i.value);
				expect(values).toContain('Paris');
				expect(values).toContain('Tokyo');
			});

			it('should render inputs as disabled', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				const inputs = screen.getAllByRole('textbox') as HTMLInputElement[];
				expect(inputs.every((i) => i.disabled)).toBe(true);
			});

			it('should show empty inputs when no answer was submitted', () => {
				const unattemptedFeedback = [
					{
						question_revision_id: mockMatrixInputTextQuestion.id,
						submitted_answer: '{}',
						correct_answer: []
					}
				];
				renderView({
					props: { candidate: mockCandidate, feedback: unattemptedFeedback, testQuestions }
				});

				const inputs = screen.getAllByRole('textbox') as HTMLInputElement[];
				expect(inputs.every((i) => i.value === '')).toBe(true);
			});

			it('should not show Not Applicable text', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.queryByText('Not Applicable')).not.toBeInTheDocument();
			});

			it('should not render radio buttons or checkboxes', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.queryAllByRole('radio')).toHaveLength(0);
				expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
			});
		});

		describe('number input type', () => {
			const testQuestions = {
				question_revisions: [mockMatrixInputNumberQuestion],
				question_pagination: 5
			};

			const feedback = [
				{
					question_revision_id: mockMatrixInputNumberQuestion.id,
					submitted_answer: '{"1":"42","2":"15"}',
					correct_answer: []
				}
			];

			it('should render the rows and columns labels', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText('Item')).toBeInTheDocument();
				expect(screen.getByText('Quantity')).toBeInTheDocument();
			});

			it('should render row values', () => {
				renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

				expect(screen.getByText('Apples')).toBeInTheDocument();
				expect(screen.getByText('Oranges')).toBeInTheDocument();
			});

			it('should render number inputs with submitted values', () => {
				const { container } = renderView({
					props: { candidate: mockCandidate, feedback, testQuestions }
				});

				const inputs = container.querySelectorAll<HTMLInputElement>('input[type="number"]');
				const values = Array.from(inputs).map((i) => i.value);
				expect(values).toContain('42');
				expect(values).toContain('15');
			});

			it('should render number inputs as disabled', () => {
				const { container } = renderView({
					props: { candidate: mockCandidate, feedback, testQuestions }
				});

				const inputs = container.querySelectorAll<HTMLInputElement>('input[type="number"]');
				expect(Array.from(inputs).every((i) => i.disabled)).toBe(true);
			});
		});
	});

	describe('matrix-match question feedback', () => {
		const correctAnswer = JSON.stringify({ 801: [901], 802: [902] });
		const submittedAnswer = JSON.stringify({ 801: [901, 902], 802: [] });

		const testQuestions = {
			question_revisions: [mockMatrixMatchQuestion],
			question_pagination: 5
		};

		const feedback = [
			{
				question_revision_id: mockMatrixMatchQuestion.id,
				submitted_answer: submittedAnswer,
				correct_answer: correctAnswer
			}
		];

		it('should render question text', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText(mockMatrixMatchQuestion.question_text)).toBeInTheDocument();
		});

		it('should render row label and column label', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Column A')).toBeInTheDocument();
			expect(screen.getByText('Column B')).toBeInTheDocument();
		});

		it('should render row values', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Apple')).toBeInTheDocument();
			expect(screen.getByText('Banana')).toBeInTheDocument();
		});

		it('should render column values', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Red fruit')).toBeInTheDocument();
			expect(screen.getByText('Yellow fruit')).toBeInTheDocument();
		});

		it('should render column keys as table headers', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			const headers = screen.getAllByRole('columnheader');
			const headerTexts = headers.map((h) => h.textContent?.trim()).filter(Boolean);
			expect(headerTexts).toContain('P');
			expect(headerTexts).toContain('Q');
		});

		it('should render row keys in the table body', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			const table = screen.getByRole('table');
			expect(within(table).getByText('A')).toBeInTheDocument();
			expect(within(table).getByText('B')).toBeInTheDocument();
		});

		it('should show correct styling for a cell that is submitted and correct', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			expect(table?.querySelector('.bg-success.border-success')).toBeInTheDocument();
		});

		it('should show wrong styling for a cell that is submitted but not correct', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			expect(table?.querySelector('.bg-error.border-error')).toBeInTheDocument();
		});

		it('should show missed styling for a cell that is correct but not submitted', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			expect(table?.querySelector('.border-success:not(.bg-success)')).toBeInTheDocument();
		});

		it('should show none styling for a cell that is neither submitted nor correct', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			expect(table?.querySelector('.bg-card.border-border')).toBeInTheDocument();
		});

		it('should render a check icon inside correct cells', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			const correctBox = table?.querySelector('.bg-success.border-success');
			expect(correctBox?.querySelector('svg')).toBeInTheDocument();
		});

		it('should render a check icon inside wrong cells', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			const wrongBox = table?.querySelector('.bg-error.border-error');
			expect(wrongBox?.querySelector('svg')).toBeInTheDocument();
		});

		it('should not render a check icon inside missed cells', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			const missedBox = table?.querySelector('.border-success:not(.bg-success)');
			expect(missedBox?.querySelector('svg')).not.toBeInTheDocument();
		});

		it('should not render a check icon inside none cells', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			const noneBox = table?.querySelector('.bg-card.border-border');
			expect(noneBox?.querySelector('svg')).not.toBeInTheDocument();
		});

		it('should render 4 status indicator boxes for 2×2 matrix', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const table = container.querySelector('table');
			expect(table?.querySelectorAll('.h-5.w-5')).toHaveLength(4);
		});

		it('should show Correct result badge when all rows match', () => {
			const allCorrectFeedback = [
				{
					question_revision_id: mockMatrixMatchQuestion.id,
					submitted_answer: correctAnswer,
					correct_answer: correctAnswer
				}
			];

			renderView({
				props: { candidate: mockCandidate, feedback: allCorrectFeedback, testQuestions }
			});

			expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
		});

		it('should show Incorrect result badge when rows do not fully match', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText(/^Incorrect:/)).toBeInTheDocument();
		});

		it('should not show Not Applicable text', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.queryByText('Not Applicable')).not.toBeInTheDocument();
		});

		it('should not render checkboxes or radio buttons', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
			expect(screen.queryAllByRole('radio')).toHaveLength(0);
		});

		it('should show Unattempted result badge when submitted answer is empty', () => {
			const unattemptedFeedback = [
				{
					question_revision_id: mockMatrixMatchQuestion.id,
					submitted_answer: '{}',
					correct_answer: correctAnswer
				}
			];

			renderView({
				props: { candidate: mockCandidate, feedback: unattemptedFeedback, testQuestions }
			});

			expect(screen.getByText(/^Not Attempted:/)).toBeInTheDocument();
		});
	});

	describe('matrix-rating question feedback', () => {
		const testQuestions = {
			question_revisions: [mockMatrixRatingQuestion],
			question_pagination: 5
		};

		const submittedAnswer = JSON.stringify({ '1': 2, '2': 3 });

		const feedback = [
			{
				question_revision_id: mockMatrixRatingQuestion.id,
				submitted_answer: submittedAnswer,
				correct_answer: []
			}
		];

		it('should render question text', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText(mockMatrixRatingQuestion.question_text)).toBeInTheDocument();
		});

		it('should render the rows label', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Subjects')).toBeInTheDocument();
		});

		it('should render all column values as headers', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Very difficult')).toBeInTheDocument();
			expect(screen.getByText('A little difficult')).toBeInTheDocument();
			expect(screen.getByText('Okay / manageable')).toBeInTheDocument();
		});

		it('should render column keys in parentheses', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('(1)')).toBeInTheDocument();
			expect(screen.getByText('(2)')).toBeInTheDocument();
			expect(screen.getByText('(3)')).toBeInTheDocument();
		});

		it('should render all row values', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getByText('Math')).toBeInTheDocument();
			expect(screen.getByText('Physics')).toBeInTheDocument();
			expect(screen.getByText('Chemistry')).toBeInTheDocument();
		});

		it('should render one radio button per row-column combination (3 rows × 3 cols = 9)', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.getAllByRole('radio')).toHaveLength(9);
		});

		it('should check the submitted radio for row 1 (Math → A little difficult)', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const row1Radios = container.querySelectorAll<HTMLInputElement>(
				`input[name="matrix-${mockMatrixRatingQuestion.id}-row-1"]`
			);
			const checked = Array.from(row1Radios).find((r) => r.checked);
			expect(checked?.value).toBe('2');
		});

		it('should check the submitted radio for row 2 (Physics → Okay / manageable)', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const row2Radios = container.querySelectorAll<HTMLInputElement>(
				`input[name="matrix-${mockMatrixRatingQuestion.id}-row-2"]`
			);
			const checked = Array.from(row2Radios).find((r) => r.checked);
			expect(checked?.value).toBe('3');
		});

		it('should leave all radios unchecked for an unanswered row', () => {
			const { container } = renderView({
				props: { candidate: mockCandidate, feedback, testQuestions }
			});

			const row3Radios = container.querySelectorAll<HTMLInputElement>(
				`input[name="matrix-${mockMatrixRatingQuestion.id}-row-3"]`
			);
			expect(Array.from(row3Radios).every((r) => !r.checked)).toBe(true);
		});

		it('should render all radios unchecked when submitted answer is empty', () => {
			const unattemptedFeedback = [
				{
					question_revision_id: mockMatrixRatingQuestion.id,
					submitted_answer: '{}',
					correct_answer: []
				}
			];
			renderView({
				props: { candidate: mockCandidate, feedback: unattemptedFeedback, testQuestions }
			});

			const radios = screen.getAllByRole('radio') as HTMLInputElement[];
			expect(radios.every((r) => !r.checked)).toBe(true);
		});

		it('should render all radios unchecked when no feedback entry exists', async () => {
			renderView({ props: { candidate: mockCandidate, feedback: [], testQuestions } });
			// Questions without a feedback entry are fetched before they are shown.
			await settle();

			const radios = screen.getAllByRole('radio') as HTMLInputElement[];
			expect(radios.every((r) => !r.checked)).toBe(true);
		});

		it('should have disabled attribute on all radio buttons', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			const radios = screen.getAllByRole('radio') as HTMLInputElement[];
			expect(radios.every((r) => r.disabled)).toBe(true);
		});

		it('should not show Not Applicable text', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.queryByText('Not Applicable')).not.toBeInTheDocument();
		});

		it('should not show a result badge for matrix-rating questions', () => {
			renderView({ props: { candidate: mockCandidate, feedback, testQuestions } });

			expect(screen.queryByText(/^Correct:/)).not.toBeInTheDocument();
			expect(screen.queryByText(/^Incorrect:/)).not.toBeInTheDocument();
		});
	});

	describe('pagination', () => {
		const makeQuestions = (count: number) =>
			Array.from({ length: count }, (_, i) => ({
				...mockSingleChoiceQuestion,
				id: i + 1,
				question_text: `Question ${i + 1}`
			}));
		const ids = (from: number, to: number) =>
			Array.from({ length: to - from + 1 }, (_, i) => from + i);
		const feedbackFor = (questionIds: number[]) =>
			questionIds.map((id) => createFeedback(id, [102], [102]));

		const renderPaged = (
			count: number,
			seededIds: number[],
			onLoadFeedback = vi.fn().mockResolvedValue(undefined),
			testQuestions: any = { question_revisions: makeQuestions(count), question_pagination: 5 }
		) => {
			const result = renderView({
				props: {
					candidate: mockCandidate,
					feedback: feedbackFor(seededIds),
					testQuestions,
					onLoadFeedback
				}
			});
			return { ...result, onLoadFeedback };
		};

		it('should show only the first 10 questions on page 1', () => {
			renderPaged(25, ids(1, 25));

			expect(screen.getByText('Question 1')).toBeInTheDocument();
			expect(screen.getByText('Question 10')).toBeInTheDocument();
			expect(screen.queryByText('Question 11')).not.toBeInTheDocument();
			expect(screen.getAllByText(/Page\s+1\s+of\s+3/)).toHaveLength(2);
		});

		it('should not show a pager when every question fits on one page', () => {
			renderPaged(10, ids(1, 10));

			expect(screen.queryByRole('button', { name: /Next/ })).not.toBeInTheDocument();
		});

		it('should disable Previous on the first page and Next on the last', async () => {
			renderPaged(15, ids(1, 15));

			expect(screen.getAllByRole('button', { name: /Previous/ })[0]).toBeDisabled();
			await fireEvent.click(screen.getAllByRole('button', { name: /Next/ })[0]);
			expect(screen.getAllByRole('button', { name: /Next/ })[0]).toBeDisabled();
		});

		it('should fetch the missing feedback for a page when navigating to it', async () => {
			const pending: Array<() => void> = [];
			const onLoadFeedback = vi.fn(() => new Promise<void>((r) => pending.push(r)));
			renderPaged(25, ids(1, 10), onLoadFeedback);
			// Mounting prefetches page 2.
			await waitFor(() => expect(onLoadFeedback).toHaveBeenCalledWith(ids(11, 20)));

			await fireEvent.click(screen.getAllByRole('button', { name: /Next/ })[0]);

			// The visit shares the in-flight prefetch rather than fetching again.
			expect(onLoadFeedback).toHaveBeenCalledTimes(1);
			expect(screen.queryByText('Question 11')).not.toBeInTheDocument();
			expect(screen.queryByText('Question 10')).not.toBeInTheDocument();

			pending[0]();
			expect(await screen.findByText('Question 11')).toBeInTheDocument();
			expect(screen.getByText('Q11')).toBeInTheDocument();
			// Then page 3 is prefetched.
			await waitFor(() => expect(onLoadFeedback).toHaveBeenLastCalledWith(ids(21, 25)));
		});

		it('should not fetch pages whose feedback is already loaded', async () => {
			const { onLoadFeedback } = renderPaged(25, ids(1, 25));

			await fireEvent.click(screen.getAllByRole('button', { name: /Next/ })[0]);
			await fireEvent.click(screen.getAllByRole('button', { name: /Next/ })[0]);
			await settle();

			expect(screen.getByText('Question 21')).toBeInTheDocument();
			expect(onLoadFeedback).not.toHaveBeenCalled();
		});

		it('should fetch gaps in the first page on mount', async () => {
			const { onLoadFeedback } = renderPaged(12, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]);

			await waitFor(() => expect(onLoadFeedback).toHaveBeenCalledWith([10]));
		});

		it('should hide questions whose feedback is still loading', async () => {
			let resolve!: () => void;
			const onLoadFeedback = vi.fn(() => new Promise<void>((r) => (resolve = r)));
			renderPaged(12, [], onLoadFeedback);

			expect(screen.queryByText('Question 1')).not.toBeInTheDocument();
			expect(screen.getByRole('status')).toBeInTheDocument();

			resolve();
			expect(await screen.findByText('Question 1')).toBeInTheDocument();
		});

		it('should show an error with a retry when a page fails to load', async () => {
			const onLoadFeedback = vi
				.fn()
				.mockRejectedValueOnce(new Error('boom'))
				.mockResolvedValue(undefined);
			renderPaged(12, [], onLoadFeedback);

			expect(await screen.findByRole('alert')).toHaveTextContent(
				'Failed to load your answers. Please try again.'
			);
			expect(screen.queryByText('Question 1')).not.toBeInTheDocument();

			await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

			expect(await screen.findByText('Question 1')).toBeInTheDocument();
			expect(screen.queryByRole('alert')).not.toBeInTheDocument();
			expect(onLoadFeedback).toHaveBeenNthCalledWith(2, ids(1, 10));
		});

		it('should show a banner for each section when sections have no id', () => {
			const questions = makeQuestions(4);
			const sectioned = {
				question_revisions: questions,
				question_pagination: 5,
				question_sets: [
					{
						...mockQuestionSets[0],
						id: null,
						title: 'Part One',
						question_revisions: questions.slice(0, 2)
					},
					{
						...mockQuestionSets[1],
						id: null,
						title: 'Part Two',
						question_revisions: questions.slice(2)
					}
				]
			};
			renderPaged(4, ids(1, 4), undefined, sectioned);

			expect(screen.getByText('Part One')).toBeInTheDocument();
			expect(screen.getByText('Part Two')).toBeInTheDocument();
		});

		it('should repeat a section banner at the top of a page that continues the section', async () => {
			const questions = makeQuestions(15);
			const sectioned = {
				question_revisions: questions,
				question_pagination: 5,
				question_sets: [
					{ ...mockQuestionSets[0], title: 'Part One', question_revisions: questions.slice(0, 8) },
					{ ...mockQuestionSets[1], title: 'Part Two', question_revisions: questions.slice(8) }
				]
			};
			renderPaged(15, ids(1, 15), undefined, sectioned);

			expect(screen.getByText('Part One')).toBeInTheDocument();
			expect(screen.getByText('Part Two')).toBeInTheDocument();

			await fireEvent.click(screen.getAllByRole('button', { name: /Next/ })[0]);

			expect(screen.queryByText('Part One')).not.toBeInTheDocument();
			expect(screen.getByText('Part Two')).toBeInTheDocument();
			// Numbering continues across pages.
			expect(screen.getByText('Q11')).toBeInTheDocument();
		});
	});
});

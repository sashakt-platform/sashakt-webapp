<script lang="ts">
	import ViewFeedback from '$lib/components/ViewFeedback.svelte';
	import LandingPage from '$lib/components/LandingPage.svelte';
	import { DynamicForm } from '$lib/components/form';
	import Question from '$lib/components/Question.svelte';
	import OmrSheet from '$lib/components/OmrSheet.svelte';
	import TestResult from '$lib/components/TestResult.svelte';
	import { normalizeTestQuestions } from '$lib/helpers/questionSetHelpers';
	import type { TFeedbackEntry } from '$lib/helpers/feedbackHelpers';
	import type { TTestQuestionsResponse } from '$lib/types';
	import type { PageProps } from './$types';
	import { locale } from 'svelte-i18n';
	import { t } from 'svelte-i18n';
	import { DEFAULT_LANGUAGE } from '$lib/utils';
	import CandidateProfile from '$lib/components/CandidateProfile.svelte';

	let { data, form }: PageProps = $props();

	let showFeedbackView = $state(false);
	let showProfileForm = $state(false);

	let showOmrChoice = $state(false);
	let candidateFormResponses = $state<Record<string, unknown>>({});

	$effect(() => {
		const currentLocale = data?.testData?.locale || DEFAULT_LANGUAGE;
		locale.set(currentLocale);
	});

	const hasDynamicForm = $derived(!!data.testData?.form);
	const hasOmrChoice = $derived(data.testData?.omr === 'OPTIONAL');
	const hasRenderableQuestions = $derived(
		normalizeTestQuestions(data.testQuestions).questions.length > 0
	);
	// The answer review is fetched on first open and kept for later opens. Its
	// feedback arrives a page at a time and is cached by question revision id.
	let review = $state<{
		feedbackById: Record<number, TFeedbackEntry>;
		testQuestions: TTestQuestionsResponse;
	} | null>(null);

	$effect(() => {
		form;
		showFeedbackView = false;
		review = null;
	});

	// Review is reachable straight after submitting (form data) and on a reload of
	// an already-submitted test (load data), so take whichever candidate is present.
	const reviewCandidate = $derived(form?.candidate ?? data.candidate);

	const postReview = async (body: Record<string, unknown>) => {
		const response = await fetch('/api/review-feedback', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ candidate: reviewCandidate, ...body })
		});
		if (!response.ok) throw new Error('Failed to load the answer review');
		return response.json();
	};

	const indexFeedback = (entries: TFeedbackEntry[]) =>
		Object.fromEntries(entries.map((entry) => [entry.question_revision_id, entry]));

	// Throws when the review cannot be loaded; TestResult shows the error.
	async function handleViewFeedback() {
		if (!review) {
			const { feedback, testQuestions } = await postReview({});
			review = { feedbackById: indexFeedback(feedback), testQuestions };
		}
		showFeedbackView = true;
	}

	// Throws when the page cannot be loaded; ViewFeedback shows the error.
	async function loadReviewFeedback(questionRevisionIds: number[]) {
		const { feedback } = await postReview({ question_revision_ids: questionRevisionIds });
		if (review) Object.assign(review.feedbackById, indexFeedback(feedback));
	}

	function handleBackToResults() {
		showFeedbackView = false;
	}

	function handleFormContinue(formResponses: Record<string, unknown>) {
		candidateFormResponses = formResponses;
		showOmrChoice = true;
	}
</script>

<section>
	{#if showFeedbackView && review && reviewCandidate}
		<ViewFeedback
			candidate={reviewCandidate}
			feedbackById={review.feedbackById}
			testQuestions={review.testQuestions}
			onLoadFeedback={loadReviewFeedback}
			onBack={handleBackToResults}
		/>
	{:else if data.candidate === undefined}
		<p>{$t('Loading...')}</p>
	{:else if form?.submitTest}
		<TestResult
			resultData={form.result}
			testDetails={data.testData}
			onViewFeedback={handleViewFeedback}
		/>
	{:else if data.submitted}
		{#if data.result}
			<TestResult
				resultData={data.result}
				testDetails={data.testData}
				onViewFeedback={handleViewFeedback}
			/>
		{:else}
			<p>{$t('You have already submitted this test.')}</p>
		{/if}
	{:else if !data.candidate && !showProfileForm}
		<LandingPage
			testDetails={data.testData}
			isResumed={data.isResumed}
			isExternalLaunch={data.isExternalLaunch}
			bind:showProfileForm
		/>
	{:else if !data.candidate && !data.isResumed && hasDynamicForm && !showOmrChoice && data.testData.form}
		<DynamicForm
			form={data.testData.form}
			testDetails={data.testData}
			locations={data.locations || {}}
			onContinue={hasOmrChoice ? handleFormContinue : undefined}
		/>
	{:else if !data.candidate && !data.isResumed && hasOmrChoice}
		<CandidateProfile testDetails={data.testData} formResponses={candidateFormResponses} />
	{:else if hasRenderableQuestions}
		{#if data.testData?.omr !== 'NEVER' && (data.candidate.use_omr === 'true' || data.testData?.omr === 'ALWAYS')}
			<OmrSheet
				candidate={data.candidate}
				testDetails={data.testData}
				testQuestions={data.testQuestions}
			/>
		{:else}
			<Question
				testQuestions={data.testQuestions}
				candidate={data.candidate}
				testDetails={data.testData}
			/>
		{/if}
	{:else if data.testQuestions === null && data.timeLeft == 0}
		<p>{$t('Sorry, you have exceeded the time limit for this test.')}</p>
	{:else}
		<p>{$t('Loading test questions...')}</p>
	{/if}
</section>

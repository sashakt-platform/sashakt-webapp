<script lang="ts">
	import { onMount } from 'svelte';
	import SectionBanner from './SectionBanner.svelte';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { normalizeTestQuestions } from '$lib/helpers/questionSetHelpers';
	import { t } from 'svelte-i18n';
	import {
		question_type_enum,
		type TCandidate,
		type TQuestion,
		type TSelection,
		type TTestQuestionsResponse
	} from '$lib/types';
	import {
		getCorrectSelectedCount,
		getQuestionResult,
		GRADABLE_QUESTION_TYPES,
		REVIEW_PAGE_SIZE,
		type TFeedbackEntry
	} from '$lib/helpers/feedbackHelpers';
	import RichText from './RichText.svelte';
	import QuestionMedia from './QuestionMedia.svelte';
	import ResultBadge from './ResultBadge.svelte';
	import { navState } from '$lib/navState.svelte';
	import ChoiceAnswer from './answer/ChoiceAnswer.svelte';
	import SubjectiveAnswer from './answer/SubjectiveAnswer.svelte';
	import NumericalAnswer from './answer/NumericalAnswer.svelte';
	import MatrixRatingAnswer from './answer/MatrixRatingAnswer.svelte';
	import MatrixMatchAnswer from './answer/MatrixMatchAnswer.svelte';
	import MatrixInputAnswer from './answer/MatrixInputAnswer.svelte';

	let {
		candidate,
		feedbackById = {},
		testQuestions,
		onLoadFeedback = async () => {},
		onBack
	}: {
		candidate: TCandidate;
		/** Feedback fetched so far, keyed by question revision id. */
		feedbackById?: Record<number, TFeedbackEntry>;
		testQuestions?: TTestQuestionsResponse | null;
		/** Fetches feedback for these questions into `feedbackById`; throws on failure. */
		onLoadFeedback?: (questionRevisionIds: number[]) => Promise<void>;
		onBack?: () => void;
	} = $props();

	$effect(() => {
		navState.onBack = onBack;
		return () => {
			navState.onBack = undefined;
		};
	});

	const toAnswerSelections = (item: any): TSelection[] => [
		{
			question_revision_id: item.question.id,
			response: item.fb.submitted_answer,
			correct_answer: item.fb.correct_answer,
			is_reviewed: true,
			visited: true,
			time_spent: 0,
			bookmarked: false
		}
	];

	const normalizedTestQuestions = $derived(normalizeTestQuestions(testQuestions));
	const questions = $derived(normalizedTestQuestions.questions);
	const sectionByQuestionId = $derived(normalizedTestQuestions.sectionByQuestionId);
	const totalPages = $derived(Math.max(1, Math.ceil(questions.length / REVIEW_PAGE_SIZE)));

	let currentPage = $state(1);
	const pageStart = $derived((currentPage - 1) * REVIEW_PAGE_SIZE);
	const pageQuestions = $derived(questions.slice(pageStart, pageStart + REVIEW_PAGE_SIZE));
	const pageBusy = $derived(loadingPage === currentPage || failedPage === currentPage);

	const missingIdsOnPage = (page: number) =>
		questions
			.slice((page - 1) * REVIEW_PAGE_SIZE, page * REVIEW_PAGE_SIZE)
			.map((question) => question.id)
			.filter((id) => !(id in feedbackById));

	// The page whose feedback is being fetched for display, and the page whose
	// fetch failed. Prefetches set neither. Starts on page 1 when the first-open
	// payload did not cover it, so its gaps aren't shown as unattempted.
	let loadingPage = $state<number | null>(missingIdsOnPage(1).length > 0 ? 1 : null);
	let failedPage = $state<number | null>(null);

	// One request per page at a time, so a prefetch and a visit to the same
	// page share the fetch rather than both firing.
	const inflight = new Map<number, Promise<void>>();

	function fetchPage(page: number): Promise<void> {
		const missing = missingIdsOnPage(page);
		if (missing.length === 0) return Promise.resolve();

		const pending = inflight.get(page);
		if (pending) return pending;

		const request = onLoadFeedback(missing).finally(() => inflight.delete(page));
		inflight.set(page, request);
		return request;
	}

	// Called from navigation, not an $effect: the fetch writes feedbackById,
	// which an effect reading it would re-run on.
	async function showPage(page: number) {
		if (failedPage === page) failedPage = null;
		if (missingIdsOnPage(page).length > 0) loadingPage = page;
		try {
			await fetchPage(page);
		} catch {
			failedPage = page;
		} finally {
			if (loadingPage === page) loadingPage = null;
		}
		if (currentPage === page && failedPage !== page && page < totalPages) {
			fetchPage(page + 1).catch(() => {});
		}
	}

	function goToPage(page: number) {
		if (page < 1 || page > totalPages || page === currentPage) return;
		currentPage = page;
		window.scrollTo({ top: 0, behavior: 'instant' });
		showPage(page);
	}

	onMount(() => {
		showPage(1);
	});

	// A question with no feedback row once its page has loaded was not answered;
	// show it as unattempted. Until then (or if the load failed) show nothing.
	const feedbackItem = (question: TQuestion) => {
		const fb = feedbackById[question.id];
		if (fb) return { fb, question };
		if (pageBusy) return null;
		return {
			fb: {
				question_revision_id: question.id,
				submitted_answer: question.question_type === 'subjective' ? '' : [],
				correct_answer: []
			},
			question
		};
	};
</script>

{#snippet feedbackCard_1(item: any, idx: number)}
	{#if item.question}
		<Card.Root class="w-full max-w-2xl rounded-[14px] shadow-none md:max-w-250">
			<Card.Header class="p-4 lg:p-6">
				<Card.Title class="mb-5 flex items-center justify-between">
					<span
						class="bg-secondary text-primary inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold"
					>
						Q{idx + 1}
					</span>

					{#if item.question?.marking_scheme && GRADABLE_QUESTION_TYPES.has(item.question.question_type)}
						<ResultBadge
							result={getQuestionResult(
								item.question.question_type,
								item.fb.submitted_answer,
								item.fb.correct_answer,
								item.question.marking_scheme
							)}
							scheme={item.question.marking_scheme}
							correctSelected={getCorrectSelectedCount(
								item.question.question_type,
								item.fb.submitted_answer,
								item.fb.correct_answer
							)}
						/>
					{/if}
				</Card.Title>

				<Card.Description class="text-base font-medium">
					<RichText content={item.question.question_text} />
					{#if item.question.instructions}
						<span class="text-muted-foreground mt-2 block text-sm">
							<RichText content={item.question.instructions} />
						</span>
					{/if}
					<QuestionMedia media={item.question.media} />
				</Card.Description>
			</Card.Header>

			<Card.Content class="p-4 pt-1 lg:p-6 lg:pt-1">
				{#if item.question.question_type === question_type_enum.MATRIXRATING}
					<MatrixRatingAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{:else if item.question.question_type === question_type_enum.MATRIXINPUT}
					<MatrixInputAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{:else if item.question.question_type === question_type_enum.MATRIXMATCH}
					<MatrixMatchAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{:else if item.question.question_type === question_type_enum.SUBJECTIVE}
					<SubjectiveAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{:else if item.question.question_type === question_type_enum.NUMERICALINTEGER || item.question.question_type === question_type_enum.NUMERICALDECIMAL}
					<NumericalAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{:else if item.question.question_type === question_type_enum.SINGLE || item.question.question_type === question_type_enum.MULTIPLE}
					<ChoiceAnswer
						question={item.question}
						{candidate}
						selections={toAnswerSelections(item)}
						variant="card"
					/>
				{/if}

				{#if item.fb.tags?.length}
					<div class="mt-4 flex flex-col gap-2">
						{#each item.fb.tags as tagGroup (tagGroup.tag_type)}
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-foreground text-sm font-semibold">{tagGroup.tag_type}:</span>
								{#each tagGroup.tag as tagValue (tagValue)}
									<span
										class="bg-secondary text-secondary-foreground rounded-full px-3 py-1 text-xs font-medium"
									>
										{tagValue}
									</span>
								{/each}
							</div>
						{/each}
					</div>
				{/if}

				{#if item.fb.solution}
					<div class="bg-muted mt-4 rounded-lg p-4">
						<p class="text-foreground mb-1 text-sm font-semibold">{$t('Solution')}</p>
						<RichText content={item.fb.solution} class="text-muted-foreground text-sm" />
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	{:else}
		<p class="text-error text-center text-sm">
			{$t('Question not found for feedback #{number}', { values: { number: idx + 1 } })}
		</p>
	{/if}
{/snippet}

{#snippet pager()}
	{#if totalPages > 1}
		<nav
			aria-label={$t('Answer Review')}
			class="flex w-full max-w-2xl items-center justify-between gap-4 md:max-w-250"
		>
			<Button
				variant="outline"
				class="gap-1 pl-2.5"
				disabled={currentPage === 1}
				onclick={() => goToPage(currentPage - 1)}
			>
				<ChevronLeft class="size-4" />
				{$t('Previous')}
			</Button>
			<span class="text-muted-foreground text-center text-xs font-medium sm:text-sm">
				{$t('Page')}
				{currentPage}
				{$t('of')}
				{totalPages}
			</span>
			<Button
				variant="outline"
				class="gap-1 pr-2.5"
				disabled={currentPage === totalPages}
				onclick={() => goToPage(currentPage + 1)}
			>
				{$t('Next')}
				<ChevronRight class="size-4" />
			</Button>
		</nav>
	{/if}
{/snippet}

<div class="bg-muted min-h-screen">
	<div class="flex flex-col items-center gap-6 px-4 py-6">
		<h1 class="text-foreground text-xl font-semibold">{$t('Answer Review')}</h1>
		{#if questions.length === 0}
			<p class="text-muted-foreground mt-4 text-center text-sm">
				{$t('No feedback available. You did not attempt any questions.')}
			</p>
		{:else}
			{@render pager()}

			{#if failedPage === currentPage}
				<div
					role="alert"
					class="bg-card flex w-full max-w-2xl flex-col items-center gap-3 rounded-xl border p-6 text-center md:max-w-250"
				>
					<p class="text-destructive text-sm">
						{$t('Failed to load your answers. Please try again.')}
					</p>
					<Button variant="outline" onclick={() => showPage(currentPage)}>
						{$t('Retry')}
					</Button>
				</div>
			{:else if loadingPage === currentPage && pageQuestions.some((q) => !(q.id in feedbackById))}
				<div class="flex justify-center py-10">
					<Spinner class="text-primary size-6" />
				</div>
			{/if}

			{#each pageQuestions as question, index (question.id)}
				{@const absoluteIndex = pageStart + index}
				{@const section = sectionByQuestionId.get(question.id) ?? null}
				{@const previousQuestion = index === 0 ? null : questions[absoluteIndex - 1]}
				{@const previousSection = previousQuestion
					? (sectionByQuestionId.get(previousQuestion.id) ?? null)
					: null}
				{@const item = feedbackItem(question)}
				<!-- Compare the set objects, not ids: a set's id may be null, and every
				     question in a set maps to the same object. -->
				{#if section && (index === 0 || previousSection !== section)}
					<SectionBanner
						title={section.title}
						description={section.description}
						maxQuestionsAllowedToAttempt={section.max_questions_allowed_to_attempt}
						questionCount={section.question_revisions.length}
						class="bg-card w-full max-w-2xl rounded-xl border px-4 py-2.5 md:max-w-250"
					/>
				{/if}
				{#if item}
					{@render feedbackCard_1(item, absoluteIndex)}
				{/if}
			{/each}

			{@render pager()}
		{/if}
	</div>
</div>

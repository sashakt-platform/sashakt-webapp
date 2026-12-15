import { BACKEND_URL } from '$env/static/private';
import {
	normalizeFeedbackEntry,
	REVIEW_PAGE_SIZE,
	type TFeedbackEntry
} from '$lib/helpers/feedbackHelpers';
import type { TTestQuestionsResponse } from '$lib/types';

export type TState = {
	id: number;
	name: string;
};

/**
 * Fetches all states from the backend
 */
export const getStates = async (testId: number): Promise<TState[]> => {
	try {
		const response = await fetch(
			`${BACKEND_URL}/location/state?test_id=${testId}&page=1&size=100`,
			{
				method: 'GET',
				headers: { accept: 'application/json' }
			}
		);

		if (!response.ok) {
			console.error('Failed to fetch states:', response.status, response.statusText);
			return [];
		}

		const data = await response.json();
		return data.items || [];
	} catch (error) {
		console.error('Error fetching states:', error);
		return [];
	}
};

export const getTestDetailsBySlug = async (slug: string) => {
	const apiEndpoint = `${BACKEND_URL}/test/public/${slug}`;

	const response = await fetch(apiEndpoint, {
		method: 'GET',
		headers: { accept: 'application/json' }
	});

	if (!response.ok) throw new Error('Test is not available');

	const testData = await response.json();
	return { testData };
};

export const getPreTestTimer = async (testUuid: string) => {
	if (!testUuid) {
		throw new Error('Test UUID is required');
	}

	const apiEndpoint = `${BACKEND_URL}/test/public/time_left/${testUuid}`;

	const response = await fetch(apiEndpoint, {
		method: 'GET',
		headers: { accept: 'application/json' }
	});

	if (!response.ok) throw new Error('failed to fetch pre-test timer');

	const data = await response.json();
	return { timeToBegin: data.time_left };
};

/**
 * Fetches test questions for a candidate
 * @param candidate_test_id - The candidate's test ID
 * @param candidate_uuid - The candidate's UUID
 * @returns Promise containing the test questions data
 */
export const getTestQuestions = async (
	candidate_test_id: number,
	candidate_uuid: string,
	useOmr?: string
) => {
	if (!candidate_test_id || !candidate_uuid) {
		throw new Error('candidate_test_id and candidate_uuid are required');
	}
	let apiEndpoint = `${BACKEND_URL}/candidate/test_questions/${candidate_test_id}?candidate_uuid=${candidate_uuid}`;

	if (useOmr) {
		apiEndpoint += `&use_omr=${useOmr}`;
	}

	const response = await fetch(apiEndpoint, {
		method: 'GET',
		headers: { accept: 'application/json' }
	});

	if (!response.ok) {
		throw new Error(`Failed to fetch test questions: ${response.status} ${response.statusText}`);
	}

	const testQuestions = await response.json();

	return testQuestions;
};

/**
 * One page of review feedback from the backend's paginated review-feedback
 * endpoint.
 *
 * With `questionRevisionIds` the backend pages over exactly those ids (in that
 * order), so the page size is set to cover them all. Without them it pages over
 * the candidate's assigned order. Fetching marks the returned questions as
 * reviewed. Returns null rather than throwing.
 */
export const getReviewFeedback = async (
	candidate_test_id: number,
	candidate_uuid: string,
	{
		questionRevisionIds,
		page = 1,
		size = REVIEW_PAGE_SIZE
	}: { questionRevisionIds?: number[]; page?: number; size?: number } = {},
	eventFetch: typeof fetch = fetch
): Promise<{ items: TFeedbackEntry[]; total: number } | null> => {
	const params = new URLSearchParams({ candidate_uuid });
	if (questionRevisionIds?.length) {
		for (const id of questionRevisionIds) params.append('question_revision_ids', String(id));
		params.set('page', '1');
		params.set('size', String(questionRevisionIds.length));
	} else {
		params.set('page', String(page));
		params.set('size', String(size));
	}

	try {
		const response = await eventFetch(
			`${BACKEND_URL}/candidate/${candidate_test_id}/review-feedback?${params}`,
			{ method: 'GET', headers: { accept: 'application/json' } }
		);
		if (!response.ok) return null;

		const data = await response.json();
		if (!Array.isArray(data?.items)) return null;
		return {
			items: data.items.map(normalizeFeedbackEntry),
			total: data.total ?? data.items.length
		};
	} catch (error) {
		console.error('Error fetching review feedback:', error);
		return null;
	}
};

/**
 * The question data and first page of feedback behind "View All Answers".
 *
 * Fetched on demand, when the candidate opens the review, rather than with the
 * result. Later pages are fetched through getReviewFeedback. Returns nulls
 * rather than throwing; the caller decides how to report a payload that could
 * not be fetched.
 */
export const getReviewPayload = async (
	candidate_test_id: number,
	candidate_uuid: string,
	// The caller's event fetch, so this keeps using the same fetch the inline
	// version did rather than silently switching to the global one.
	eventFetch: typeof fetch = fetch
): Promise<{
	feedback: TFeedbackEntry[] | null;
	testQuestions: TTestQuestionsResponse | null;
}> => {
	try {
		const [feedbackPage, testQuestions] = await Promise.all([
			getReviewFeedback(candidate_test_id, candidate_uuid, {}, eventFetch),
			getTestQuestions(candidate_test_id, candidate_uuid)
		]);
		return { feedback: feedbackPage?.items ?? null, testQuestions };
	} catch (error) {
		console.error('Error fetching feedback:', error);
		return { feedback: null, testQuestions: null };
	}
};

export const getTimeLeft = async (candidate_test_id: number, candidate_uuid: string) => {
	if (!candidate_test_id || !candidate_uuid) {
		throw new Error('candidate_test_id and candidate_uuid are required');
	}

	const apiEndpoint = `${BACKEND_URL}/candidate/time_left/${candidate_test_id}?candidate_uuid=${candidate_uuid}`;

	const response = await fetch(apiEndpoint, {
		method: 'GET',
		headers: { accept: 'application/json' }
	});

	if (!response.ok) {
		throw new Error(`Failed to fetch test time: ${response.status} ${response.statusText}`);
	}

	return await response.json();
};

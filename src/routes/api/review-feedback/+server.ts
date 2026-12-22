import { json } from '@sveltejs/kit';
import { getReviewFeedback, getReviewPayload } from '$lib/server/test';
import { REVIEW_MAX_IDS_PER_REQUEST } from '$lib/helpers/feedbackHelpers';
import type { RequestHandler } from './$types';

const isValidIdList = (ids: unknown): ids is number[] =>
	Array.isArray(ids) &&
	ids.length > 0 &&
	ids.length <= REVIEW_MAX_IDS_PER_REQUEST &&
	ids.every((id) => Number.isSafeInteger(id) && id > 0);

/**
 * The answer review behind "View All Answers", fetched a page at a time.
 *
 * With just `candidate`, returns the test's questions and the first page of
 * feedback (the review's first open). With `question_revision_ids` too, returns
 * feedback for exactly those questions (each later page the candidate visits).
 *
 * Identity comes from the body rather than the cookie because a normal submit
 * clears the cookie; the backend verifies the candidate uuid.
 */
export const POST: RequestHandler = async ({ request, fetch }) => {
	let candidate;
	let question_revision_ids: unknown;
	try {
		({ candidate, question_revision_ids } = (await request.json()) ?? {});
	} catch {
		return json({ success: false, error: 'Invalid or missing JSON body' }, { status: 400 });
	}
	if (!candidate?.candidate_test_id || !candidate?.candidate_uuid) {
		return json({ success: false, error: 'Invalid candidate data' }, { status: 400 });
	}

	if (question_revision_ids !== undefined) {
		if (!isValidIdList(question_revision_ids)) {
			return json({ success: false, error: 'Invalid question_revision_ids' }, { status: 400 });
		}
		const page = await getReviewFeedback(
			candidate.candidate_test_id,
			candidate.candidate_uuid,
			{ questionRevisionIds: question_revision_ids },
			fetch
		);
		if (!page) {
			return json({ success: false, error: 'Failed to load the answer review' }, { status: 502 });
		}
		return json({ success: true, feedback: page.items });
	}

	const { feedback, testQuestions } = await getReviewPayload(
		candidate.candidate_test_id,
		candidate.candidate_uuid,
		fetch
	);

	if (!feedback || !testQuestions) {
		return json({ success: false, error: 'Failed to load the answer review' }, { status: 502 });
	}

	return json({ success: true, feedback, testQuestions });
};

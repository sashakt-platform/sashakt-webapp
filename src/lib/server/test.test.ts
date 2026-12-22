import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockResponse } from '$lib/test-utils';
import {
	getTestDetailsBySlug,
	getPreTestTimer,
	getTestQuestions,
	getTimeLeft,
	getReviewFeedback,
	getReviewPayload
} from './test';

// Mock the environment variable
vi.mock('$env/static/private', () => ({
	BACKEND_URL: 'http://test-backend.com'
}));

describe('Server API Functions', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	describe('getTestDetailsBySlug', () => {
		it('should fetch test details successfully', async () => {
			const mockTestData = { id: 1, name: 'Test', link: 'test-slug' };
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockTestData) as unknown as Response
			);

			const result = await getTestDetailsBySlug('test-slug');

			expect(fetch).toHaveBeenCalledWith('http://test-backend.com/test/public/test-slug', {
				method: 'GET',
				headers: { accept: 'application/json' }
			});
			expect(result).toEqual({ testData: mockTestData });
		});

		it('should throw error when test is not available', async () => {
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse({}, { ok: false, status: 404 }) as unknown as Response
			);

			await expect(getTestDetailsBySlug('invalid-slug')).rejects.toThrow('Test is not available');
		});
	});

	describe('getPreTestTimer', () => {
		it('should fetch pre-test timer successfully', async () => {
			const mockTimerData = { time_left: 300 };
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockTimerData) as unknown as Response
			);

			const result = await getPreTestTimer('test-uuid');

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/test/public/time_left/test-uuid',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
			expect(result).toEqual({ timeToBegin: 300 });
		});

		it('should throw error when test UUID is missing', async () => {
			await expect(getPreTestTimer('')).rejects.toThrow('Test UUID is required');
		});

		it('should throw error when fetch fails', async () => {
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse({}, { ok: false, status: 500 }) as unknown as Response
			);

			await expect(getPreTestTimer('test-uuid')).rejects.toThrow('failed to fetch pre-test timer');
		});
	});

	describe('getTestQuestions', () => {
		it('should fetch test questions successfully', async () => {
			const mockQuestions = {
				question_revisions: [{ id: 1, question_text: 'Q1' }],
				question_pagination: 5
			};
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockQuestions) as unknown as Response
			);

			const result = await getTestQuestions(1, 'candidate-uuid');

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/test_questions/1?candidate_uuid=candidate-uuid',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
			expect(result).toEqual(mockQuestions);
		});

		it('should throw error when candidate_test_id is missing', async () => {
			await expect(getTestQuestions(0, 'uuid')).rejects.toThrow(
				'candidate_test_id and candidate_uuid are required'
			);
		});

		it('should throw error when candidate_uuid is missing', async () => {
			await expect(getTestQuestions(1, '')).rejects.toThrow(
				'candidate_test_id and candidate_uuid are required'
			);
		});

		it('should throw error when fetch fails', async () => {
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse({}, { ok: false, status: 404 }) as unknown as Response
			);

			await expect(getTestQuestions(1, 'uuid')).rejects.toThrow(
				'Failed to fetch test questions: 404 Error'
			);
		});

		it('should append use_omr parameter when useOmr is provided', async () => {
			const mockQuestions = {
				question_revisions: [{ id: 1, question_text: 'Q1' }],
				question_pagination: 5
			};
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockQuestions) as unknown as Response
			);

			await getTestQuestions(1, 'candidate-uuid', 'true');

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/test_questions/1?candidate_uuid=candidate-uuid&use_omr=true',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
		});

		it('should append use_omr=false when useOmr is "false"', async () => {
			const mockQuestions = {
				question_revisions: [],
				question_pagination: 5
			};
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockQuestions) as unknown as Response
			);

			await getTestQuestions(1, 'candidate-uuid', 'false');

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/test_questions/1?candidate_uuid=candidate-uuid&use_omr=false',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
		});

		it('should not append use_omr parameter when useOmr is undefined', async () => {
			const mockQuestions = {
				question_revisions: [],
				question_pagination: 5
			};
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockQuestions) as unknown as Response
			);

			await getTestQuestions(1, 'candidate-uuid', undefined);

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/test_questions/1?candidate_uuid=candidate-uuid',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
		});
	});

	describe('getTimeLeft', () => {
		it('should fetch time left successfully', async () => {
			const mockTimeData = { time_left: 1800 };
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(mockTimeData) as unknown as Response
			);

			const result = await getTimeLeft(1, 'candidate-uuid');

			expect(fetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/time_left/1?candidate_uuid=candidate-uuid',
				{
					method: 'GET',
					headers: { accept: 'application/json' }
				}
			);
			expect(result).toEqual(mockTimeData);
		});

		it('should throw error when candidate_test_id is missing', async () => {
			await expect(getTimeLeft(0, 'uuid')).rejects.toThrow(
				'candidate_test_id and candidate_uuid are required'
			);
		});

		it('should throw error when candidate_uuid is missing', async () => {
			await expect(getTimeLeft(1, '')).rejects.toThrow(
				'candidate_test_id and candidate_uuid are required'
			);
		});

		it('should throw error when fetch fails', async () => {
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse({}, { ok: false, status: 500 }) as unknown as Response
			);

			await expect(getTimeLeft(1, 'uuid')).rejects.toThrow('Failed to fetch test time: 500 Error');
		});
	});

	describe('getReviewFeedback', () => {
		const page = (items: unknown[], total = items.length) =>
			createMockResponse({ items, total, page: 1, size: 10, pages: 1 }) as unknown as Response;
		const row = { question_revision_id: 5, submitted_answer: '[101]', correct_answer: [101] };

		it('should request the first page in assigned order by default', async () => {
			const eventFetch = vi.fn().mockResolvedValueOnce(page([row], 25));

			const result = await getReviewFeedback(1, 'uuid', {}, eventFetch);

			expect(eventFetch).toHaveBeenCalledWith(
				'http://test-backend.com/candidate/1/review-feedback?candidate_uuid=uuid&page=1&size=10',
				{ method: 'GET', headers: { accept: 'application/json' } }
			);
			expect(result).toEqual({
				items: [
					{
						question_revision_id: 5,
						submitted_answer: [101],
						correct_answer: [101],
						solution: null,
						tags: []
					}
				],
				total: 25
			});
		});

		it('should request exactly the given question ids in one page', async () => {
			const eventFetch = vi.fn().mockResolvedValueOnce(page([row]));

			await getReviewFeedback(1, 'uuid', { questionRevisionIds: [7, 3, 9] }, eventFetch);

			expect(eventFetch.mock.calls[0][0]).toBe(
				'http://test-backend.com/candidate/1/review-feedback?candidate_uuid=uuid' +
					'&question_revision_ids=7&question_revision_ids=3&question_revision_ids=9&page=1&size=3'
			);
		});

		it('should return null when the backend responds with an error', async () => {
			const eventFetch = vi.fn().mockResolvedValueOnce({ ok: false } as Response);

			expect(await getReviewFeedback(1, 'uuid', {}, eventFetch)).toBeNull();
		});

		it('should return null for a response that is not a page', async () => {
			const eventFetch = vi
				.fn()
				.mockResolvedValueOnce(createMockResponse([row]) as unknown as Response);

			expect(await getReviewFeedback(1, 'uuid', {}, eventFetch)).toBeNull();
		});

		it('should return null when the request throws', async () => {
			const eventFetch = vi.fn().mockRejectedValueOnce(new Error('network'));
			vi.spyOn(console, 'error').mockImplementation(() => {});

			expect(await getReviewFeedback(1, 'uuid', {}, eventFetch)).toBeNull();
		});
	});

	describe('getReviewPayload', () => {
		it('should return the first feedback page alongside the test questions', async () => {
			const testQuestions = { question_revisions: [{ id: 5 }], question_pagination: 5 };
			const eventFetch = vi.fn().mockResolvedValueOnce(
				createMockResponse({
					items: [{ question_revision_id: 5, submitted_answer: null, correct_answer: [1] }],
					total: 1
				}) as unknown as Response
			);
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse(testQuestions) as unknown as Response
			);

			const result = await getReviewPayload(1, 'uuid', eventFetch);

			expect(result.testQuestions).toEqual(testQuestions);
			expect(result.feedback).toEqual([
				{
					question_revision_id: 5,
					submitted_answer: [],
					correct_answer: [1],
					solution: null,
					tags: []
				}
			]);
		});

		it('should return null feedback when the feedback page fails', async () => {
			const eventFetch = vi.fn().mockResolvedValueOnce({ ok: false } as Response);
			vi.mocked(fetch).mockResolvedValueOnce(
				createMockResponse({ question_revisions: [] }) as unknown as Response
			);

			const result = await getReviewPayload(1, 'uuid', eventFetch);

			expect(result.feedback).toBeNull();
		});
	});
});

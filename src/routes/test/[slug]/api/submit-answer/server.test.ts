import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockResponse, mockCandidate, createMockCookies } from '$lib/test-utils';
import { getCandidate } from '$lib/helpers/getCandidate';
import { POST } from './+server';

// Mock the environment variable
vi.mock('$env/static/private', () => ({
	BACKEND_URL: 'http://test-backend.com'
}));

// Mock getCandidate
vi.mock('$lib/helpers/getCandidate', () => ({
	getCandidate: vi.fn()
}));

describe('POST /test/[slug]/api/submit-answer', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn());
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const createMockRequest = (body: any) => ({
		json: () => Promise.resolve(body)
	});

	it('should submit answer successfully without fetching feedback', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.success).toBe(true);
		expect(data.correct_answer).toBeNull();
		expect(data.solution).toBeNull();
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith(
			`http://test-backend.com/candidate/submit_answer/${mockCandidate.candidate_test_id}?candidate_uuid=${mockCandidate.candidate_uuid}`,
			expect.objectContaining({
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: expect.stringContaining('"question_revision_id":1')
			})
		);
	});

	it('should fetch feedback and return correct_answer when is_reviewed is true', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch)
			.mockResolvedValueOnce(createMockResponse({ success: true }) as unknown as Response)
			.mockResolvedValueOnce(
				createMockResponse({
					items: [{ question_revision_id: 1, submitted_answer: '[101]', correct_answer: [101] }]
				}) as unknown as Response
			);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			is_reviewed: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.success).toBe(true);
		expect(data.correct_answer).toEqual([101]);
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(vi.mocked(fetch).mock.calls[1][0]).toBe(
			`http://test-backend.com/candidate/${mockCandidate.candidate_test_id}/review-feedback?candidate_uuid=${mockCandidate.candidate_uuid}&question_revision_ids=1&page=1&size=1`
		);
	});

	it('should return the solution when the review-feedback entry has one', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch)
			.mockResolvedValueOnce(createMockResponse({ success: true }) as unknown as Response)
			.mockResolvedValueOnce(
				createMockResponse({
					items: [
						{
							question_revision_id: 1,
							submitted_answer: '[101]',
							correct_answer: [101],
							solution: 'Because option A satisfies the condition.'
						}
					]
				}) as unknown as Response
			);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			is_reviewed: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.solution).toBe('Because option A satisfies the condition.');
	});

	it('should return solution as null when the review-feedback entry has none', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch)
			.mockResolvedValueOnce(createMockResponse({ success: true }) as unknown as Response)
			.mockResolvedValueOnce(
				createMockResponse({
					items: [{ question_revision_id: 1, submitted_answer: '[101]', correct_answer: [101] }]
				}) as unknown as Response
			);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			is_reviewed: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.solution).toBeNull();
	});

	it('should return solution as null when feedback is not fetched (is_reviewed is not true)', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.solution).toBeNull();
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it('should return the tags when the review-feedback entry has them', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch)
			.mockResolvedValueOnce(createMockResponse({ success: true }) as unknown as Response)
			.mockResolvedValueOnce(
				createMockResponse({
					items: [
						{
							question_revision_id: 1,
							submitted_answer: '[101]',
							correct_answer: [101],
							tags: [{ tag_type: 'Difficulty', tag: ['Easy'] }]
						}
					]
				}) as unknown as Response
			);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			is_reviewed: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.tags).toEqual([{ tag_type: 'Difficulty', tag: ['Easy'] }]);
	});

	it('should return tags as null when the review-feedback entry has none', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch)
			.mockResolvedValueOnce(createMockResponse({ success: true }) as unknown as Response)
			.mockResolvedValueOnce(
				createMockResponse({
					items: [{ question_revision_id: 1, submitted_answer: '[101]', correct_answer: [101] }]
				}) as unknown as Response
			);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			is_reviewed: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.tags).toBeNull();
	});

	it('should return tags as null when feedback is not fetched (is_reviewed is not true)', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.tags).toBeNull();
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it('should return 401 when cookie candidate is missing', async () => {
		vi.mocked(getCandidate).mockReturnValue(null);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(401);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Session expired or test already submitted');
	});

	it('should return 401 when cookie candidate does not match request candidate', async () => {
		vi.mocked(getCandidate).mockReturnValue({
			candidate_uuid: 'different-uuid',
			candidate_test_id: 999
		});

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(401);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Session mismatch');
	});

	it('should return 400 when question_revision_id is missing', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(400);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Missing required fields');
	});

	it('should return 401 when candidate_test_id is missing (session mismatch)', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: { candidate_uuid: 'uuid' }
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(401);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Session mismatch');
	});

	it('should return 401 when candidate_uuid is missing (session mismatch)', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: { candidate_test_id: 1 }
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(401);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Session mismatch');
	});

	it('should handle multiple response options', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 2,
			response: [201, 202, 203],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);

		expect(response.status).toBe(200);
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({
				body: expect.stringContaining('[201,202,203]')
			})
		);
	});

	it('should handle null response when question is unanswered and skip feedback', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: null,
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data.correct_answer).toBeNull();
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({
				body: expect.stringContaining('"response":null')
			})
		);
	});

	it('should include bookmarked flag in request', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate,
			bookmarked: true
		});
		const response = await POST({ request, cookies: mockCookies } as any);

		expect(response.status).toBe(200);
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({
				body: expect.stringContaining('"bookmarked":true')
			})
		);
	});

	it('should omit bookmarked from backend payload when not provided', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse({ success: true }) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);

		expect(response.status).toBe(200);
		expect(fetch).toHaveBeenCalledTimes(1);
		const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
		expect(body.bookmarked).toBeUndefined();
	});

	it('should return 500 when backend API fails', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse(
				{ detail: 'Internal server error' },
				{ ok: false, status: 500 }
			) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(500);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Internal server error');
	});

	it('should preserve backend 400 detail in the response', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockResolvedValueOnce(
			createMockResponse(
				{ detail: "Maximum attempt limit reached for section 'Physics'." },
				{ ok: false, status: 400 }
			) as unknown as Response
		);

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(400);
		expect(data.success).toBe(false);
		expect(data.error).toBe("Maximum attempt limit reached for section 'Physics'.");
	});

	it('should return 500 when fetch throws error', async () => {
		vi.mocked(getCandidate).mockReturnValue(mockCandidate);
		vi.mocked(fetch).mockRejectedValueOnce(new Error('Connection refused'));

		const mockCookies = createMockCookies();
		const request = createMockRequest({
			question_revision_id: 1,
			response: [101],
			candidate: mockCandidate
		});
		const response = await POST({ request, cookies: mockCookies } as any);
		const data = await response.json();

		expect(response.status).toBe(500);
		expect(data.success).toBe(false);
		expect(data.error).toBe('Connection refused');
	});

	describe('time_spent validation', () => {
		const validRequest = (time_spent: unknown) =>
			createMockRequest({
				question_revision_id: 1,
				response: [101],
				candidate: mockCandidate,
				time_spent
			});

		beforeEach(() => {
			vi.mocked(getCandidate).mockReturnValue(mockCandidate);
			vi.mocked(fetch).mockResolvedValue(
				createMockResponse({ success: true }) as unknown as Response
			);
		});

		it('forwards a valid positive integer time_spent to the backend', async () => {
			const response = await POST({
				request: validRequest(30),
				cookies: createMockCookies()
			} as any);
			expect(response.status).toBe(200);
			expect(fetch).toHaveBeenCalledWith(
				expect.any(String),
				expect.objectContaining({ body: expect.stringContaining('"time_spent":30') })
			);
		});

		it('forwards time_spent of 0', async () => {
			const response = await POST({
				request: validRequest(0),
				cookies: createMockCookies()
			} as any);
			expect(response.status).toBe(200);
			expect(fetch).toHaveBeenCalledWith(
				expect.any(String),
				expect.objectContaining({ body: expect.stringContaining('"time_spent":0') })
			);
		});

		it('omits time_spent when value is null', async () => {
			await POST({ request: validRequest(null), cookies: createMockCookies() } as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('omits time_spent when value is a string', async () => {
			await POST({ request: validRequest('10'), cookies: createMockCookies() } as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('omits time_spent when value is negative', async () => {
			await POST({ request: validRequest(-5), cookies: createMockCookies() } as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('omits time_spent when value is Infinity', async () => {
			await POST({ request: validRequest(Infinity), cookies: createMockCookies() } as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('omits time_spent when value is NaN', async () => {
			await POST({ request: validRequest(NaN), cookies: createMockCookies() } as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('omits time_spent when value is an unsafe large number', async () => {
			await POST({
				request: validRequest(Number.MAX_SAFE_INTEGER + 1),
				cookies: createMockCookies()
			} as any);
			const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
			expect(body).not.toHaveProperty('time_spent');
		});

		it('still saves the answer successfully when time_spent is invalid', async () => {
			const response = await POST({
				request: validRequest('bad'),
				cookies: createMockCookies()
			} as any);
			const data = await response.json();
			expect(response.status).toBe(200);
			expect(data.success).toBe(true);
		});
	});
});

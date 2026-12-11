import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import TestResult from './TestResult.svelte';
import {
	mockResultData,
	mockResultDataWithCertificate,
	mockSectionedResultData,
	mockTestData,
	setLocaleForTests
} from '$lib/test-utils';

describe('TestResult', () => {
	it('should render test name with Submitted label', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(screen.getByText(/Submitted/)).toBeInTheDocument();
		expect(screen.getByText(new RegExp(mockTestData.name))).toBeInTheDocument();
	});

	it('should render score when marks are available', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(
			screen.getByText(`${mockResultData.marks_obtained}/${mockResultData.marks_maximum}`)
		).toBeInTheDocument();
		expect(screen.getByText('Your Score')).toBeInTheDocument();
	});

	it('should render correct/incorrect/unanswered rows', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Correct')).toBeInTheDocument();
		expect(screen.getByText('Incorrect')).toBeInTheDocument();
		expect(screen.getByText('Unanswered')).toBeInTheDocument();
	});

	it('should display zero-padded answer counts', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		const correct = String(mockResultData.correct_answer).padStart(2, '0');
		const incorrect = String(mockResultData.incorrect_answer).padStart(2, '0');
		expect(screen.getByText(correct)).toBeInTheDocument();
		expect(screen.getByText(incorrect)).toBeInTheDocument();
	});

	it('should not show score when marks are null', () => {
		const resultWithoutMarks = {
			...mockResultData,
			marks_obtained: null,
			marks_maximum: null
		};

		render(TestResult, {
			props: {
				resultData: resultWithoutMarks,
				testDetails: mockTestData
			}
		});

		expect(screen.queryByText('Your Score')).not.toBeInTheDocument();
	});

	it('should not render stats when resultData is null', () => {
		render(TestResult, {
			props: {
				resultData: null,
				testDetails: mockTestData
			}
		});

		expect(screen.queryByText('Correct')).not.toBeInTheDocument();
		expect(screen.queryByText('Unanswered')).not.toBeInTheDocument();
	});

	it('should show the display id from external attributes as the student id', () => {
		render(TestResult, {
			props: {
				resultData: {
					...mockResultData,
					external_identifier: '123456',
					external_attributes: { name: 'Asha', display_id: 'STU-1' }
				},
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Student ID: STU-1')).toBeInTheDocument();
		expect(screen.queryByText(/123456/)).not.toBeInTheDocument();
	});

	it('should fall back to the external identifier when no display id was sent', () => {
		render(TestResult, {
			props: {
				resultData: { ...mockResultData, external_identifier: '123456' },
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Student ID: 123456')).toBeInTheDocument();
	});

	it('should ignore a blank display id', () => {
		render(TestResult, {
			props: {
				resultData: {
					...mockResultData,
					external_identifier: '123456',
					external_attributes: { display_id: '  ' }
				},
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Student ID: 123456')).toBeInTheDocument();
	});

	it('should not show a student id for anonymous candidates', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(screen.queryByText(/Student ID:/)).not.toBeInTheDocument();
	});

	it('should display custom completion message when provided', () => {
		const testDetailsWithMessage = {
			...mockTestData,
			completion_message: '<p>Great job completing the <strong>assessment</strong>!</p>'
		};

		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: testDetailsWithMessage
			}
		});

		expect(
			screen.getAllByText(
				(_, node) => node?.textContent?.trim() === 'Great job completing the assessment!'
			).length
		).toBeGreaterThan(0);
	});

	it('should not display completion message when none provided', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: { ...mockTestData, completion_message: null }
			}
		});

		expect(
			screen.queryByText('Test completion message will be shown here.')
		).not.toBeInTheDocument();
	});
});

describe('TestResult - View Feedback button', () => {
	const withFeedback = { ...mockTestData, show_feedback_on_completion: true };

	it('should show View All Answers when show_feedback_on_completion is true', () => {
		render(TestResult, { props: { resultData: mockResultData, testDetails: withFeedback } });

		expect(screen.getByText('View All Answers')).toBeInTheDocument();
	});

	it('should NOT show View All Answers when show_feedback_on_completion is false', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: { ...mockTestData, show_feedback_on_completion: false }
			}
		});

		expect(screen.queryByText('View All Answers')).not.toBeInTheDocument();
	});

	it('should NOT show View All Answers when the setting is absent', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: { ...mockTestData, show_feedback_on_completion: undefined }
			}
		});

		expect(screen.queryByText('View All Answers')).not.toBeInTheDocument();
	});

	it('should call onViewFeedback when button is clicked', async () => {
		const onViewFeedback = vi.fn();

		render(TestResult, {
			props: { resultData: mockResultData, testDetails: withFeedback, onViewFeedback }
		});

		await fireEvent.click(screen.getByText('View All Answers'));

		expect(onViewFeedback).toHaveBeenCalledOnce();
	});

	it('should disable the button while the review is loading', async () => {
		let finish: () => void;
		const onViewFeedback = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));

		render(TestResult, {
			props: { resultData: mockResultData, testDetails: withFeedback, onViewFeedback }
		});

		fireEvent.click(screen.getByText('View All Answers'));

		await waitFor(() => {
			expect(screen.getByText('View All Answers').closest('button')).toBeDisabled();
		});

		finish!();

		await waitFor(() => {
			expect(screen.getByText('View All Answers').closest('button')).not.toBeDisabled();
		});
	});

	it('should show an error when the review fails to load and allow a retry', async () => {
		const onViewFeedback = vi
			.fn()
			.mockRejectedValueOnce(new Error('boom'))
			.mockResolvedValueOnce(undefined);

		render(TestResult, {
			props: { resultData: mockResultData, testDetails: withFeedback, onViewFeedback }
		});

		await fireEvent.click(screen.getByText('View All Answers'));

		await waitFor(() => {
			expect(
				screen.getByText('Failed to load your answers. Please try again.')
			).toBeInTheDocument();
		});
		expect(screen.getByRole('button', { name: 'View All Answers' })).not.toBeDisabled();

		await fireEvent.click(screen.getByText('View All Answers'));

		await waitFor(() => {
			expect(
				screen.queryByText('Failed to load your answers. Please try again.')
			).not.toBeInTheDocument();
		});
		expect(onViewFeedback).toHaveBeenCalledTimes(2);
	});
});

describe('TestResult - Partial credit', () => {
	it('shows the API partially correct count and leaves Correct untouched', () => {
		render(TestResult, {
			props: {
				resultData: { ...mockResultData, correct_answer: 4, partially_correct: 7 },
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Partially Correct')).toBeInTheDocument();
		expect(screen.getByText('07')).toBeInTheDocument();
		expect(screen.getByText('04')).toBeInTheDocument();
	});

	it('says nothing about partial credit when none was earned', () => {
		render(TestResult, {
			props: { resultData: mockResultData, testDetails: mockTestData }
		});

		expect(screen.queryByText('Partially Correct')).not.toBeInTheDocument();
	});

	it('sums mandatory and optional skips into Unanswered', () => {
		render(TestResult, {
			props: {
				resultData: {
					...mockResultData,
					correct_answer: 0,
					incorrect_answer: 0,
					mandatory_not_attempted: 3,
					optional_not_attempted: 4
				},
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('07')).toBeInTheDocument();
	});
});

describe('TestResult - Section summary', () => {
	it('renders one row per section from the result API', () => {
		render(TestResult, {
			props: { resultData: mockSectionedResultData, testDetails: mockTestData }
		});

		expect(screen.getByText('Section summary')).toBeInTheDocument();
		expect(screen.getByText('Physics')).toBeInTheDocument();
		expect(screen.getByText('Chemistry')).toBeInTheDocument();
		for (const heading of [
			'Marks',
			'Questions',
			'Attempted',
			'Incorrect',
			'Attempt Rate',
			'Accuracy'
		]) {
			expect(screen.getAllByText(heading).length).toBeGreaterThan(0);
		}
		expect(screen.getByText('4/8')).toBeInTheDocument();
		expect(screen.getByText('75%')).toBeInTheDocument();
		expect(screen.getByText('100%')).toBeInTheDocument();
	});

	it('needs no review payload to render the section table', () => {
		render(TestResult, {
			props: {
				resultData: mockSectionedResultData,
				testDetails: mockTestData,
				feedback: null
			}
		});

		expect(screen.getByText('Physics')).toBeInTheDocument();
	});

	it('shows the partial column when any section earned partial credit', () => {
		render(TestResult, {
			props: { resultData: mockSectionedResultData, testDetails: mockTestData }
		});

		// Once in the overall rows and once as a column heading.
		expect(screen.getAllByText('Partially Correct')).toHaveLength(2);
	});

	it('hides the partial column when no section earned partial credit', () => {
		const sections = mockSectionedResultData.sections!.map((s) => ({
			...s,
			partially_correct: 0
		}));

		render(TestResult, {
			props: {
				resultData: { ...mockSectionedResultData, partially_correct: 0, sections },
				testDetails: mockTestData
			}
		});

		expect(screen.queryByText('Partially Correct')).not.toBeInTheDocument();
	});

	it('hides the Marks column when no section has marks', () => {
		const sections = mockSectionedResultData.sections!.map((s) => ({
			...s,
			marks_obtained: null,
			marks_maximum: null
		}));

		render(TestResult, {
			props: {
				resultData: { ...mockSectionedResultData, sections },
				testDetails: mockTestData
			}
		});

		expect(screen.queryByRole('columnheader', { name: 'Marks' })).not.toBeInTheDocument();
	});

	it('shows a dash for accuracy when nothing was attempted in a section', () => {
		render(TestResult, {
			props: { resultData: mockSectionedResultData, testDetails: mockTestData }
		});

		const chemistryRow = screen.getByText('Chemistry').closest('tr')!;
		const cells = within(chemistryRow).getAllByRole('cell');
		expect(cells[cells.length - 1]).toHaveTextContent('--');
	});

	it('renders no section table for an unsectioned test', () => {
		render(TestResult, {
			props: { resultData: { ...mockResultData, sections: null }, testDetails: mockTestData }
		});

		expect(screen.queryByText('Section summary')).not.toBeInTheDocument();
	});
});

describe('support for localization', () => {
	it('should render result in Hindi', async () => {
		await setLocaleForTests('hi-IN');

		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: { ...mockTestData, completion_message: null }
			}
		});

		await waitFor(() => {
			expect(screen.getByText(/जमा किया/)).toBeInTheDocument();
			expect(screen.getByText('सही')).toBeInTheDocument();
			expect(screen.getByText('गलत')).toBeInTheDocument();
			expect(screen.getByText('अनुत्तरित')).toBeInTheDocument();
		});
	});

	it('should render Test in English', async () => {
		await setLocaleForTests('en-US');

		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: { ...mockTestData, completion_message: null }
			}
		});

		await waitFor(() => {
			expect(screen.getByText(/Submitted/)).toBeInTheDocument();
			expect(screen.getByText('Correct')).toBeInTheDocument();
			expect(screen.getByText('Incorrect')).toBeInTheDocument();
			expect(screen.getByText('Unanswered')).toBeInTheDocument();
			expect(screen.getByText('Your Score')).toBeInTheDocument();
		});
	});
});

describe('Certificate download', () => {
	it('should show download button when certificate URL is available', () => {
		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		expect(screen.getByText('Download Certificate')).toBeInTheDocument();
	});

	it('should not show download button when certificate URL is not available', () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(screen.queryByText('Download Certificate')).not.toBeInTheDocument();
	});
});

describe('handleDownloadCertificate', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn());
		vi.stubGlobal('URL', {
			createObjectURL: vi.fn(() => 'blob:mock-url'),
			revokeObjectURL: vi.fn()
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('should not call fetch when certificate_download_url is missing', async () => {
		render(TestResult, {
			props: {
				resultData: mockResultData,
				testDetails: mockTestData
			}
		});

		expect(fetch).not.toHaveBeenCalled();
	});

	it('should call fetch with correct URL, method, and body on click', async () => {
		const mockBlob = new Blob(['pdf-content'], { type: 'application/pdf' });
		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => Promise.resolve(mockBlob)
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		await fireEvent.click(screen.getByText('Download Certificate'));

		expect(fetch).toHaveBeenCalledWith('/api/download-certificate', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				certificate_download_url: mockResultDataWithCertificate.certificate_download_url
			})
		});
	});

	it('should show spinner and "Preparing..." text while downloading', async () => {
		let resolveBlob: (blob: Blob) => void;
		const blobPromise = new Promise<Blob>((resolve) => {
			resolveBlob = resolve;
		});

		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => blobPromise
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(screen.getByText('Preparing...')).toBeInTheDocument();
		});

		resolveBlob!(new Blob());
	});

	it('should disable the button while downloading', async () => {
		let resolveBlob: (blob: Blob) => void;
		const blobPromise = new Promise<Blob>((resolve) => {
			resolveBlob = resolve;
		});

		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => blobPromise
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(screen.getByRole('button', { name: /Preparing/i })).toBeDisabled();
		});

		resolveBlob!(new Blob());
	});

	it('should create and click an anchor element with the correct filename', async () => {
		const mockBlob = new Blob(['content']);
		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => Promise.resolve(mockBlob)
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		const mockAnchor = { href: '', download: '', click: vi.fn() };
		const origCreateElement = document.createElement.bind(document);
		vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
			if (tag === 'a') return mockAnchor as unknown as HTMLElement;
			return origCreateElement(tag);
		});
		vi.spyOn(document.body, 'appendChild').mockReturnValue(mockAnchor as unknown as Node);
		vi.spyOn(document.body, 'removeChild').mockReturnValue(mockAnchor as unknown as Node);

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(mockAnchor.click).toHaveBeenCalled();
			expect(mockAnchor.href).toBe('blob:mock-url');
			expect(mockAnchor.download).toBe(`certificate-${mockTestData.name.replace(/\s+/g, '-')}.png`);
		});
	});

	it('should revoke the object URL after download completes', async () => {
		const mockBlob = new Blob(['content']);
		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => Promise.resolve(mockBlob)
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		const mockAnchorRevoke = { href: '', download: '', click: vi.fn() };
		const origCreateElement2 = document.createElement.bind(document);
		vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
			if (tag === 'a') return mockAnchorRevoke as unknown as HTMLElement;
			return origCreateElement2(tag);
		});
		vi.spyOn(document.body, 'appendChild').mockReturnValue(mockAnchorRevoke as unknown as Node);
		vi.spyOn(document.body, 'removeChild').mockReturnValue(mockAnchorRevoke as unknown as Node);

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
		});
	});

	it('should show error message when response is not ok', async () => {
		vi.mocked(fetch).mockResolvedValue({
			ok: false,
			blob: vi.fn()
		} as unknown as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(
				screen.getByText('Failed to download certificate. Please try again.')
			).toBeInTheDocument();
		});
	});

	it('should show error message when fetch throws a network error', async () => {
		vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(
				screen.getByText('Failed to download certificate. Please try again.')
			).toBeInTheDocument();
		});
	});

	it('should re-enable the button and restore label after a successful download', async () => {
		const mockBlob = new Blob(['content']);
		vi.mocked(fetch).mockResolvedValue({
			ok: true,
			blob: () => Promise.resolve(mockBlob)
		} as Response);

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		const mockAnchorRestore = { href: '', download: '', click: vi.fn() };
		const origCreateElement3 = document.createElement.bind(document);
		vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
			if (tag === 'a') return mockAnchorRestore as unknown as HTMLElement;
			return origCreateElement3(tag);
		});
		vi.spyOn(document.body, 'appendChild').mockReturnValue(mockAnchorRestore as unknown as Node);
		vi.spyOn(document.body, 'removeChild').mockReturnValue(mockAnchorRestore as unknown as Node);

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(screen.getByText('Download Certificate')).toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'Download Certificate' })).not.toBeDisabled();
		});
	});

	it('should re-enable the button and show error after a failed download', async () => {
		vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

		render(TestResult, {
			props: {
				resultData: mockResultDataWithCertificate,
				testDetails: mockTestData
			}
		});

		await fireEvent.click(screen.getByText('Download Certificate'));

		await waitFor(() => {
			expect(
				screen.getByText('Failed to download certificate. Please try again.')
			).toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'Download Certificate' })).not.toBeDisabled();
		});
	});
});

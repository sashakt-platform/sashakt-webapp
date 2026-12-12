import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Layout from './+layout.svelte';

const pageState = vi.hoisted(() => ({
	page: { data: {} as Record<string, unknown>, form: null }
}));

vi.mock('$app/state', () => pageState);

const children = createRawSnippet(() => ({ render: () => '<div>content</div>' }));
const themeStyleEl = () => document.head.querySelector('style#org-theme');

describe('root layout theme', () => {
	afterEach(() => {
		cleanup();
		pageState.page.data = {};
	});

	it('applies the theme of the test being taken', () => {
		pageState.page.data = { testData: { theme: { '--primary': '175 77% 26%' } } };

		render(Layout, { children });

		expect(themeStyleEl()?.textContent).toBe(':root{--primary:175 77% 26%;}');
	});

	it('keeps default colors when the test has no theme', () => {
		pageState.page.data = { testData: { theme: {} } };

		render(Layout, { children });

		expect(themeStyleEl()).toBeNull();
	});

	it('keeps default colors outside a test', () => {
		render(Layout, { children });

		expect(themeStyleEl()).toBeNull();
	});
});

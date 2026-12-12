import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import ThemeStyle from './ThemeStyle.svelte';

const themeStyleEl = () => document.head.querySelector('style#org-theme');

describe('ThemeStyle', () => {
	afterEach(() => cleanup());

	it('injects a :root style with the theme tokens', () => {
		render(ThemeStyle, { tokens: { '--primary': '175 77% 26%' } });
		expect(themeStyleEl()?.textContent).toBe(':root{--primary:175 77% 26%;}');
	});

	it('renders nothing for an empty theme', () => {
		render(ThemeStyle, { tokens: {} });
		expect(themeStyleEl()).toBeNull();
	});

	it('renders nothing when tokens are missing', () => {
		render(ThemeStyle, { tokens: undefined });
		expect(themeStyleEl()).toBeNull();
	});

	it('does not inject markup from invalid values', () => {
		render(ThemeStyle, {
			tokens: { '--primary': '1 1% 1%;}</style><script id="pwned"></script>' }
		});
		expect(themeStyleEl()).toBeNull();
		expect(document.getElementById('pwned')).toBeNull();
	});
});

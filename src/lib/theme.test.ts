import { describe, expect, it } from 'vitest';
import { themeDeclarations, themeStyle } from './theme';

describe('themeStyle', () => {
	it('returns an empty string for missing or empty tokens', () => {
		expect(themeStyle(undefined)).toBe('');
		expect(themeStyle(null)).toBe('');
		expect(themeStyle({})).toBe('');
	});

	it('builds a :root rule from valid tokens', () => {
		expect(themeStyle({ '--primary': '175 77% 26%', '--primary-foreground': '0 0% 100%' })).toBe(
			':root{--primary:175 77% 26%;--primary-foreground:0 0% 100%;}'
		);
	});

	it('accepts decimal components', () => {
		expect(themeStyle({ '--accent': '175.5 52.25% 96%' })).toBe(
			':root{--accent:175.5 52.25% 96%;}'
		);
	});

	it('drops tokens that are not on the allow-list', () => {
		expect(themeStyle({ '--primary': '175 77% 26%', '--background': '0 0% 0%' })).toBe(
			':root{--primary:175 77% 26%;}'
		);
	});

	it('drops values that are not HSL triplets', () => {
		expect(
			themeStyle({
				'--primary': 'red;}</style><script>alert(1)</script>',
				'--ring': '#0F766E',
				'--accent': '175 52% 96%; color: red',
				'--secondary': '175 67% 90%'
			})
		).toBe(':root{--secondary:175 67% 90%;}');
	});

	it('returns an empty string when every token is rejected', () => {
		expect(themeStyle({ '--primary': 'url(evil)' })).toBe('');
	});

	it('ignores non-string values', () => {
		expect(themeStyle({ '--primary': 42 as unknown as string })).toBe('');
	});
});

describe('themeDeclarations', () => {
	it('returns only the declarations for use in an inline style', () => {
		expect(themeDeclarations({ '--primary': '175 77% 26%', '--background': '0 0% 0%' })).toBe(
			'--primary:175 77% 26%;'
		);
	});

	it('returns an empty string for missing tokens', () => {
		expect(themeDeclarations(undefined)).toBe('');
	});
});

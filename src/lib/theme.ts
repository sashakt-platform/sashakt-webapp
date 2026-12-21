export type ThemeTokens = Record<string, string>;

export const THEME_TOKEN_NAMES = [
	'--primary',
	'--primary-foreground',
	'--ring',
	'--secondary',
	'--secondary-foreground',
	'--accent',
	'--accent-foreground',
	'--brand-primary',
	'--brand-dark',
	'--brand-light',
	'--brand-subtle',
	'--sidebar-background',
	'--sidebar-foreground',
	'--sidebar-primary',
	'--sidebar-primary-foreground',
	'--sidebar-accent',
	'--sidebar-accent-foreground',
	'--sidebar-border',
	'--sidebar-ring'
] as const;

const ALLOWED_TOKENS = new Set<string>(THEME_TOKEN_NAMES);

// "H S% L%" as used by hsl(var(--token) / <alpha-value>) in tailwind.config.ts
const HSL_TRIPLET = /^\d{1,3}(\.\d+)? \d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/;

export function themeDeclarations(tokens: ThemeTokens | null | undefined): string {
	if (!tokens || typeof tokens !== 'object') return '';
	return Object.entries(tokens)
		.filter(
			([name, value]) =>
				ALLOWED_TOKENS.has(name) && typeof value === 'string' && HSL_TRIPLET.test(value)
		)
		.map(([name, value]) => `${name}:${value};`)
		.join('');
}

export function themeStyle(tokens: ThemeTokens | null | undefined): string {
	const declarations = themeDeclarations(tokens);
	return declarations ? `:root{${declarations}}` : '';
}

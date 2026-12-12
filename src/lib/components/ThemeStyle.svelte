<script lang="ts">
	import { themeStyle, type ThemeTokens } from '$lib/theme';

	let { tokens }: { tokens: ThemeTokens | null | undefined } = $props();

	const css = $derived(themeStyle(tokens));
</script>

<svelte:head>
	{#if css}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html `<style id="org-theme">${css}</style>`}
	{/if}
</svelte:head>

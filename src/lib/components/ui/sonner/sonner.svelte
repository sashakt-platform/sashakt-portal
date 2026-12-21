<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import InfoIcon from '@lucide/svelte/icons/info';
	import Loader2Icon from '@lucide/svelte/icons/loader-2';
	import OctagonXIcon from '@lucide/svelte/icons/octagon-x';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';

	import { Toaster as Sonner, type ToasterProps as SonnerProps } from 'svelte-sonner';
	import { mode } from 'mode-watcher';

	let { ...restProps }: SonnerProps = $props();
</script>

<Sonner
	theme={mode.current}
	class="toaster group"
	style="--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border); --success-bg: hsl(var(--success-bold)); --success-border: color-mix(in srgb, hsl(var(--success-bold)) 90%, black); --success-text: white; --error-bg: hsl(var(--error-bold)); --error-border: color-mix(in srgb, hsl(var(--error-bold)) 90%, black); --error-text: white; --warning-bg: hsl(var(--warning-bold)); --warning-border: color-mix(in srgb, hsl(var(--warning-bold)) 90%, black); --warning-text: white;"
	{...restProps}
	>{#snippet loadingIcon()}
		<Loader2Icon class="size-4 animate-spin" />
	{/snippet}
	{#snippet successIcon()}
		<CircleCheckIcon class="size-4" />
	{/snippet}
	{#snippet errorIcon()}
		<OctagonXIcon class="size-4" />
	{/snippet}
	{#snippet infoIcon()}
		<InfoIcon class="size-4" />
	{/snippet}
	{#snippet warningIcon()}
		<TriangleAlertIcon class="size-4" />
	{/snippet}
</Sonner>

<style>
	:global([data-sonner-toaster][data-x-position='center']) {
		left: calc(50% + var(--sidebar-width, 16rem) / 2) !important;
	}
</style>

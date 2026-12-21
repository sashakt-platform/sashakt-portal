<script lang="ts">
	import {
		HEX_COLOR,
		SASHAKT_PRIMARY_HEX,
		themeDeclarations,
		type ThemeOverrideKey,
		type ThemePreview
	} from '$lib/theme';
	import type { OrganizationSettings } from '../schema';

	type ColorKey = 'primary' | ThemeOverrideKey;

	let {
		settings = $bindable(),
		previewUrl = '/api/organization/theme-preview',
		debounceMs = 300
	}: {
		settings: OrganizationSettings;
		previewUrl?: string;
		debounceMs?: number;
	} = $props();

	const overrides: { key: ThemeOverrideKey; label: string; description: string }[] = [
		{
			key: 'secondary',
			label: 'Secondary',
			description: 'Light tint for secondary buttons and chips'
		},
		{
			key: 'accent',
			label: 'Accent',
			description: 'Very light tint for hover and selected rows'
		},
		{
			key: 'dark',
			label: 'Dark',
			description: 'Deep shade for the sidebar and text on light tints'
		}
	];

	let isCustom = $derived(settings.theme.mode === 'custom');
	let preview = $state<ThemePreview | null>(null);
	let previewFailed = $state(false);
	let showAdvanced = $state(overrides.some(({ key }) => settings.theme.value[key] !== null));

	const isValidColor = (value: string | null) => value === null || HEX_COLOR.test(value);

	function setColor(key: ColorKey, raw: string) {
		const value = raw.trim();
		settings.theme.value[key] = value === '' ? null : value;
	}

	function useCustom() {
		settings.theme.mode = 'custom';
		if (settings.theme.value.primary === null) {
			settings.theme.value.primary = SASHAKT_PRIMARY_HEX;
		}
	}

	function swatchValue(key: ColorKey): string {
		const value = settings.theme.value[key];
		if (value !== null && HEX_COLOR.test(value)) return value;
		if (key !== 'primary' && preview) return preview.generated[key];
		return SASHAKT_PRIMARY_HEX;
	}

	$effect(() => {
		if (!isCustom) {
			preview = null;
			previewFailed = false;
			return;
		}
		const { primary, secondary, accent, dark } = settings.theme.value;
		const body = { primary, secondary, accent, dark };
		if (primary === null || !Object.values(body).every(isValidColor)) return;

		const controller = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const res = await fetch(previewUrl, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body),
					signal: controller.signal
				});
				if (!res.ok) {
					previewFailed = true;
					return;
				}
				preview = await res.json();
				previewFailed = false;
			} catch {
				if (!controller.signal.aborted) previewFailed = true;
			}
		}, debounceMs);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});
</script>

{#snippet colorField(key: ColorKey, label: string, placeholder: string)}
	{@const value = settings.theme.value[key]}
	{@const invalid = !isValidColor(value)}
	<div class="flex items-center gap-3">
		<input
			type="color"
			aria-label={`${label} color picker`}
			class="border-input bg-card h-9 w-12 shrink-0 cursor-pointer rounded-md border p-1"
			value={swatchValue(key)}
			oninput={(e) => setColor(key, e.currentTarget.value.toUpperCase())}
		/>
		<input
			type="text"
			aria-label={`${label} hex value`}
			aria-invalid={invalid}
			maxlength={7}
			{placeholder}
			class={[
				'border-input focus:border-ring focus:ring-ring/50 bg-card h-9 w-32 rounded-[10px] border px-3 font-mono text-sm uppercase shadow-xs outline-none focus:ring-[3px]',
				invalid && 'border-destructive'
			]}
			value={value ?? ''}
			oninput={(e) => setColor(key, e.currentTarget.value)}
		/>
	</div>
	{#if invalid}
		<p class="text-destructive mt-1 text-xs">Use a hex color like #4F46E5</p>
	{/if}
{/snippet}

<section class="border-border bg-card rounded-2xl border shadow-sm">
	<header class="flex items-start justify-between gap-6 px-8 pt-7 pb-6">
		<div class="max-w-xl min-w-0">
			<h3 class="text-foreground text-xl font-semibold">Theme</h3>
			<p class="text-muted-foreground mt-2 text-sm">
				Use your organisation's colors across the admin portal and the test page
			</p>
		</div>
		<div class="bg-muted flex h-[41px] w-[176px] shrink-0 items-center rounded-[10px] p-1">
			<button
				type="button"
				class={[
					'h-full flex-1 rounded-lg text-sm transition-colors',
					!isCustom
						? 'bg-background text-primary font-semibold shadow-sm'
						: 'text-muted-foreground font-medium'
				]}
				onclick={() => (settings.theme.mode = 'default')}
			>
				Default
			</button>
			<button
				type="button"
				class={[
					'h-full flex-1 rounded-lg text-sm transition-colors',
					isCustom
						? 'bg-background text-primary font-semibold shadow-sm'
						: 'text-muted-foreground font-medium'
				]}
				onclick={useCustom}
			>
				Custom
			</button>
		</div>
	</header>
	<hr class="border-border mx-8" />
	<div class="px-8 py-7">
		{#if !isCustom}
			<p class="text-muted-foreground text-sm">
				Sashakt colors will be used for this organization.
			</p>
		{:else}
			<div class="flex flex-col gap-6">
				<div>
					<p class="text-foreground mb-2 text-sm font-medium">Brand color</p>
					{@render colorField('primary', 'Brand', SASHAKT_PRIMARY_HEX)}
				</div>

				<div>
					<button
						type="button"
						class="text-primary text-sm font-medium"
						aria-expanded={showAdvanced}
						onclick={() => (showAdvanced = !showAdvanced)}
					>
						{showAdvanced ? 'Hide' : 'Show'} advanced colors
					</button>
					{#if showAdvanced}
						<p class="text-muted-foreground mt-2 text-sm">
							These shades are generated from your brand color. Set one only if your brand guide
							needs an exact color.
						</p>
						<div class="divide-border mt-3 flex flex-col divide-y">
							{#each overrides as override (override.key)}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3">
									<div class="min-w-0">
										<p class="text-foreground text-sm font-medium">{override.label}</p>
										<p class="text-muted-foreground text-xs">{override.description}</p>
									</div>
									<div class="flex items-center gap-2">
										<div>
											{@render colorField(
												override.key,
												override.label,
												preview?.generated[override.key] ?? 'Generated'
											)}
										</div>
										{#if settings.theme.value[override.key] !== null}
											<button
												type="button"
												class="text-muted-foreground hover:text-foreground text-xs"
												onclick={() => setColor(override.key, '')}
											>
												Reset to generated
											</button>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>

				<div>
					<p class="text-foreground mb-2 text-sm font-medium">Preview</p>
					{#if previewFailed}
						<p class="text-muted-foreground text-sm">Preview is not available right now.</p>
					{:else}
						<div
							data-testid="theme-preview"
							class="border-border flex overflow-hidden rounded-xl border"
							style={themeDeclarations(preview?.tokens)}
						>
							<div class="bg-sidebar text-sidebar-foreground flex w-36 flex-col gap-1 p-3 text-xs">
								<span class="mb-2 font-semibold">Sidebar</span>
								<span class="bg-sidebar-accent text-sidebar-accent-foreground rounded px-2 py-1"
									>Active item</span
								>
								<span class="px-2 py-1">Menu item</span>
							</div>
							<div class="bg-background flex flex-1 flex-col gap-3 p-4">
								<div class="flex flex-wrap items-center gap-2">
									<span
										class="bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm font-medium"
										>Primary button</span
									>
									<span
										class="bg-secondary text-secondary-foreground rounded-md px-3 py-1.5 text-sm"
										>Secondary</span
									>
								</div>
								<span class="bg-accent text-accent-foreground rounded-md px-3 py-2 text-sm"
									>Selected row</span
								>
								<span class="text-primary text-sm font-medium underline">A link in your color</span>
							</div>
						</div>
					{/if}
					{#if preview?.warnings.length}
						<ul class="mt-3 flex flex-col gap-1" aria-label="Color warnings">
							{#each preview.warnings as warning (warning.code)}
								<li class="text-warning text-sm">{warning.message}</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</section>

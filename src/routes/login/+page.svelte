<script lang="ts">
	import * as Card from '$lib/components/ui/card/index.js';
	import { getFlash } from 'sveltekit-flash-message';
	import type { PageData } from './$types.js';
	import ThemeStyle from '$lib/components/ThemeStyle.svelte';
	import LoginForm from './LoginForm.svelte';
	import { toast } from 'svelte-sonner';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Toaster } from '$lib/components/ui/sonner/index.js';

	let { data }: { data: PageData } = $props();

	const flash = getFlash(page);
	$effect(() => {
		if (!$flash) return;

		toast[$flash.type === 'error' ? 'error' : 'success']($flash.message);

		page.data.flash = null;
	});
</script>

<div>
	<Toaster richColors />
</div>
<ThemeStyle tokens={data.organizationData?.theme} />

<div class="bg-accent flex h-screen items-center justify-center">
	<div class="w-full max-w-md px-4">
		<div class="mb-4 text-center">
			{#if data.organizationData?.logo}
				<img
					src={data.organizationData.logo}
					alt={data.organizationData?.name}
					class="mx-auto mb-3 h-14 w-auto object-contain"
					loading="eager"
				/>
			{:else}
				<h1 class="text-primary w-full pb-4 text-3xl font-extrabold tracking-tighter">SASHAKT</h1>
			{/if}
		</div>

		<Card.Root class="w-full shadow-xl">
			<Card.Header class="space-y-3 pb-6 text-center">
				<Card.Title class="text-3xl font-bold">Login to Sashakt</Card.Title>
				<Card.Description>Please enter your email and password to login</Card.Description>
			</Card.Header>
			<Card.Content class="px-8 pb-8">
				<LoginForm data={{ form: data.loginForm }} />
				<div class="mt-4 text-right">
					<a
						href={resolve(
							data.organizationData?.shortcode
								? `/forgot-password?organization=${data.organizationData?.shortcode}`
								: '/forgot-password'
						)}
						class="hover:text-primary text-muted-foreground text-sm hover:underline focus:outline-none"
					>
						Forgot your password?
					</a>
				</div>
			</Card.Content>
		</Card.Root>
	</div>
</div>

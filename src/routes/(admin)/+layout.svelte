<script lang="ts">
	import * as Sidebar from '$lib/components/ui/sidebar/index.js';
	import AppSidebar from '$lib/components/app-sidebar.svelte';
	import ThemeStyle from '$lib/components/ThemeStyle.svelte';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { setContext } from 'svelte';
	import { NOMENCLATURE_CONTEXT_KEY, resolveAll } from '$lib/nomenclature';

	import { getFlash } from 'sveltekit-flash-message';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';

	let { children, data } = $props();

	const resolvedNomenclature = $derived(resolveAll(data.platformNomenclature));
	setContext(NOMENCLATURE_CONTEXT_KEY, () => resolvedNomenclature);

	const flash = getFlash(page);
	$effect(() => {
		if (!$flash) return;
		$flash.type === 'error' ? toast.error($flash.message) : toast.success($flash.message);
	});
</script>

<ThemeStyle tokens={data.theme} />

<Sidebar.Provider>
	<AppSidebar {data} />
	<Sidebar.Trigger
		class="text-primary border-border bg-card hover:bg-background fixed top-1/2 left-0 z-20 hidden size-9 -translate-y-1/2 rounded-r-md border border-l-0 shadow-sm peer-data-[state=collapsed]:flex"
	/>
	<main class="flex h-screen w-full flex-col overflow-x-hidden">
		<div class="flex-1 overflow-y-auto">
			<Toaster richColors position="bottom-center" />
			{@render children?.()}
		</div>
	</main>
</Sidebar.Provider>

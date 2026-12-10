<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Button from '$lib/components/ui/button/button.svelte';
	import Primary from './Primary.svelte';
	import QuestionList from './QuestionList.svelte';
	import Configuration from './Configuration.svelte';

	import { superForm, type Infer, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import {
		getQuestionSetMandatoryLimitError,
		testSchema,
		type FormSchema
	} from './schema';
	import type { Filter } from '$lib/types/filters';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		applyOrgSettingsToNewTestForm,
		type OrgSettingsPayload
	} from '$lib/utils/organizationSettings';
	import { useTerms } from '$lib/nomenclature';

	const term = useTerms();

	const typeOfScreen = { primary: 1, questions: 2, configuration: 3 };

	const SCREEN_PARAM: Record<number, string> = {
		[typeOfScreen.primary]: 'primary',
		[typeOfScreen.questions]: 'questions',
		[typeOfScreen.configuration]: 'configuration'
	};
	const PARAM_SCREEN: Record<string, number> = {
		primary: typeOfScreen.primary,
		questions: typeOfScreen.questions,
		configuration: typeOfScreen.configuration
	};

	let {
		data
	}: {
		data: {
			form: SuperValidated<Infer<FormSchema>>;
			user: any;
			test_taker_url: string;
			testData: Partial<Infer<FormSchema>> | null;
			orgSettings: OrgSettingsPayload | null;
			templates: any;
			templateParams: any;
			convertTemplate: boolean;
			questions: any;
			selectedQuestions: any;
			questionParams: any;
			isTestLocked?: boolean;
		};
	} = $props();

	const testData: Partial<Infer<FormSchema>> | null = data?.testData || null;
	const isEditing = $derived(!!testData);
	const convertTemplate = $derived(data.convertTemplate);
	let selectedTemplateId = $state<string | null>(null);

	let testLocked = $state(data.isTestLocked ?? false);

	function getInitialScreen(): number {
		const requested = PARAM_SCREEN[page.url.searchParams.get('step') ?? ''];
		if (requested) return requested;
		
		if (data.convertTemplate && testData) return typeOfScreen.questions;
		return typeOfScreen.primary;
	}
	let currentScreen: number = $state(getInitialScreen());

	const {
		form: formData,
		enhance,
		submit
	} = superForm(testData || data.form, {
		applyAction: 'never',
		resetForm: false,
		validators: zod4Client(testSchema),
		dataType: 'json',
		onSubmit({ jsonData }) {
			if ($formData.template_id) {
				$formData.template_id = String($formData.template_id);
			}
			if ($formData.is_template) {
				$formData.link = null;
			}
			// question_revisions (and each section's question_revisions) are display-only
			// mirrors with full question objects; uploading them on every step can exceed
			// the server's request body limit for large tests. The server only needs ids,
			// plus is_mandatory per section question for the mandatory-limit check.
			jsonData({
				...$formData,
				question_revisions: [],
				question_sets: ($formData.question_sets ?? []).map((questionSet) => ({
					...questionSet,
					question_revisions: (questionSet.question_revisions ?? []).map((question) => ({
						id: question.id,
						is_mandatory: question.is_mandatory
					}))
				}))
			});
		},
		onUpdate({ form }) {
			// Restore the display-only previews that weren't sent, so the returned form
			// doesn't clear them.
			form.data.question_revisions = $formData.question_revisions;
			form.data.question_sets = $formData.question_sets;
		},
		onUpdated({ form }) {
			if (!form.valid) return;
			if (currentScreen === typeOfScreen.primary) {
				const redirectId = (form.message as { redirectId?: number } | undefined)?.redirectId;
				const path = redirectId
					? page.url.pathname.replace(/\/[^/]+$/, `/${redirectId}`)
					: page.url.pathname;
				setScreen(typeOfScreen.questions, { path, invalidateAll: true });
			} else if (currentScreen === typeOfScreen.questions) {
				setScreen(typeOfScreen.configuration);
			}
		}
	});

	const isSectionedTest = $derived(($formData.question_sets?.length ?? 0) > 0);
	const questionSetMandatoryLimitError = $derived(
		getQuestionSetMandatoryLimitError($formData.question_sets)
	);
	const totalQuestionCount = $derived(
		isSectionedTest
			? ($formData.question_sets || []).reduce(
					(total, questionSet) =>
						total +
						(questionSet.question_revisions?.length ||
							questionSet.question_revision_ids?.length ||
							0),
					0
				)
			: $formData.question_revision_ids.length
	);

	// Fields that need reshaping between the backend response and the form
	// schema (e.g. `states` -> `state_ids`); every other schema field is copied
	// through as-is below, since the backend already returns them under the
	// same names (see testData.is_template/template_id/link in +page.server.ts).
	const RELATIONAL_FIELD_KEYS = new Set([
		'state_ids',
		'district_ids',
		'tag_ids',
		'tag_type_ids',
		'question_revision_ids',
		'question_revisions',
		'random_tag_count',
		'question_sets'
	]);

	function populateFormFromTestData(td: typeof testData) {
		if (!td) return;
		for (const key of Object.keys(testSchema.shape)) {
			if (RELATIONAL_FIELD_KEYS.has(key)) continue;
			if (key in (td as any)) {
				($formData as any)[key] = (td as any)[key];
			}
		}
		$formData.state_ids =
			td?.states?.map((state: Filter) => ({
				id: String(state.id),
				name: state.name
			})) || [];
		$formData.district_ids =
			td?.districts?.map((district: Filter) => ({
				id: String(district.id),
				name: district.name
			})) || [];
		$formData.tag_ids =
			td?.tags?.map((tag: Filter) => ({
				id: String(tag.id),
				name: tag.name
			})) || [];
		const tagTypeMap = new Map<string, { id: string; name: string }>();
		(td?.tags as any[])?.forEach((tag: any) => {
			if (tag?.tag_type?.id) {
				tagTypeMap.set(String(tag.tag_type.id), {
					id: String(tag.tag_type.id),
					name: tag.tag_type.name
				});
			}
		});
		$formData.tag_type_ids = Array.from(tagTypeMap.values());
		$formData.question_revision_ids =
			td?.question_revisions?.map((q: { id: number }) => q.id) || [];
		$formData.question_revisions = td?.question_revisions || [];
		$formData.random_tag_count =
			(
				td?.random_tag_counts as
					| Array<{ tag: { id: string; name: string; tag_type?: { name: string } }; count: number }>
					| undefined
			)?.map((t) => ({
				id: String(t.tag.id),
				name: t.tag.name + (t.tag.tag_type?.name ? `- (${t.tag.tag_type?.name})` : ''),
				count: t.count
			})) || [];

		$formData.question_sets =
			td?.question_sets?.map(
				(questionSet: {
					id?: number | null;
					title: string;
					description?: string | null;
					max_questions_allowed_to_attempt: number;
					display_order: number;
					marking_scheme?: Infer<FormSchema>['marking_scheme'] | null;
					question_revision_ids?: number[];
					question_revisions?: Array<{
						id: number;
						question_text: string;
						tags?: Array<{ name: string }>;
					}>;
				}) => ({
					id: questionSet.id ?? null,
					title: questionSet.title,
					description: questionSet.description ?? null,
					max_questions_allowed_to_attempt: questionSet.max_questions_allowed_to_attempt,
					display_order: questionSet.display_order,
					marking_scheme: questionSet.marking_scheme ?? null,
					question_revision_ids:
						(questionSet.question_revision_ids?.length
							? questionSet.question_revision_ids
							: null) ||
						questionSet.question_revisions?.map((question) => question.id) ||
						[],
					question_revisions: questionSet.question_revisions || []
				})
			) || [];
	}

	populateFormFromTestData(testData);

	// Prefill new (non-template, non-convert) tests with org settings defaults.
	if (!testData && !data.convertTemplate && data.orgSettings) {
		applyOrgSettingsToNewTestForm($formData, data.orgSettings);
	}

	$effect(() => {
		if (data.convertTemplate && data.testData) {
			populateFormFromTestData(data.testData as typeof testData);
		}
	});

	const pageTitle = $derived.by(() => {
		if ($formData.is_template) {
			return isEditing ? `Edit ${term('test_template')}` : `Create ${term('test_template')}`;
		}
		return isEditing ? `Edit ${term('test')}` : `Create ${term('test')}`;
	});

	const nextStepIntent = $derived.by(() => {
		if (convertTemplate) return null;
		if (currentScreen === typeOfScreen.primary) return 'primary';
		if (testLocked) return null;
		if (currentScreen === typeOfScreen.questions) return 'questions';
		return null;
	});

	const nextButtonLabel = $derived.by(() => {
		if (currentScreen === typeOfScreen.configuration) return testLocked ? 'Cancel' : 'Save';
		if (currentScreen === typeOfScreen.questions && testLocked) return 'Next';
		if (currentScreen === typeOfScreen.primary && !convertTemplate) return 'Save & Continue';
		if (currentScreen === typeOfScreen.questions && !convertTemplate) return 'Save & Continue';
		return 'Next';
	});

	const isNextDisabled = $derived(
		(currentScreen === typeOfScreen.primary && convertTemplate && !selectedTemplateId) ||
			(currentScreen === typeOfScreen.primary &&
				!convertTemplate &&
				($formData.name ?? '').trim() === '') ||
			(!testLocked &&
				currentScreen === typeOfScreen.questions &&
				!isSectionedTest &&
				($formData.question_revision_ids?.length ?? 0) === 0 &&
				($formData.random_tag_count?.length ?? 0) > 0 &&
				($formData.random_tag_count ?? []).some((t) => !t.count)) ||
			(!testLocked &&
				currentScreen === typeOfScreen.configuration &&
				$formData.random_questions &&
				($formData.no_of_random_questions ?? 0) <= 0) ||
			(!testLocked &&
				currentScreen === typeOfScreen.configuration &&
				($formData.no_of_random_questions ?? 0) > totalQuestionCount) ||
			(!testLocked &&
				currentScreen === typeOfScreen.configuration && Boolean(questionSetMandatoryLimitError))
	);

	function setScreen(target: number, options: { path?: string; invalidateAll?: boolean } = {}) {
		currentScreen = target;
		const url = new URL(options.path ?? page.url.pathname, page.url.origin);
		if (!options.path) url.search = page.url.search;
		url.searchParams.set('step', SCREEN_PARAM[target]);
		goto(`${url.pathname}?${url.searchParams}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true,
			invalidateAll: options.invalidateAll ?? false
		});
	}

	// Drop template_id so the load function re-fetches the template list
	// (it's only fetched when no template_id is present).
	function goToScreen(target: number) {
		if (
			target === typeOfScreen.primary &&
			convertTemplate &&
			currentScreen !== typeOfScreen.primary
		) {
			currentScreen = target;
			goto(page.url.pathname, { invalidateAll: true });
			return;
		}
		if (convertTemplate) {
			currentScreen = target;
			return;
		}
		setScreen(target);
	}

	function handlePrevious() {
		if (currentScreen > typeOfScreen.primary) {
			if (currentScreen === typeOfScreen.questions) {
				$formData.random_tag_count = ($formData.random_tag_count ?? []).filter(
					(t) => t.count !== undefined
				);
			}
			goToScreen(currentScreen - 1);
		}
	}

	function handleCancel() {
		goto(new URL('./', page.url).href);
	}

	function handleNext() {
		if (currentScreen === typeOfScreen.primary && convertTemplate) {
			setScreen(typeOfScreen.questions, {
				path: `${page.url.pathname}?template_id=${selectedTemplateId}`,
				invalidateAll: true
			});
			return;
		}
		if (currentScreen === typeOfScreen.primary) {
			return;
		}
		
		if (currentScreen === typeOfScreen.questions && testLocked) {
			setScreen(typeOfScreen.configuration);
			return;
		}
		if (currentScreen === typeOfScreen.questions && !convertTemplate) {
			return;
		}
		if (currentScreen === typeOfScreen.configuration) {
			if (testLocked) {
				handleCancel();
			} else {
				submit();
			}
		} else {
			setScreen(currentScreen + 1);
		}
	}

	const steps = $derived.by(() => [
		{
			number: 1,
			label: convertTemplate ? `Select ${term('test_template')}` : 'Primary Details',
			mode: typeOfScreen.primary
		},
		{
			number: 2,
			label: convertTemplate ? 'Review Questions' : 'Select Questions',
			mode: typeOfScreen.questions
		},
		{ number: 3, label: `${term('test')} Configuration`, mode: typeOfScreen.configuration }
	]);
</script>

{#snippet navButtons()}
	<Button
		variant="outline"
		class="border-primary text-primary"
		disabled={currentScreen === typeOfScreen.primary}
		onclick={handlePrevious}
	>
		Previous
	</Button>
	<Button
		class="bg-primary"
		disabled={isNextDisabled}
		type={nextStepIntent ? 'submit' : 'button'}
		formaction={nextStepIntent ? `?/save&intent=${nextStepIntent}` : undefined}
		onclick={handleNext}
	>
		{nextButtonLabel}
	</Button>
{/snippet}

<form method="POST" action="?/save" use:enhance class="pb-10">
	<!-- Page Header -->
	<div class="bg-card border-b px-6 py-4">
		<div class="flex items-start justify-between">
			<!-- Left: Back arrow, title, stepper -->
			<div class="flex items-start gap-3">
				<a href="./" class="text-muted-foreground hover:text-foreground mt-1 transition-colors">
					<ArrowLeft class="h-5 w-5" />
				</a>
				<div>
					<h1 class="text-xl font-semibold">{pageTitle}</h1>
					<!-- Stepper -->
					<div class="mt-3 flex items-center gap-1 sm:gap-2">
						{#each steps as step, i}
							{@const isActive = step.mode === currentScreen}
							{@const isCompleted = step.mode < currentScreen}
							{#if i > 0}
								<ChevronRight class="text-muted-foreground h-4 w-4 shrink-0" />
							{/if}
							<button
								type="button"
								class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors {isCompleted
									? 'cursor-pointer'
									: ''}"
								onclick={() => {
									if (isCompleted) goToScreen(step.mode);
								}}
								disabled={!isCompleted && !isActive}
							>
								<span
									class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium {isActive
										? 'bg-primary text-white'
										: isCompleted
											? 'bg-primary/10 text-primary'
											: 'bg-muted text-muted-foreground'}"
								>
									{step.number}
								</span>
								<span
									class="hidden sm:inline {isActive
										? 'text-foreground font-semibold'
										: isCompleted
											? 'text-foreground'
											: 'text-muted-foreground font-light'}"
								>
									{step.label}
								</span>
							</button>
						{/each}
					</div>
				</div>
			</div>
			<!-- Right: Navigation buttons -->
			<div class="flex shrink-0 items-center gap-3">
				{@render navButtons()}
			</div>
		</div>
	</div>

	{#if testLocked && currentScreen !== typeOfScreen.primary}
		<div
			class="mx-4 mt-4 rounded-lg border border-warning/20 bg-warning-subtle px-4 py-3 text-sm text-warning sm:mx-8 md:mx-10"
		>
			This {term('test')} is not editable because candidates have already attempted it.
		</div>
	{/if}

	<!-- Content -->
	{#if currentScreen === typeOfScreen.primary || currentScreen === typeOfScreen.questions}
		<div class="mx-4 mt-4 sm:mx-8 md:mx-10">
			<div class="bg-card overflow-hidden rounded-2xl border border-border">
				{#if currentScreen === typeOfScreen.primary}
					<Primary
						{formData}
						user={data.user}
						{convertTemplate}
						templates={data.templates}
						templateParams={data.templateParams}
						bind:selectedTemplateId
					/>
				{:else if currentScreen === typeOfScreen.questions}
					<fieldset disabled={testLocked} class="m-0 min-w-0 border-0 p-0">
						<QuestionList
							{formData}
							questions={data.questions}
							questionParams={data.questionParams}
							user={data.user}
							{convertTemplate}
						/>
					</fieldset>
				{/if}
			</div>
		</div>
	{:else if currentScreen === typeOfScreen.configuration}
		{#if questionSetMandatoryLimitError}
			<div
				class="mx-4 mt-4 rounded-lg border border-destructive/20 bg-error-subtle px-4 py-3 text-sm text-destructive sm:mx-8 md:mx-10"
			>
				{questionSetMandatoryLimitError}
			</div>
		{/if}
		<Configuration {formData} orgSettings={data.orgSettings} disabled={testLocked} />
	{/if}

	<!-- Bottom Navigation -->
	<div class="mx-4 mt-6 flex items-center justify-end gap-3 sm:mx-8 md:mx-10">
		{@render navButtons()}
	</div>
</form>

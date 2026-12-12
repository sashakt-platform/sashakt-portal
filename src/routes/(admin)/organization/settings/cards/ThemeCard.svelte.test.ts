import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import ThemeCard from './ThemeCard.svelte';
import type { OrganizationSettings } from '../schema';

type Colors = {
	primary: string | null;
	secondary: string | null;
	accent: string | null;
	dark: string | null;
};

function makeSettings(mode: 'default' | 'custom', colors: Partial<Colors> = {}) {
	return {
		theme: {
			mode,
			value: { primary: null, secondary: null, accent: null, dark: null, ...colors }
		}
	} as unknown as OrganizationSettings;
}

const previewResponse = {
	tokens: { '--primary': '175 77% 26%', '--background': '0 0% 0%' },
	generated: { secondary: '#C9F2EE', accent: '#EDFAF8', dark: '#1B524D' },
	warnings: [{ code: 'primary_low_contrast_on_white', message: 'Links may be hard to read.' }]
};

describe('ThemeCard', () => {
	const fetchMock = vi.fn();

	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValue({ ok: true, json: async () => previewResponse });
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('shows the default message and no preview in default mode', () => {
		render(ThemeCard, { settings: makeSettings('default'), debounceMs: 0 });

		expect(screen.getByRole('heading', { name: 'Theme' })).toBeInTheDocument();
		expect(
			screen.getByText('Sashakt colors will be used for this organization.')
		).toBeInTheDocument();
		expect(screen.queryByTestId('theme-preview')).not.toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('switching to Custom sets the mode and seeds the Sashakt brand color', async () => {
		const settings = makeSettings('default');
		render(ThemeCard, { settings, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: 'Custom' }));

		expect(settings.theme.mode).toBe('custom');
		expect(settings.theme.value.primary).toBe('#5048E5');
	});

	it('switching to Custom keeps an existing brand color', async () => {
		const settings = makeSettings('default', { primary: '#0F766E' });
		render(ThemeCard, { settings, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: 'Custom' }));

		expect(settings.theme.value.primary).toBe('#0F766E');
	});

	it('clicking Default sets the mode back to default', async () => {
		const settings = makeSettings('custom', { primary: '#0F766E' });
		render(ThemeCard, { settings, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: 'Default' }));

		expect(settings.theme.mode).toBe('default');
	});

	it('requests a preview and applies only allowed tokens to the preview panel', async () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#0F766E', dark: '#134E4A' }),
			debounceMs: 0
		});

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('/api/organization/theme-preview');
		expect(JSON.parse(init.body)).toEqual({
			primary: '#0F766E',
			secondary: null,
			accent: null,
			dark: '#134E4A'
		});

		await waitFor(() => {
			const panel = screen.getByTestId('theme-preview');
			expect(panel.style.getPropertyValue('--primary')).toBe('175 77% 26%');
			expect(panel.style.getPropertyValue('--background')).toBe('');
		});
	});

	it('shows warnings from the preview', async () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#FACC15' }),
			debounceMs: 0
		});

		expect(await screen.findByText('Links may be hard to read.')).toBeInTheDocument();
	});

	it('shows a fallback message when the preview fails', async () => {
		fetchMock.mockResolvedValue({ ok: false, status: 500 });
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#0F766E' }),
			debounceMs: 0
		});

		expect(await screen.findByText('Preview is not available right now.')).toBeInTheDocument();
	});

	it('shows an error and skips the preview for an invalid hex value', async () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#12' }),
			debounceMs: 0
		});

		expect(screen.getByText('Use a hex color like #4F46E5')).toBeInTheDocument();
		expect(screen.getByLabelText('Brand hex value')).toHaveAttribute('aria-invalid', 'true');
		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('typing a hex value updates the bound brand color', async () => {
		const settings = makeSettings('custom', { primary: '#0F766E' });
		render(ThemeCard, { settings, debounceMs: 0 });

		await fireEvent.input(screen.getByLabelText('Brand hex value'), {
			target: { value: ' #E11D48 ' }
		});

		expect(settings.theme.value.primary).toBe('#E11D48');
	});

	it('hides advanced colors until opened when no override is set', () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#0F766E' }),
			debounceMs: 0
		});

		expect(screen.queryByLabelText('Accent hex value')).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Show advanced colors' })).toBeInTheDocument();
	});

	it('opens advanced colors when an override is already set', () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#0F766E', accent: '#F0FDFA' }),
			debounceMs: 0
		});

		expect(screen.getByLabelText('Accent hex value')).toHaveValue('#F0FDFA');
	});

	it('shows generated shades as placeholders for empty overrides', async () => {
		render(ThemeCard, {
			settings: makeSettings('custom', { primary: '#0F766E', accent: '#F0FDFA' }),
			debounceMs: 0
		});

		await waitFor(() =>
			expect(screen.getByLabelText('Secondary hex value')).toHaveAttribute('placeholder', '#C9F2EE')
		);
	});

	it('clearing an override with Reset sets it back to null', async () => {
		const settings = makeSettings('custom', { primary: '#0F766E', accent: '#F0FDFA' });
		render(ThemeCard, { settings, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: 'Reset to generated' }));

		expect(settings.theme.value.accent).toBeNull();
	});
});

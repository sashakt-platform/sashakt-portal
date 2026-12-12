import { describe, it, expect, vi, beforeEach } from 'vitest';
import { load } from './+layout.server';
import { loadOrganizationLayoutSettings } from '$lib/server/organization-layout-settings';
import { getRequestEvent } from '$app/server';

vi.mock('$env/static/private', () => ({
	BACKEND_URL: 'http://localhost:8000'
}));

vi.mock('$app/server', () => ({
	getRequestEvent: vi.fn(() => ({
		locals: {
			user: null,
			organization: null
		}
	}))
}));

vi.mock('$lib/server/organization-layout-settings', () => ({
	loadOrganizationLayoutSettings: vi.fn()
}));

describe('Admin Layout Server - load()', () => {
	const mockFetch = vi.fn();

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('should return analyticsLinkUrl and platformGuideUrl from org settings when user has organization_id', async () => {
		vi.mocked(getRequestEvent).mockReturnValue({
			locals: {
				user: { organization_id: 42, permissions: [] },
				organization: { name: 'Test Org', shortcode: 'test' }
			}
		} as any);

		vi.mocked(loadOrganizationLayoutSettings).mockResolvedValue({
			platformNomenclature: { mode: 'default', value: {} as any },
			platformGuideUrl: 'https://cdn.example.com/guide.pdf',
			analyticsLinkUrl: 'https://lookerstudio.google.com/abc',
			theme: { '--primary': '175 77% 26%' }
		});

		const result = await load({ fetch: mockFetch } as any);

		expect(loadOrganizationLayoutSettings).toHaveBeenCalledWith(42, mockFetch);
		expect(result.analyticsLinkUrl).toBe('https://lookerstudio.google.com/abc');
		expect(result.platformGuideUrl).toBe('https://cdn.example.com/guide.pdf');
		expect(result.theme).toEqual({ '--primary': '175 77% 26%' });
	});

	it('should return null for analyticsLinkUrl and platformGuideUrl when user has no organization_id', async () => {
		vi.mocked(getRequestEvent).mockReturnValue({
			locals: {
				user: { permissions: [] },
				organization: null
			}
		} as any);

		const result = await load({ fetch: mockFetch } as any);

		expect(loadOrganizationLayoutSettings).not.toHaveBeenCalled();
		expect(result.analyticsLinkUrl).toBeNull();
		expect(result.platformGuideUrl).toBeNull();
	});

	it('should return null when user is null', async () => {
		vi.mocked(getRequestEvent).mockReturnValue({
			locals: {
				user: null,
				organization: null
			}
		} as any);

		const result = await load({ fetch: mockFetch } as any);

		expect(loadOrganizationLayoutSettings).not.toHaveBeenCalled();
		expect(result.analyticsLinkUrl).toBeNull();
		expect(result.platformGuideUrl).toBeNull();
	});

	it('should pass user and organization from locals to the result', async () => {
		const mockUser = { organization_id: 10, permissions: ['read_test'] };
		const mockOrganization = {
			name: 'Acme',
			shortcode: 'acme',
			logo: 'https://example.com/logo.png'
		};

		vi.mocked(getRequestEvent).mockReturnValue({
			locals: {
				user: mockUser,
				organization: mockOrganization
			}
		} as any);

		vi.mocked(loadOrganizationLayoutSettings).mockResolvedValue({
			platformNomenclature: { mode: 'default', value: {} as any },
			platformGuideUrl: null,
			analyticsLinkUrl: null,
			theme: {}
		});

		const result = await load({ fetch: mockFetch } as any);

		expect(result.user).toBe(mockUser);
		expect(result.organization).toBe(mockOrganization);
	});
});

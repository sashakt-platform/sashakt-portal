import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './+server';

vi.mock('$env/static/private', () => ({
	BACKEND_URL: 'http://localhost:8000'
}));

vi.mock('$lib/server/auth', () => ({
	getSessionTokenCookie: vi.fn(() => 'mock-token')
}));

type PostEvent = Parameters<typeof POST>[0];

const mockFetch = vi.fn();

function makeEvent(
	body: string,
	user: { organization_id: number } | null = { organization_id: 7 }
) {
	return {
		fetch: mockFetch,
		locals: { user },
		request: new Request('http://localhost', { method: 'POST', body })
	} as unknown as PostEvent;
}

describe('POST /api/organization/theme-preview', () => {
	beforeEach(() => {
		mockFetch.mockReset();
	});

	it('forwards the colors to the backend preview endpoint for the user org', async () => {
		const preview = { tokens: { '--primary': '175 77% 26%' }, generated: {}, warnings: [] };
		mockFetch.mockResolvedValueOnce({ ok: true, json: async () => preview });

		const response = await POST(makeEvent(JSON.stringify({ primary: '#0F766E' })));

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual(preview);
		expect(mockFetch).toHaveBeenCalledWith(
			'http://localhost:8000/organization/7/theme/preview',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({ primary: '#0F766E' }),
				headers: expect.objectContaining({ Authorization: 'Bearer mock-token' })
			})
		);
	});

	it('passes through the backend error status', async () => {
		mockFetch.mockResolvedValueOnce({ ok: false, status: 422 });

		const response = await POST(makeEvent(JSON.stringify({ primary: 'teal' })));

		expect(response.status).toBe(422);
	});

	it('returns 500 when the backend is unreachable', async () => {
		mockFetch.mockRejectedValueOnce(new Error('network'));

		const response = await POST(makeEvent(JSON.stringify({ primary: '#0F766E' })));

		expect(response.status).toBe(500);
	});

	it('returns 400 for a body that is not JSON', async () => {
		const response = await POST(makeEvent('not json'));

		expect(response.status).toBe(400);
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it('returns 401 without a logged-in user', async () => {
		const response = await POST(makeEvent(JSON.stringify({ primary: '#0F766E' }), null));

		expect(response.status).toBe(401);
		expect(mockFetch).not.toHaveBeenCalled();
	});
});

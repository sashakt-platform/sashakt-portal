import { json } from '@sveltejs/kit';
import { BACKEND_URL } from '$env/static/private';
import { getSessionTokenCookie } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ fetch, request, locals }) => {
	const orgId = locals.user?.organization_id;
	if (!orgId) {
		return json({ message: 'Not authenticated' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ message: 'Invalid request body' }, { status: 400 });
	}

	const token = getSessionTokenCookie();
	try {
		const res = await fetch(`${BACKEND_URL}/organization/${orgId}/theme/preview`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			},
			body: JSON.stringify(body)
		});
		if (!res.ok) {
			return json({ message: 'Failed to preview theme' }, { status: res.status });
		}
		return json(await res.json());
	} catch {
		return json({ message: 'Failed to preview theme' }, { status: 500 });
	}
};

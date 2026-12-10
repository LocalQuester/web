import { cookies } from 'next/headers';
import { getApiUrl } from '../../../../lib/api-url';
import { readCoursePreferences, readRecommendedCourse } from '../../../../lib/course-recommendation';

const responseHeaders = { 'Cache-Control': 'no-store' };

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status, headers: responseHeaders });
}

export async function POST(request: Request) {
  const token = (await cookies()).get('lq_session')?.value;
  if (!token) return errorResponse(401, 'unauthorized');

  const apiUrl = getApiUrl();
  if (!apiUrl) return errorResponse(503, 'recommendations_unavailable');

  const preferences = readCoursePreferences(await request.json().catch(() => null));
  if (!preferences) return errorResponse(400, 'invalid_preferences');

  try {
    const response = await fetch(new URL('/courses/recommendations', apiUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(preferences),
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
    });

    if (response.status === 401) return errorResponse(401, 'unauthorized');
    if (response.status === 503) return errorResponse(503, 'recommendations_unavailable');
    if (response.status === 504) return errorResponse(504, 'recommendation_timeout');
    if (!response.ok) return errorResponse(502, 'recommendation_failed');

    const course = readRecommendedCourse(await response.json());
    if (!course) return errorResponse(502, 'recommendation_failed');

    return Response.json({ course }, { headers: responseHeaders });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return errorResponse(504, 'recommendation_timeout');
    }
    return errorResponse(502, 'recommendation_failed');
  }
}

import { cookies } from 'next/headers';
import { getApiUrl } from '../../../../lib/api-url';
import { readCoursePreferences, readRecommendedCourse } from '../../../../lib/course-recommendation';

const responseHeaders = { 'Cache-Control': 'no-store' };
const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status, headers: responseHeaders });
}

export async function POST(request: Request) {
  const preview = request.headers.get('x-localquester-preview') === 'home';
  if (preview && (process.env.NODE_ENV !== 'development' || !loopbackHosts.includes(new URL(request.url).hostname))) {
    return errorResponse(404, 'not_found');
  }

  const token = preview
    ? process.env.HOME_PREVIEW_SESSION_TOKEN?.trim()
    : (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (preview && (!token || !apiUrl || !loopbackHosts.includes(new URL(apiUrl).hostname))) {
    return errorResponse(503, 'preview_not_configured');
  }
  if (!token) return errorResponse(401, 'unauthorized');
  if (!apiUrl) return errorResponse(503, 'recommendations_unavailable');

  const preferences = readCoursePreferences(await request.json().catch(() => null));
  if (!preferences) return errorResponse(400, 'invalid_preferences');

  try {
    const count = (preferences.nights ?? 0) + 1;
    const days = [];
    let region = '';
    for (let index = 0; index < count; index++) {
      const previous = days.at(-1);
      const date = preferences.startDate && new Date(Date.parse(preferences.startDate) + index * 86400000).toISOString().slice(0, 10);
      const context = [count > 1 && `${count}일 여행 중 ${index + 1}일차`, date,
        index === 0 && preferences.departure && `${preferences.departure} 출발`,
        index === 0 && preferences.departureTime, index === count - 1 && preferences.arrivalTime && `${preferences.arrivalTime} 도착`,
        previous && `앞선 일정과 다른 곳 추천: ${previous.morning.slice(0, 20)}, ${previous.afternoon.slice(0, 20)}`].filter(Boolean).join(', ');
      const response = await fetch(new URL('/courses/recommendations', apiUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          ...preferences, ...(region && { region }),
          transport: [preferences.transport, context].filter(Boolean).join(', ').slice(0, 160),
          budget: (preferences.budgetBasis === 'per_day' ? '1인 1일 ' + preferences.budget : preferences.budget).slice(0, 160),
        }),
        cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(65000)]),
      });
      if (response.status === 401) return errorResponse(401, 'unauthorized');
      if (response.status === 503) return errorResponse(503, 'recommendations_unavailable');
      if (response.status === 504) return errorResponse(504, 'recommendation_timeout');
      if (!response.ok) return errorResponse(502, 'recommendation_failed');
      const course = readRecommendedCourse(await response.json());
      if (!course) return errorResponse(502, 'recommendation_failed');
      if (index === 0 && course.days.length === count) {
        return Response.json({ course: { ...course.days[0], ...course } }, { headers: responseHeaders });
      }
      if (course.days.length !== 1) return errorResponse(502, 'recommendation_failed');
      if (!region) region = course.region;
      days.push(course.days[0]);
    }
    return Response.json({ course: { ...days[0], region, days } }, { headers: responseHeaders });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return errorResponse(504, 'recommendation_timeout');
    }
    return errorResponse(502, 'recommendation_failed');
  }
}

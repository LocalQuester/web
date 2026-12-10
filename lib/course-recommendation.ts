const preferenceFields = ['purpose', 'companions', 'transport', 'budget'] as const;
const courseFields = ['region', 'morning', 'lunch', 'afternoon'] as const;

export const maxPreferenceLength = 160;
export type CoursePreferences = Record<(typeof preferenceFields)[number], string>;
export type RecommendedCourse = Record<(typeof courseFields)[number], string>;

function readTextFields<const Key extends string>(
  data: unknown,
  fields: readonly Key[],
  maxLength = Infinity,
): Record<Key, string> | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;

  const values = data as Record<string, unknown>;
  const entries = [];
  for (const field of fields) {
    const value = values[field];
    if (typeof value !== 'string' || !value.trim() || value.length > maxLength) return null;
    entries.push([field, value.trim()]);
  }
  return Object.fromEntries(entries) as Record<Key, string>;
}

export function readCoursePreferences(data: unknown): CoursePreferences | null {
  return readTextFields(data, preferenceFields, maxPreferenceLength);
}

export function readRecommendedCourse(data: unknown): RecommendedCourse | null {
  if (typeof data !== 'object' || data === null || !('course' in data)) return null;
  return readTextFields(data.course, courseFields);
}

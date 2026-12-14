const preferenceFields = ['purpose', 'companions', 'transport', 'budget'] as const;
const itineraryFields = ['morning', 'lunch', 'afternoon'] as const;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export const maxPreferenceLength = 160;
export const maxTripNights = 6;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function dateValue(value: string): number {
  if (!datePattern.test(value)) return NaN;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date.getTime() : NaN;
}

export function tripNights(start: string, end: string) {
  const nights = (dateValue(end) - dateValue(start)) / 86400000;
  return nights >= 0 && nights <= maxTripNights ? nights : null;
}

export function latestTripEnd(start: string) {
  const time = dateValue(start);
  return Number.isFinite(time) ? new Date(time + maxTripNights * 86400000).toISOString().slice(0, 10) : undefined;
}

export type CoursePreferences = Record<(typeof preferenceFields)[number], string> & {
  departure?: string;
  departureTime?: string;
  arrivalTime?: string;
  budgetBasis?: 'per_day';
  nights?: number;
  startDate?: string;
  endDate?: string;
};
type Meal = { food: string; estimatedPrice: string; restaurant?: string };
type ItineraryDay = Record<(typeof itineraryFields)[number], string> & { meal?: Meal };
export type RecommendedCourse = { region: string; days: ItineraryDay[] };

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
  const preferences = readTextFields(data, preferenceFields, maxPreferenceLength);
  if (!preferences) return null;

  const { departure, departureTime, arrivalTime, budgetBasis, nights, startDate, endDate } = data as Record<string, unknown>;
  if (departure !== undefined) {
    if (typeof departure !== 'string' || !departure.trim() || departure.length > maxPreferenceLength) return null;
  }
  for (const time of [departureTime, arrivalTime]) {
    if (time !== undefined && (typeof time !== 'string' || !timePattern.test(time))) return null;
  }
  if (budgetBasis !== undefined && budgetBasis !== 'per_day') return null;
  if (nights !== undefined && (typeof nights !== 'number' || !Number.isInteger(nights) || nights < 0 || nights > maxTripNights)) {
    return null;
  }
  if (startDate !== undefined || endDate !== undefined) {
    if (typeof startDate !== 'string' || typeof endDate !== 'string' || tripNights(startDate, endDate) !== nights) return null;
  }

  return {
    ...preferences,
    ...(typeof departure === 'string' && { departure: departure.trim() }),
    ...(typeof departureTime === 'string' && { departureTime }),
    ...(typeof arrivalTime === 'string' && { arrivalTime }),
    ...(budgetBasis === 'per_day' && { budgetBasis }),
    ...(typeof nights === 'number' && { nights }),
    ...(typeof startDate === 'string' && typeof endDate === 'string' && { startDate, endDate }),
  };
}

function readDay(data: unknown): ItineraryDay | null {
  const day = readTextFields(data, itineraryFields);
  if (!day) return null;
  const { meal } = data as Record<string, unknown>;
  const details = readTextFields(meal, ['food', 'estimatedPrice'], maxPreferenceLength);
  if (!details) return day;
  const restaurant = readTextFields(meal, ['restaurant'], maxPreferenceLength);
  return { ...day, meal: { ...details, ...restaurant } };
}

export function readRecommendedCourse(data: unknown): RecommendedCourse | null {
  if (typeof data !== 'object' || data === null || !('course' in data)) return null;
  const location = readTextFields(data.course, ['region']);
  if (!location) return null;

  const { days } = data.course as Record<string, unknown>;
  if (days === undefined) {
    const day = readDay(data.course);
    return day ? { ...location, days: [day] } : null;
  }
  if (!Array.isArray(days) || !days.length || days.length > maxTripNights + 1) return null;

  const itinerary = days.map(readDay);
  return itinerary.every(day => day !== null) ? { ...location, days: itinerary } : null;
}

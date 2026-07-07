/** Current date in UTC as YYYY-MM-DD (the pipeline's issue key). */
export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

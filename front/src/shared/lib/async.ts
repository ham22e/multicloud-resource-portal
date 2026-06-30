export async function runInChunks<T, R>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => Promise<R>,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
  progressThrottleMs = 0,
): Promise<R[]> {
  if (chunkSize <= 0) {
    throw new Error("chunkSize must be greater than 0.");
  }

  const results: R[] = [];
  let completedCount = 0;
  let lastReportedCount = 0;
  let lastProgressAt = 0;
  for (let index = 0; index < items.length; index += chunkSize) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const chunk = items.slice(index, index + chunkSize);
    const chunkResults = await Promise.all(
      chunk.map(async (item) => {
        const result = await worker(item);
        completedCount += 1;
        const now = Date.now();
        const shouldReport =
          completedCount === items.length
          || progressThrottleMs <= 0
          || now - lastProgressAt >= progressThrottleMs;
        if (shouldReport) {
          onProgress?.(completedCount, items.length);
          lastReportedCount = completedCount;
          lastProgressAt = now;
        }
        return result;
      }),
    );
    results.push(...chunkResults);
  }
  if (lastReportedCount !== completedCount) {
    onProgress?.(completedCount, items.length);
  }
  return results;
}

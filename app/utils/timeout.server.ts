/**
 * Wraps a promise with a timeout fallback to prevent HTTP 524 Cloudflare gateway timeouts.
 *
 * @param promise The asynchronous operation (e.g. Prisma DB query)
 * @param ms Timeout in milliseconds (defaults to 3500ms)
 * @param fallback The fallback value returned if the promise exceeds the timeout
 */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number = 3500,
  fallback: T
): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

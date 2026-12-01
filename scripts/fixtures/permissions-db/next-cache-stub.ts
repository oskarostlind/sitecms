/** Ersätter next/cache i permissions-db-test (se stubs.ts). */
export function revalidatePath(): void {}
export function revalidateTag(): void {}
export function unstable_cache<T extends (...args: never[]) => unknown>(fn: T): T {
  return fn;
}
export function unstable_noStore(): void {}

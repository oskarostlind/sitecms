/** Ersätter next/headers i permissions-db-test (se stubs.ts). */
export async function headers(): Promise<Headers> {
  return new Headers({ host: "localhost:3000", "x-forwarded-proto": "http" });
}

export async function cookies() {
  const jar = new Map<string, { name: string; value: string }>();
  return {
    get: (name: string) => jar.get(name),
    getAll: () => [...jar.values()],
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, { name, value }),
    delete: (name: string) => void jar.delete(name),
  };
}

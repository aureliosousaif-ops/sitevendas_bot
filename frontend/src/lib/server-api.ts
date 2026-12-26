import "server-only";

/**
 * Busca no Django a partir de Server Components (catálogo público, SEO).
 * Usa BACKEND_URL direto (sem passar pelo rewrite).
 */
const BACKEND = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await fetch(`${BACKEND}/api/${path.replace(/^\//, "")}`, {
      headers: { Accept: "application/json" },
      next: { revalidate },
    });
    if (res.status === 404) return null;
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    // Backend fora do ar: a página mostra o estado de indisponibilidade em vez de quebrar.
    return null;
  }
}

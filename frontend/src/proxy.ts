import { NextResponse, type NextRequest } from "next/server";

/**
 * Encaminha /api e /media para o backend Django (mesma origem para sessão e CSRF).
 * Fica aqui, e não nos rewrites do next.config, porque os rewrites são fixados no build e a
 * hospedagem só entrega BACKEND_URL quando o site inicia; o proxy lê a variável a cada requisição.
 */
export function proxy(request: NextRequest) {
  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";
  const { pathname, search } = request.nextUrl;
  return NextResponse.rewrite(new URL(pathname + search, backend));
}

export const config = { matcher: ["/api/:path*", "/media/:path*"] };

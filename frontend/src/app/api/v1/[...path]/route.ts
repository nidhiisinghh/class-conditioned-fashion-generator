import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL = (
  process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const UPSTREAM_TIMEOUT_MS = 300_000;

async function proxyRequest(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  const joinedPath = (context.params.path || []).join("/");
  const targetUrl = `${BACKEND_URL}/api/v1/${joinedPath}${req.nextUrl.search}`;

  const headers = new Headers();
  const forwardHeaders = ["accept", "authorization", "content-type", "cookie"];
  for (const name of forwardHeaders) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 0) {
      body = buf;
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const resHeaders = new Headers();
    const contentType = upstream.headers.get("content-type");
    if (contentType) resHeaders.set("content-type", contentType);

    const contentDisposition = upstream.headers.get("content-disposition");
    if (contentDisposition) {
      resHeaders.set("content-disposition", contentDisposition);
    }

    const getSetCookie = (
      upstream.headers as unknown as { getSetCookie?: () => string[] }
    ).getSetCookie;
    if (typeof getSetCookie === "function") {
      for (const cookie of getSetCookie.call(upstream.headers)) {
        resHeaders.append("set-cookie", cookie);
      }
    } else {
      const setCookie = upstream.headers.get("set-cookie");
      if (setCookie) resHeaders.set("set-cookie", setCookie);
    }

    const resBuffer = await upstream.arrayBuffer();
    if (upstream.status >= 400) {
      try {
        const errText = new TextDecoder().decode(resBuffer);
        console.error(`[API Proxy ${upstream.status}] ${req.method} ${targetUrl}:`, errText);
      } catch {
        console.error(`[API Proxy ${upstream.status}] ${req.method} ${targetUrl}`);
      }
    }
    return new NextResponse(resBuffer, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    const detail = isTimeout
      ? "The backend GPU request exceeded 5 minutes and timed out."
      : `Could not reach backend (${err instanceof Error ? err.message : "unknown error"}).`;
    return NextResponse.json(
      { detail },
      { status: isTimeout ? 504 : 502 }
    );
  }
}

export async function GET(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}

export async function PUT(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}

export async function PATCH(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}

export async function DELETE(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}

export async function OPTIONS(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(req, context);
}


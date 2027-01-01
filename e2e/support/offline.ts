import { expect, type Page, type Route } from "@playwright/test";

import { API_URL } from "./api";

export const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const EXPECTED_NETWORK_CONSOLE_ERROR_PATTERN =
  /failed to load resource|net::err_|status of (4\d\d|5\d\d)/i;

const NON_NETWORK_SCHEMES = new Set(["data:", "blob:", "about:"]);
const API_ORIGIN = new URL(API_URL).origin;
const DEFAULT_FRONTEND_ORIGINS = ["http://localhost:3100", "http://127.0.0.1:3100"] as const;

export interface OfflineDiagnostics {
  consoleErrors: string[];
  hydrationWarnings: string[];
  pageErrors: string[];
  externalRequests: string[];
}

export interface InstallOfflineGuardOptions {
  allowedExternalOrigins?: string[];
}

export interface ExpectNoOfflineDiagnosticsOptions {
  allowNetworkConsoleErrors?: boolean;
  allowedConsoleErrorPattern?: RegExp;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function normalizeOrigin(originOrUrl: string): string {
  try {
    return new URL(originOrUrl).origin;
  } catch {
    return originOrUrl.replace(/\/+$/, "");
  }
}

function isLocalFrontendOrigin(origin: string): boolean {
  if (origin === API_ORIGIN) {
    return false;
  }
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

export function createOfflineCoverDataUri(label: string, fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="250" viewBox="0 0 250 250"><rect width="250" height="250" fill="${escapeXml(fill)}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="24">${escapeXml(label)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function fulfillCorsPreflight(route: Route): Promise<boolean> {
  if (route.request().method() === "OPTIONS") {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return true;
  }
  return false;
}

export async function fulfillJson(
  route: Route,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<void> {
  await route.fulfill({
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

export async function installOfflineGuard(
  page: Page,
  options: InstallOfflineGuardOptions = {},
): Promise<OfflineDiagnostics> {
  const diagnostics: OfflineDiagnostics = {
    consoleErrors: [],
    hydrationWarnings: [],
    pageErrors: [],
    externalRequests: [],
  };

  const allowedOrigins = new Set<string>(DEFAULT_FRONTEND_ORIGINS);
  for (const origin of options.allowedExternalOrigins ?? []) {
    allowedOrigins.add(normalizeOrigin(origin));
  }

  page.on("pageerror", (error) => {
    diagnostics.pageErrors.push(error.message);
  });

  page.on("console", (message) => {
    const text = message.text();
    const type = message.type();

    if (type === "error") {
      diagnostics.consoleErrors.push(text);
    }

    if ((type === "warning" || type === "error") && HYDRATION_WARNING_PATTERN.test(text)) {
      diagnostics.hydrationWarnings.push(text);
    }
  });

  await page.route("**/*", async (route) => {
    const url = route.request().url();

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      diagnostics.externalRequests.push(url);
      await route.abort("blockedbyclient");
      return;
    }

    if (NON_NETWORK_SCHEMES.has(parsed.protocol)) {
      await route.continue();
      return;
    }

    // Never allow unmocked requests through to API_URL (e.g. http://127.0.0.1:3001).
    if (parsed.origin === API_ORIGIN) {
      diagnostics.externalRequests.push(url);
      await route.abort("blockedbyclient");
      return;
    }

    // Allow the active frontend app origin if running on a custom local port.
    const currentPageUrl = page.url();
    if (currentPageUrl.startsWith("http://") || currentPageUrl.startsWith("https://")) {
      const currentOrigin = normalizeOrigin(currentPageUrl);
      if (isLocalFrontendOrigin(currentOrigin)) {
        allowedOrigins.add(currentOrigin);
      }
    }

    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      allowedOrigins.has(parsed.origin)
    ) {
      await route.continue();
      return;
    }

    diagnostics.externalRequests.push(url);
    await route.abort("blockedbyclient");
  });

  return diagnostics;
}

export function expectNoOfflineDiagnostics(
  diagnostics: OfflineDiagnostics,
  options: ExpectNoOfflineDiagnosticsOptions = {},
): void {
  expect(
    diagnostics.externalRequests,
    "Unexpected external or unmocked API network requests",
  ).toEqual([]);
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);

  const unexpectedConsoleErrors = diagnostics.consoleErrors.filter((message) => {
    if (options.allowedConsoleErrorPattern?.test(message)) {
      return false;
    }
    if (options.allowNetworkConsoleErrors && EXPECTED_NETWORK_CONSOLE_ERROR_PATTERN.test(message)) {
      return false;
    }
    return true;
  });

  expect(unexpectedConsoleErrors, "Unexpected console errors").toEqual([]);
}

// @vitest-environment node
import { vi, test, expect, beforeEach } from "vitest";
import { SignJWT } from "jose";

// server-only throws at import time outside a server context — stub it out
vi.mock("server-only", () => ({}));

// Stable mock for the cookie store returned by cookies()
const mockCookieStore = {
  set: vi.fn(),
  get: vi.fn(),
  delete: vi.fn(),
};
vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

import { createSession, getSession, deleteSession, verifySession } from "@/lib/auth";
import { NextRequest } from "next/server";

// auth.ts falls back to this when JWT_SECRET env var is absent
const SECRET = new TextEncoder().encode("development-secret-key");
const COOKIE_NAME = "auth-token";

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function makeToken(payload: object, expiresIn = "7d"): Promise<string> {
  return new SignJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(SECRET);
}

function requestWithCookie(name: string, value: string): NextRequest {
  return new NextRequest("http://localhost/", {
    headers: { cookie: `${name}=${value}` },
  });
}

// ---------------------------------------------------------------------------
// createSession
// ---------------------------------------------------------------------------

test("createSession sets an httpOnly cookie", async () => {
  await createSession("user-1", "user@example.com");

  expect(mockCookieStore.set).toHaveBeenCalledTimes(1);

  const [cookieName, , options] = mockCookieStore.set.mock.calls[0];
  expect(cookieName).toBe(COOKIE_NAME);
  expect(options.httpOnly).toBe(true);
  expect(options.sameSite).toBe("lax");
  expect(options.path).toBe("/");
});

test("createSession stores a valid JWT containing userId and email", async () => {
  await createSession("user-42", "test@example.com");

  const token: string = mockCookieStore.set.mock.calls[0][1];
  expect(typeof token).toBe("string");

  // Decode without re-verifying via jose to inspect claims
  const [, payloadB64] = token.split(".");
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString());

  expect(payload.userId).toBe("user-42");
  expect(payload.email).toBe("test@example.com");
});

test("createSession sets cookie expiry roughly 7 days in the future", async () => {
  const before = Date.now();
  await createSession("u", "u@u.com");
  const after = Date.now();

  const options = mockCookieStore.set.mock.calls[0][2];
  const expiry: Date = options.expires;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  expect(expiry.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
  expect(expiry.getTime()).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
});

// ---------------------------------------------------------------------------
// getSession
// ---------------------------------------------------------------------------

test("getSession returns null when no cookie is present", async () => {
  mockCookieStore.get.mockReturnValue(undefined);

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns the session payload for a valid token", async () => {
  const token = await makeToken({
    userId: "user-1",
    email: "a@b.com",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();

  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-1");
  expect(session?.email).toBe("a@b.com");
});

test("getSession returns null for a token signed with a different secret", async () => {
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await new SignJWT({ userId: "x", email: "x@x.com" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(wrongSecret);

  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns null for an expired token", async () => {
  const token = await makeToken(
    { userId: "u", email: "u@u.com" },
    "-1s" // already expired
  );
  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns null for a malformed token string", async () => {
  mockCookieStore.get.mockReturnValue({ value: "not.a.jwt" });

  const session = await getSession();
  expect(session).toBeNull();
});

// ---------------------------------------------------------------------------
// deleteSession
// ---------------------------------------------------------------------------

test("deleteSession deletes the auth cookie", async () => {
  await deleteSession();

  expect(mockCookieStore.delete).toHaveBeenCalledTimes(1);
  expect(mockCookieStore.delete).toHaveBeenCalledWith(COOKIE_NAME);
});

// ---------------------------------------------------------------------------
// verifySession
// ---------------------------------------------------------------------------

test("verifySession returns null when request has no auth cookie", async () => {
  const request = new NextRequest("http://localhost/");

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns session payload for a valid token in the request", async () => {
  const token = await makeToken({
    userId: "req-user",
    email: "req@example.com",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const request = requestWithCookie(COOKIE_NAME, token);

  const session = await verifySession(request);

  expect(session).not.toBeNull();
  expect(session?.userId).toBe("req-user");
  expect(session?.email).toBe("req@example.com");
});

test("verifySession returns null for a token signed with a different secret", async () => {
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await new SignJWT({ userId: "x", email: "x@x.com" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(wrongSecret);
  const request = requestWithCookie(COOKIE_NAME, token);

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns null for an expired token in the request", async () => {
  const token = await makeToken({ userId: "u", email: "u@u.com" }, "-1s");
  const request = requestWithCookie(COOKIE_NAME, token);

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns null for a malformed token in the request", async () => {
  const request = requestWithCookie(COOKIE_NAME, "garbage");

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession ignores unrelated cookies", async () => {
  const request = new NextRequest("http://localhost/", {
    headers: { cookie: "other-cookie=some-value" },
  });

  const session = await verifySession(request);
  expect(session).toBeNull();
});

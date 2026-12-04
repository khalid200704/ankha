export function getAppOrigin(): URL {
  const configuredOrigin = process.env.APP_ORIGIN;

  if (!configuredOrigin) {
    throw new Error("APP_ORIGIN harus diatur.");
  }

  let appOrigin: URL;
  try {
    appOrigin = new URL(configuredOrigin);
  } catch {
    throw new Error("APP_ORIGIN harus berupa URL yang valid.");
  }

  if (
    (appOrigin.protocol !== "https:" && appOrigin.protocol !== "http:") ||
    appOrigin.pathname !== "/" ||
    appOrigin.search ||
    appOrigin.hash ||
    (process.env.VERCEL === "1" && appOrigin.protocol !== "https:")
  ) {
    throw new Error("APP_ORIGIN harus berupa origin HTTPS yang valid.");
  }

  return appOrigin;
}

export function hasTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === getAppOrigin().origin;
  } catch {
    return false;
  }
}

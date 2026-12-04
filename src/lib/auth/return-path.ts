const INVITATION_PATH = /^\/undangan\/[0-9a-f]{64}$/;

export function getSafeAuthReturnPath(value: string | null) {
  return value && INVITATION_PATH.test(value) ? value : null;
}

export function withAuthReturnPath(path: string, next: string | null) {
  if (!next) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}next=${encodeURIComponent(next)}`;
}

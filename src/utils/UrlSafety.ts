const ASCII_CONTROL_PATTERN = /[\u0000-\u001f\u007f]/;
const NAVIGATION_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

function parseUrl(value: string): URL | null {
  if (!value || ASCII_CONTROL_PATTERN.test(value)) {
    return null;
  }
  try {
    return new URL(value, document.baseURI);
  } catch {
    return null;
  }
}

export function isSafeNavigationUrl(value: string): boolean {
  const parsed = parseUrl(value);
  return parsed !== null && NAVIGATION_PROTOCOLS.has(parsed.protocol);
}

export function isSafeDownloadUrl(value: string): boolean {
  const parsed = parseUrl(value);
  return parsed !== null && (parsed.protocol === 'http:' || parsed.protocol === 'https:');
}

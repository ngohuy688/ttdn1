export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_MAX_LENGTH = 80;
export const AVATAR_URL_MAX_LENGTH = 500;
export const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000;

const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function isValidHttpUrl(value: string): boolean {
  if (!value || value.length > AVATAR_URL_MAX_LENGTH) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidImageSource(value: string): boolean {
  if (!value) {
    return false;
  }
  if (value.startsWith('data:')) {
    return (
      value.length <= MAX_IMAGE_DATA_URL_LENGTH &&
      SAFE_IMAGE_DATA_URL_REGEX.test(value)
    );
  }
  return isValidHttpUrl(value);
}

export function normalizeOptionalString(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getUserInitials(
  name?: string | null,
  email?: string | null,
): string {
  const source = normalizeOptionalString(name);
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }

  const mail = normalizeOptionalString(email);
  return mail ? mail.slice(0, 2).toUpperCase() : '?';
}

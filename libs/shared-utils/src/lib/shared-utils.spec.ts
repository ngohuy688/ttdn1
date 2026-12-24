import {
  getUserInitials,
  isValidHttpUrl,
  isValidImageSource,
  normalizeOptionalString,
} from './user.utils';

describe('shared-utils', () => {
  it('validates http/https URLs and rejects unsafe schemes', () => {
    expect(isValidHttpUrl('https://example.com/a.png')).toBe(true);
    expect(isValidHttpUrl('http://localhost:3000/img.jpg')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('not-a-url')).toBe(false);
  });

  it('validates safe raster image data URLs and blocks SVG/XSS', () => {
    expect(isValidImageSource('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isValidImageSource('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidImageSource('https://example.com/bg.webp')).toBe(true);
  });

  it('normalizes optional strings cleanly', () => {
    expect(normalizeOptionalString('  Alice  ')).toBe('Alice');
    expect(normalizeOptionalString('   ')).toBeNull();
    expect(normalizeOptionalString(null)).toBeNull();
  });

  it('derives initials from display name or email', () => {
    expect(getUserInitials('Nguyen Van A', 'a@example.com')).toBe('NA');
    expect(getUserInitials('Alice', 'a@example.com')).toBe('AL');
    expect(getUserInitials(null, 'demo@example.com')).toBe('DE');
    expect(getUserInitials(null, null)).toBe('?');
  });
});

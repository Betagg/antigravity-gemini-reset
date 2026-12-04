export const geminiResetSlug = "gemini-reset";
export const geminiResetPath = `/${geminiResetSlug}`;

/** @param {string} slug */
export function guidePath(slug) {
  return slug === geminiResetSlug ? geminiResetPath : `/guides/${slug}`;
}

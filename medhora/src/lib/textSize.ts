export const TEXT_SIZE_KEY = 'medhora:textSize';

export const TEXT_SIZE_OPTIONS = [
  { id: 'normal', label: 'Normal text', short: 'A', scale: 1 },
  { id: 'large', label: 'Large text', short: 'A+', scale: 1.15 },
  { id: 'xlarge', label: 'Extra large text', short: 'A++', scale: 1.3 },
] as const;

export type TextSizeId = (typeof TEXT_SIZE_OPTIONS)[number]['id'];

export const DEFAULT_TEXT_SIZE: TextSizeId = 'normal';

export function isTextSizeId(value: unknown): value is TextSizeId {
  return TEXT_SIZE_OPTIONS.some((option) => option.id === value);
}

export function readStoredTextSize(): TextSizeId {
  try {
    const stored = window.localStorage.getItem(TEXT_SIZE_KEY);
    return isTextSizeId(stored) ? stored : DEFAULT_TEXT_SIZE;
  } catch {
    // Private browsing can block storage; the size still applies for this page.
    return DEFAULT_TEXT_SIZE;
  }
}

export function storeTextSize(id: TextSizeId): void {
  try {
    window.localStorage.setItem(TEXT_SIZE_KEY, id);
  } catch {
    // Nothing to do: the choice holds until the page is closed.
  }
}

/** The stylesheet keys off this attribute, so every screen follows the choice. */
export function applyTextSize(id: TextSizeId): void {
  document.documentElement.dataset.textSize = id;
}

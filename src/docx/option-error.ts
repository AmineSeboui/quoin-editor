const shown = (value: unknown) => (typeof value === 'string' ? `"${value}"` : typeof value === 'number' ? String(value) : typeof value);

/** The error for an option of `toDocx` that is not what it must be. */
export const optionError = (name: string, wanted: string, value: unknown): TypeError =>
  new TypeError(`toDocx: ${name} must be ${wanted}, not ${shown(value)}.`);

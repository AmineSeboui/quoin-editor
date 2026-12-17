import { TWIPS_PER_PIXEL } from '../docx-context';

const HEX_COLOR = /^[0-9a-f]{6}$/i;
const MAX_TWIPS = 31680;
const MAX_HALF_POINTS = 3276;

const shown = (value: unknown) => (typeof value === 'string' ? `"${value}"` : typeof value === 'number' ? String(value) : typeof value);

const refuse = (name: string, value: unknown, wanted: string) => new TypeError(`DocxKit: ${name} must be ${wanted}, not ${shown(value)}.`);

export const flag = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined);

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string): T | undefined {
  if (value === undefined || allowed.includes(value as T)) return value as T | undefined;
  throw refuse(name, value, allowed.join(' or '));
}

export function hexColor(value: unknown, name: string): string | undefined {
  if (value === undefined || (typeof value === 'string' && HEX_COLOR.test(value))) return value;
  throw refuse(name, value, 'six hex digits');
}

export function positive(value: unknown, name: string): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  throw refuse(name, value, 'a positive number');
}

export function text(value: unknown, name: string): string {
  if (typeof value === 'string') return value;
  throw refuse(name, value, 'a string');
}

/** CSS px as twips, up to the most Word takes. */
export function twips(value: unknown, name: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.min(Math.round(value * TWIPS_PER_PIXEL), MAX_TWIPS);
  throw refuse(name, value, 'a number of px from 0');
}

/** Points as the half points Word sizes text in, from 1 to the most it takes. */
export const halfPoints = (value: unknown): number | undefined =>
  value === undefined ? undefined : Math.min(Math.max(Math.round(positive(value, 'size') * 2), 1), MAX_HALF_POINTS);

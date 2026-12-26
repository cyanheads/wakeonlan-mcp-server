/**
 * @fileoverview Wait windows shared by the wake and check tools.
 * @module mcp-server/tools/wait-for-s
 */
import { z } from '@cyanheads/mcp-ts-core';

/** Leave room for the wake pre-probe and closing probe in a 60 s request. */
export const MAX_WAIT_S = 55;

/** Form clients send blanks or padded decimal digits for this integer field. */
export function waitForSeconds(defaultS: number) {
  return z.preprocess((value) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (!trimmed) return;
    return /^[0-9]+$/.test(trimmed) ? Number(trimmed) : value;
  }, z.number().int().min(0).max(MAX_WAIT_S).default(defaultS));
}

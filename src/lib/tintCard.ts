import type { CSSProperties } from 'react';

// The white → tint summary cards (All Customers, enquiries, testimonials…):
// their tint and number colour as CSS variables, so the Beauty theme can draw
// them dark (globals.css → .tint-card / .tint-num).
export const tintVars = (tint: string, num: string) => ({ '--tint': tint, '--num': num }) as CSSProperties;

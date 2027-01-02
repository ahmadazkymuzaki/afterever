import type { TemplateDefinition } from "./types";

/**
 * Redesigned templates waiting for approval (drawn only on `/demo/[code]`).
 * Cleared after full template catalog audit; ready for new bespoke pilots.
 */
export const REDESIGN_PILOTS: Record<string, Partial<TemplateDefinition>> = {};

export function isRedesignPilot(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(REDESIGN_PILOTS, code);
}

/** The template as the demo page should draw it: the pending redesign if there is one. */
export function withRedesignPilot(template: TemplateDefinition): TemplateDefinition {
  const pilot = REDESIGN_PILOTS[template.code];
  return pilot ? { ...template, ...pilot } : template;
}

import type { PlayerOptions } from '../types/options.js';
/**
 * Keep data-attribute JSON on a strict, data-only option surface. Script
 * loader options are intentionally excluded: executable configuration must
 * come from the trusted JavaScript API, not CMS-controlled markup.
 */
export declare function sanitizeInlineOptions(input: unknown): Partial<PlayerOptions>;
//# sourceMappingURL=InlineOptions.d.ts.map
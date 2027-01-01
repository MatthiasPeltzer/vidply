import type { Translator } from '../i18n/i18n.js';
export declare const TimeUtils: {
    formatTime(seconds: number, alwaysShowHours?: boolean): string;
    parseTime(timeString: string): number;
    formatDuration(seconds: number, i18n: Translator): string;
    formatPercentage(value: number, total: number): number;
    /** Visual offset from the live edge, e.g. "−12:34". */
    formatBehindLive(seconds: number): string;
};
//# sourceMappingURL=TimeUtils.d.ts.map
import { type TranslationData } from './translations.js';
declare global {
    interface Window {
        jsyaml?: {
            load(input: string): unknown;
        };
    }
}
/**
 * Shared store of loaded translations. Every player translates through its own
 * {@link Translator}, so players on one page can use different languages.
 */
declare class I18n {
    currentLanguage: string;
    translations: Record<string, TranslationData>;
    private loadingPromises;
    private builtInLanguageLoaders;
    constructor();
    setLanguage(lang: string): void;
    getLanguage(): string;
    ensureLanguage(lang: string): Promise<string | null>;
    t(key: string, replacements?: Record<string, string | number>): string;
    /** Look up `key` in `lang` with English as fallback; returns the key when unknown. */
    translate(lang: string, key: string, replacements?: Record<string, string | number>): string;
    addTranslation(lang: string, newTranslations: TranslationData): void;
    /**
     * Load a translation file from a URL. Bounded by an `AbortSignal.timeout`
     * (default 8s) plus an optional caller-supplied signal — typically the
     * Player's lifecycle controller — so a torn-down player does not keep
     * the request alive.
     */
    loadLanguageFromUrl(langCode: string, url: string, options?: {
        signal?: AbortSignal;
        timeoutMs?: number;
    }): Promise<unknown>;
    loadLanguagesFromUrls(languageMap: Record<string, string>, options?: {
        signal?: AbortSignal;
        timeoutMs?: number;
    }): Promise<void>;
}
export declare const i18n: I18n;
/**
 * Translations for one player: its own language and label overrides on top of
 * the shared store.
 */
export declare class Translator {
    private language;
    private readonly overrides;
    /**
     * @param overrides Custom labels by full key (`player.play`) or by short key
     *   (`play`, meaning `player.play`). Non-string values are ignored.
     */
    constructor(overrides?: unknown);
    setLanguage(lang: string): void;
    getLanguage(): string;
    t(key: string, replacements?: Record<string, string | number>): string;
}
export {};
//# sourceMappingURL=i18n.d.ts.map
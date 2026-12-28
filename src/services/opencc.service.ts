import type { ConverterFunction, DictGroup, DictLike, LocalePreset } from 'opencc-js/core';
import { ConverterBuilder } from 'opencc-js/core';
import * as Locale from 'opencc-js/preset';

export type OpenCCDirection = 's2t' | 't2s' | 's2twp' | 's2tw';

// OpenCC 上游 TWPhrases 含有「的士 -> 計程車」，在無斷詞的左至右最長比對下，
// 會把高頻助詞「的」搭配「士...」誤轉（例如「的士兵 -> 計程車兵」、「摩托车的士 -> 摩托車計程車」）。
// 排除此歧義詞條，同時保留無歧義的「出租车 / 出租車 -> 計程車」。
const TWP_UNSAFE_PHRASE_SOURCES = new Set(['的士']);

function filterUnsafeTwpDict(dict: DictLike): DictLike {
  if (typeof dict === 'string') {
    return dict
      .split('|')
      .filter((entry) => {
        const sep = entry.indexOf(' ');
        const source = sep === -1
          ? entry
          : entry.slice(0, sep);
        return !TWP_UNSAFE_PHRASE_SOURCES.has(source);
      })
      .join('|');
  }
  return dict.filter(([source]) => !TWP_UNSAFE_PHRASE_SOURCES.has(source));
}

function filterUnsafeTwpGroup(group: DictGroup): DictGroup {
  return group.map(filterUnsafeTwpDict);
}

let safeConverterFactory: ReturnType<typeof ConverterBuilder> | null = null;
let s2tConverter: ConverterFunction | null = null;
let s2twConverter: ConverterFunction | null = null;
let t2sConverter: ConverterFunction | null = null;

function getConverterBuilder() {
  if (!safeConverterFactory) {
    const rawLocale = Locale as unknown as LocalePreset;
    const rawS2twp = rawLocale.configs?.s2twp;
    const safeLocale: LocalePreset = {
      ...rawLocale,
      to: {
        ...rawLocale.to,
        twp: rawLocale.to.twp.map(filterUnsafeTwpGroup),
      },
      configs: rawLocale.configs && rawS2twp
        ? {
            ...rawLocale.configs,
            s2twp: {
              ...rawS2twp,
              conversionChain: rawS2twp.conversionChain.map(filterUnsafeTwpGroup),
            },
          }
        : rawLocale.configs,
    };
    safeConverterFactory = ConverterBuilder(safeLocale);
  }
  return safeConverterFactory;
}

const PUNCTUATION_MAP: Record<string, string> = {
  '\u201C': '\u300C', // “ -> 「
  '\u201D': '\u300D', // ” -> 」
  '\u2018': '\u300E', // ‘ -> 『
  '\u2019': '\u300F', // ’ -> 』
};

export function convertOpenCC(text: string, direction: OpenCCDirection): string {
  if (!text) {
    return '';
  }
  if (direction === 's2t' || direction === 's2twp') {
    if (!s2tConverter) {
      s2tConverter = getConverterBuilder()({ from: 'cn', to: 'twp' });
    }
    return s2tConverter(text);
  }
  if (direction === 's2tw') {
    if (!s2twConverter) {
      s2twConverter = getConverterBuilder()({ from: 'cn', to: 'tw' });
    }
    return s2twConverter(text);
  }
  if (!t2sConverter) {
    t2sConverter = getConverterBuilder()({ from: 'tw', to: 'cn' });
  }
  return t2sConverter(text);
}

/**
 * Converts curly quotation marks (“ ” ‘ ’) into Traditional Chinese corner brackets (「 」 『 』).
 */
export function convertPunctuation(text: string): string {
  if (!text) {
    return '';
  }
  return text.replace(/[\u201C\u201D\u2018\u2019]/g, ch => PUNCTUATION_MAP[ch] ?? ch);
}

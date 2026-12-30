import type { ConverterFunction, DictGroup, DictLike, LocalePreset } from 'opencc-js/core';
import { ConverterBuilder } from 'opencc-js/core';
import * as cn2tPreset from 'opencc-js/preset/cn2t';
import * as t2cnPreset from 'opencc-js/preset/t2cn';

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
    const cn2t = cn2tPreset as unknown as LocalePreset;
    const t2cn = t2cnPreset as unknown as LocalePreset;
    const rawS2twp = cn2t.configs?.s2twp;
    const rawS2tw = cn2t.configs?.s2tw;
    const rawTw2s = t2cn.configs?.tw2s;
    const configs: NonNullable<LocalePreset['configs']> = {};
    if (rawS2tw) {
      configs.s2tw = rawS2tw;
    }
    if (rawTw2s) {
      configs.tw2s = rawTw2s;
    }
    if (rawS2twp) {
      configs.s2twp = {
        ...rawS2twp,
        conversionChain: rawS2twp.conversionChain.map(filterUnsafeTwpGroup),
      };
    }
    const safeLocale: LocalePreset = {
      from: {
        cn: cn2t.from.cn,
        tw: t2cn.from.tw,
      },
      to: {
        cn: t2cn.to.cn,
        tw: cn2t.to.tw,
        twp: cn2t.to.twp.map(filterUnsafeTwpGroup),
      },
      configs,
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

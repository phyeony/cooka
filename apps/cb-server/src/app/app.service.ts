import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): { status: string } {
    return { status: 'ok' };
  }

  async getCards(): Promise<{ cards: any[] }> {
    // Engine core types aligned with docs/prds/mvp.md and docs/rules/ko.md
    // Rule references are embedded in comments like [rule:section]

    type Id = string;
    type Color = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE' | 'PURPLE' | 'PURE' | 'MIX';

    type CardType = 'COOKIE' | 'ITEM' | 'TRAP' | 'STAGE';

    interface Card {
      id: Id; // unique runtime id (instance)
      number: string; // set/number
      name: string;
      type: CardType;
      color: Color;
      cost?: number;
      hp?: number; // for cookies
      lv?: number; // for cookies
      text?: string; // effect text; parse later
      rarity?: string;
      imageUrl: string;
    }

    // Public card list source
    const CARDS_URL = 'https://cookierunbraverse.com/cardList/card.json';

    // Map energy type to engine colors
    function parseColors(energyType?: string): Color[] {
      if (!energyType) return [];
      const s = energyType.toLowerCase();
      const colors: Color[] = [];
      if (s.includes('red')) colors.push('RED');
      if (s.includes('yellow')) colors.push('YELLOW');
      if (s.includes('green')) colors.push('GREEN');
      if (s.includes('blue')) colors.push('BLUE');
      if (s.includes('purple')) colors.push('PURPLE');
      if (s.includes('pure')) colors.push('PURE');
      if (s.includes('mix') && !colors.includes('PURE')) colors.push('MIX');
      return colors;
    }

    function parseColor(energyType?: string): Color {
      if (!energyType) return undefined;
      return energyType.toUpperCase() as Color;
    }


    function toCardType(
      cardType?: string,
      cardTypeTitle?: string
    ): CardType | undefined {
      const raw = (cardTypeTitle || cardType || '').toUpperCase();
      switch (raw) {
        case 'COOKIE':
        case 'ITEM':
        case 'TRAP':
        case 'STAGE':
          return raw as CardType;
        default:
          return undefined;
      }
    }

    function parseLevel(
      cardLevelTitle?: string,
      cardLevel?: string
    ): number | undefined {
      if (cardLevelTitle) {
        const n = parseInt(String(cardLevelTitle).replace(/[^0-9]/g, ''), 10);
        if (!Number.isNaN(n)) return n;
      }
      if (cardLevel) {
        const m = String(cardLevel).match(/level(\d+)/i);
        if (m) return parseInt(m[1], 10);
      }
      return undefined;
    }

    function parseHp(hp?: unknown): number | undefined {
      if (hp == null) return undefined;
      const n =
        typeof hp === 'number'
          ? hp
          : parseInt(String(hp).replace(/[^0-9-]/g, ''), 10);
      return Number.isNaN(n) ? undefined : n;
    }

    function stripHtml(html?: string): string | undefined {
      if (!html) return undefined;
      return html
        .replace(/<br\s*\/?>(\s*)/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .trim();
    }

    function chooseId(entry: any): string {
      return (
        entry?.field_cardNo_suyeowsc ||
        (entry?.elementId != null ? String(entry.elementId) : null) ||
        (entry?.id != null ? String(entry.id) : '')
      );
    }

    function chooseNumber(entry: any): string {
      return entry?.field_cardNo_suyeowsc || '';
    }

    function chooseRarity(entry: any): string | undefined {
      return entry?.field_rare_tzsrperf || entry?.field_grade || undefined;
    }

    // Fetch and map the remote list to our Card[]
    async function fetchCards(): Promise<Card[]> {
      const res = await fetch(CARDS_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Failed to fetch cards: ${res.status}`);
      const data = await res.json();
      const list: any[] = Array.isArray(data)
        ? data
        : data?.data || data?.items || [];
      if (!Array.isArray(list)) return [];

      const mapped: Card[] = list
        .map((e) => {
          const type = toCardType(e.cardType, e.cardTypeTitle);
          if (!type) return null;
          const color = parseColor(e.energyType);
          const card: Card = {
            id: chooseId(e),
            number: chooseNumber(e),
            name: e.title || '',
            type,
            color,
            hp: parseHp(e.field_hp_zbxcocvx),
            lv: parseLevel(e.cardLevelTitle, e.cardLevel),
            text: stripHtml(e.field_cardDesc),
            rarity: chooseRarity(e),
            imageUrl: e.cardImage
          };
          return card;
        })
        .filter(Boolean) as Card[];

      return mapped;
    }

    // Optional simple in-memory cache for session use
    let _cardsCache: Card[] | null = null;
    async function getCards(): Promise<Card[]> {
      if (_cardsCache) return _cardsCache;
      _cardsCache = await fetchCards();
      return _cardsCache;
    }

    const res = await getCards();

    return { cards: res };
  }
}

import { Card } from '../cards/schemas/card.schema';

/**
 * Utility class for transforming card data
 */
export class CardDataTransformer {
  /**
   * Transform raw API card data to our schema format
   */
  static transformApiCardData(cardData: any): Partial<Card> {
    
    return {
      id: cardData.id,
      name: cardData.name || `Unknown Card ${cardData.id}`,
      type: cardData.cardType,
      color: cardData.energyType,
    //   ...((cardData.field_hp_zbxcocvx !== '-' && cardData.field_hp_zbxcocvx) && { hp: parseInt(cardData.field_hp_zbxcocvx, 10) }),
      description:  cardData.field_cardDesc,
      level: parseInt(cardData.cardLevelTitle || '0', 10),
      rarity: cardData.rarity || 'Common',
      imageUrl: cardData.imageUrl || '',
      lastUpdated: new Date()
    };
  }

}

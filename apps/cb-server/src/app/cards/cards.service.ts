import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import axios from 'axios';
import { Card, CardDocument } from './schemas/card.schema';
import { CardDataTransformer } from '../utils/card-transformer.util';

@Injectable()
export class CardsService {
  private readonly logger = new Logger(CardsService.name);
  private readonly COOKIE_RUN_API_URL = 'https://cookierunbraverse.com/cardList/card.json';
  
  constructor(
    @InjectModel(Card.name) private cardModel: Model<CardDocument>,
  ) {}

  async findAll(): Promise<Card[]> {
    return this.cardModel.find().exec();
  }

  async findById(id: string): Promise<Card> {
    return this.cardModel.findOne({ id }).exec();
  }


  async hardRefreshCards(): Promise<{ success: boolean; message: string; updated: number; total: number }> {
    try {
      // Official Cookie Run API URL with timestamp to avoid caching
      const response = await axios.get(this.COOKIE_RUN_API_URL, {
        params: {
          _: new Date().getTime()
        }
      });
      
      if (!response.data || !Array.isArray(response.data)) {
        throw new Error('Invalid data format from Cookie Run API');
      }

      const cards = response.data;
      this.logger.log(`Fetched ${cards.length} cards from Cookie Run API`);
      
      let updatedCount = 0;

        // Clear existing cards
        await this.cardModel.deleteMany();

      const newCards = [];
      for (const cardData of cards) {
        if (!cardData.id) {
          this.logger.warn(`Skipping card without ID: ${JSON.stringify(cardData)}`);
          continue;
        }
        
        // Transform API data to our schema format
        const cardUpdate = CardDataTransformer.transformApiCardData(cardData);
        newCards.push(cardUpdate);
        updatedCount++;
      }

      await this.cardModel.insertMany(newCards);

      this.logger.log(`Successfully updated ${updatedCount} cards`);
      return {
        success: true,
        message: `Successfully refreshed ${updatedCount} cards from Cookie Run API`,
        updated: updatedCount,
        total: cards.length
      };
      
    } catch (error) {
      this.logger.error(`Failed to refresh cards: ${error.message}`, error.stack);
      throw error;
    }
  }

  async refreshCards(): Promise<{ success: boolean; message: string; updated: number; total: number }> {
    try {
      // Official Cookie Run API URL with timestamp to avoid caching
      const response = await axios.get(this.COOKIE_RUN_API_URL, {
        params: {
          _: new Date().getTime()
        }
      });
      
      if (!response.data || !Array.isArray(response.data)) {
        throw new Error('Invalid data format from Cookie Run API');
      }

      const cards = response.data;
      this.logger.log(`Fetched ${cards.length} cards from Cookie Run API`);
      
      let updatedCount = 0;

      // Process and update each card
      for (const cardData of cards) {
        if (!cardData.id) {
          this.logger.warn(`Skipping card without ID: ${JSON.stringify(cardData)}`);
          continue;
        }
        
        // Transform API data to our schema format
        const cardUpdate = CardDataTransformer.transformApiCardData(cardData);
        
        // Update if exists, otherwise create
        await this.cardModel.findOneAndUpdate(
          { id: cardData.id },
          cardUpdate,
          { upsert: true, new: true }
        );
        
        updatedCount++;
      }
      
      this.logger.log(`Successfully updated ${updatedCount} cards`);
      return {
        success: true,
        message: `Successfully refreshed ${updatedCount} cards from Cookie Run API`,
        updated: updatedCount,
        total: cards.length
      };
      
    } catch (error) {
      this.logger.error(`Failed to refresh cards: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get the last time the card data was refreshed
   */
  async getLastRefreshTime(): Promise<Date | null> {
    const latestCard = await this.cardModel
      .findOne()
      .sort({ lastUpdated: -1 })
      .select('lastUpdated')
      .exec();
    
    return latestCard ? latestCard.lastUpdated : null;
  }

  /**
   * Get summary statistics of card data
   */
  async getCardStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    byRarity: Record<string, number>;
    byColor: Record<string, number>;
    lastUpdated: Date | null;
  }> {
    const [total, byType, byRarity, byColor, lastUpdated] = await Promise.all([
      this.cardModel.countDocuments().exec(),
      this.cardModel.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 } } }
      ]).exec(),
      this.cardModel.aggregate([
        { $group: { _id: '$rarity', count: { $sum: 1 } } }
      ]).exec(),
      this.cardModel.aggregate([
        { $group: { _id: '$color', count: { $sum: 1 } } }
      ]).exec(),
      this.getLastRefreshTime()
    ]);

    const formatAggregateResult = (result) => 
      result.reduce((acc, { _id, count }) => ({ ...acc, [_id]: count }), {});

    return {
      total,
      byType: formatAggregateResult(byType),
      byRarity: formatAggregateResult(byRarity),
      byColor: formatAggregateResult(byColor),
      lastUpdated
    };
  }
}

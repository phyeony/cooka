import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CardsService } from './cards.service';

@Injectable()
export class CardSchedulerService {
  private readonly logger = new Logger(CardSchedulerService.name);
  
  constructor(private readonly cardsService: CardsService) {}
  
  // Run every day at 3:00 AM
//   @Cron('0 3 * * *')
//   async handleCardRefresh() {
//     this.logger.log('Starting scheduled card refresh...');
//     try {
//       const result = await this.cardsService.refreshCards();
//       this.logger.log(`Scheduled card refresh completed: ${result.updated} cards updated`);
//     } catch (error) {
//       this.logger.error(`Scheduled card refresh failed: ${error.message}`, error.stack);
//     }
//   }
}

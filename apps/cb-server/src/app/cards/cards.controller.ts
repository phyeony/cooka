import { Controller, Get, Post, HttpStatus, HttpException, Param } from '@nestjs/common';
import { CardsService } from './cards.service';

@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Get()
  async getAllCards() {
    return this.cardsService.findAll();
  }

  @Get('stats')
  async getCardStats() {
    return this.cardsService.getCardStats();
  }

  @Get(':id')
  async getCardById(@Param('id') id: string) {
    const card = await this.cardsService.findById(id);
    if (!card) {
      throw new HttpException('Card not found', HttpStatus.NOT_FOUND);
    }
    return card;
  }

  @Post('refresh')
  async refreshCards() {
    try {
      const result = await this.cardsService.refreshCards();
      return {
        ...result,
        timestamp: new Date()
      };
    } catch (error) {
      throw new HttpException(
        `Failed to refresh cards: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post('hard-refresh')
  async hardRefreshCards() {
    try {
      const result = await this.cardsService.hardRefreshCards();
      return {
        ...result,
        timestamp: new Date()
      };
    } catch (error) {
      throw new HttpException(
        `Failed to hard refresh cards: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

}

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { CardSchedulerService } from './card-scheduler.service';
import { Card, CardSchema } from './schemas/card.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Card.name, schema: CardSchema }]),
    ScheduleModule.forRoot(),
  ],
  controllers: [CardsController],
  providers: [CardsService, CardSchedulerService],
  exports: [CardsService],
})
export class CardsModule {}

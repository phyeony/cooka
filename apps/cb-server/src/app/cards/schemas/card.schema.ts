import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CardDocument = Card & Document;

@Schema()
export class Card {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true })
  name: string;

  @Prop()
  type: string;

  @Prop()
  color: string;

  @Prop()
  hp: number;

  @Prop()
  cost: number;

  @Prop()
  level: number;

  @Prop()
  rarity: string;

  @Prop()
  cardNumber: string;

  @Prop()
  description: string;

  @Prop({ type: Object })
  metadata: Record<string, any>;

  @Prop()
  imageUrl: string;

  @Prop()
  lastUpdated: Date;
}

export const CardSchema = SchemaFactory.createForClass(Card);

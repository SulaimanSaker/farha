import { IsIn } from 'class-validator';

export const LANGS = ['en', 'ar'] as const;
export type Lang = (typeof LANGS)[number];

export class LangQuery {
  @IsIn(LANGS)
  lang: Lang = 'en';
}

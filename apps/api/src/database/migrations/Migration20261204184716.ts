import { Migration } from '@mikro-orm/migrations';

export class Migration20261204184716 extends Migration {

  override name = 'Migration20261204184716';

  override up(): void | Promise<void> {
    this.addSql(`alter table "product" add "search_text" text not null default '';`);
    this.addSql(`create index "product_price_fils_index" on "product" ("price_fils");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index "product_price_fils_index";`);
    this.addSql(`alter table "product" drop column "search_text";`);
  }

}

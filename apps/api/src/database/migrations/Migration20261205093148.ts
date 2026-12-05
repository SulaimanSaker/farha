import { Migration } from '@mikro-orm/migrations';

export class Migration20261205093148 extends Migration {

  override name = 'Migration20261205093148';

  override up(): void | Promise<void> {
    this.addSql(`create table "cart" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "token_hash" varchar(64) not null, "expires_at" timestamptz not null);`);
    this.addSql(`alter table "cart" add constraint "cart_token_hash_unique" unique ("token_hash");`);

    this.addSql(`create table "cart_item" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "cart_id" int not null, "variant_id" int not null, "wrap_id" int null, "card_message" varchar(120) null, "quantity" int not null);`);
    this.addSql(`create index "cart_item_cart_id_index" on "cart_item" ("cart_id");`);

    this.addSql(`alter table "cart_item" add constraint "cart_item_cart_id_foreign" foreign key ("cart_id") references "cart" ("id") on delete cascade;`);
    this.addSql(`alter table "cart_item" add constraint "cart_item_variant_id_foreign" foreign key ("variant_id") references "product_variant" ("id") on delete cascade;`);
    this.addSql(`alter table "cart_item" add constraint "cart_item_wrap_id_foreign" foreign key ("wrap_id") references "gift_wrap" ("id") on delete restrict;`);
    this.addSql(`alter table "cart_item" add constraint "cart_item_quantity_check" check (quantity between 1 and 10);`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "cart_item" drop constraint "cart_item_cart_id_foreign";`);

    this.addSql(`drop table if exists "cart" cascade;`);
    this.addSql(`drop table if exists "cart_item" cascade;`);
  }

}

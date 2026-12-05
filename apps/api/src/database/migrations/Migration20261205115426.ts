import { Migration } from '@mikro-orm/migrations';

export class Migration20261205115426 extends Migration {

  override name = 'Migration20261205115426';

  override up(): void | Promise<void> {
    this.addSql(`create table "order" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "number" varchar(13) not null, "language" text not null, "sender_name" varchar(100) null, "sender_email" varchar(254) null, "recipient_name" varchar(100) null, "emirate" varchar(255) null, "address" varchar(300) null, "total_fils" int not null, "status" text not null, "payment_status" text not null, "hold_expires_at" timestamptz not null, "stock_released_at" timestamptz null);`);
    this.addSql(`create index "order_created_at_index" on "order" ("created_at");`);
    this.addSql(`alter table "order" add constraint "order_number_unique" unique ("number");`);
    this.addSql(`create index "order_hold_expires_at_index" on "order" ("hold_expires_at");`);

    this.addSql(`create table "order_item" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "order_id" int not null, "variant_id" int null, "product_slug" varchar(255) not null, "sku" varchar(255) not null, "name_en" varchar(255) not null, "name_ar" varchar(255) not null, "variant_name_en" varchar(255) null, "variant_name_ar" varchar(255) null, "price_fils" int not null, "wrap_name_en" varchar(255) null, "wrap_name_ar" varchar(255) null, "wrap_price_fils" int not null, "card_message" varchar(120) null, "quantity" int not null);`);
    this.addSql(`create index "order_item_order_id_index" on "order_item" ("order_id");`);

    this.addSql(`alter table "cart" add "order_id" int null;`);
    this.addSql(`alter table "cart" add constraint "cart_order_id_foreign" foreign key ("order_id") references "order" ("id") on delete restrict;`);
    this.addSql(`create index "cart_expires_at_index" on "cart" ("expires_at");`);
    this.addSql(`alter table "cart" add constraint "cart_order_id_unique" unique ("order_id");`);

    this.addSql(`alter table "order" add constraint "order_total_fils_check" check (total_fils >= 0);`);
    this.addSql(`alter table "order" add constraint "order_language_check" check ("language" in ('en', 'ar'));`);
    this.addSql(`alter table "order" add constraint "order_status_check" check ("status" in ('placed', 'packed', 'shipped', 'delivered', 'cancelled'));`);
    this.addSql(`alter table "order" add constraint "order_payment_status_check" check ("payment_status" in ('unpaid', 'paid'));`);

    this.addSql(`alter table "order_item" add constraint "order_item_order_id_foreign" foreign key ("order_id") references "order" ("id") on delete cascade;`);
    this.addSql(`alter table "order_item" add constraint "order_item_variant_id_foreign" foreign key ("variant_id") references "product_variant" ("id") on delete set null;`);
    this.addSql(`alter table "order_item" add constraint "order_item_price_fils_check" check (price_fils >= 0);`);
    this.addSql(`alter table "order_item" add constraint "order_item_wrap_price_fils_check" check (wrap_price_fils >= 0);`);
    this.addSql(`alter table "order_item" add constraint "order_item_quantity_check" check (quantity between 1 and 10);`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "cart" drop constraint "cart_order_id_foreign";`);
    this.addSql(`alter table "order_item" drop constraint "order_item_order_id_foreign";`);

    this.addSql(`drop table if exists "order" cascade;`);
    this.addSql(`drop table if exists "order_item" cascade;`);

    this.addSql(`drop index "cart_expires_at_index";`);
    this.addSql(`alter table "cart" drop constraint "cart_order_id_unique";`);
    this.addSql(`alter table "cart" drop column "order_id";`);
  }

}

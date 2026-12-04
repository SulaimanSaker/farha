import { Migration } from '@mikro-orm/migrations';

export class Migration20261204170247 extends Migration {

  override name = 'Migration20261204170247';

  override up(): void | Promise<void> {
    this.addSql(`create table "gift_wrap" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "slug" varchar(255) not null, "name_en" varchar(255) not null, "name_ar" varchar(255) not null, "price_fils" int not null, "is_active" boolean not null default true);`);
    this.addSql(`alter table "gift_wrap" add constraint "gift_wrap_slug_unique" unique ("slug");`);

    this.addSql(`create table "product" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "slug" varchar(255) not null, "name_en" varchar(255) not null, "name_ar" varchar(255) not null, "description_en" text not null, "description_ar" text not null, "price_fils" int not null, "is_active" boolean not null default true);`);
    this.addSql(`alter table "product" add constraint "product_slug_unique" unique ("slug");`);

    this.addSql(`create table "product_variant" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "product_id" int not null, "sku" varchar(255) not null, "name_en" varchar(255) not null, "name_ar" varchar(255) not null, "color_hex" varchar(7) null, "stock" int not null);`);
    this.addSql(`create index "product_variant_product_id_index" on "product_variant" ("product_id");`);
    this.addSql(`alter table "product_variant" add constraint "product_variant_sku_unique" unique ("sku");`);

    this.addSql(`create table "product_image" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "product_id" int not null, "variant_id" int null, "path" varchar(255) not null, "alt_en" varchar(255) not null, "alt_ar" varchar(255) not null, "position" int not null);`);
    this.addSql(`create index "product_image_variant_id_index" on "product_image" ("variant_id");`);
    this.addSql(`alter table "product_image" add constraint "product_image_product_id_position_unique" unique ("product_id", "position");`);

    this.addSql(`create table "tag" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "type" text not null, "slug" varchar(255) not null, "name_en" varchar(255) not null, "name_ar" varchar(255) not null);`);
    this.addSql(`alter table "tag" add constraint "tag_type_slug_unique" unique ("type", "slug");`);

    this.addSql(`create table "product_tags" ("product_id" int not null, "tag_id" int not null, primary key ("product_id", "tag_id"));`);
    this.addSql(`create index "product_tags_tag_id_index" on "product_tags" ("tag_id");`);

    this.addSql(`alter table "gift_wrap" add constraint "gift_wrap_price_fils_check" check (price_fils >= 0);`);

    this.addSql(`alter table "product" add constraint "product_price_fils_check" check (price_fils > 0);`);

    this.addSql(`alter table "product_variant" add constraint "product_variant_product_id_foreign" foreign key ("product_id") references "product" ("id") on delete cascade;`);
    this.addSql(`alter table "product_variant" add constraint "product_variant_stock_check" check (stock >= 0);`);

    this.addSql(`alter table "product_image" add constraint "product_image_product_id_foreign" foreign key ("product_id") references "product" ("id") on delete cascade;`);
    this.addSql(`alter table "product_image" add constraint "product_image_variant_id_foreign" foreign key ("variant_id") references "product_variant" ("id") on delete set null;`);
    this.addSql(`alter table "product_image" add constraint "product_image_position_check" check (position >= 0);`);

    this.addSql(`alter table "tag" add constraint "tag_type_check" check ("type" in ('recipient', 'occasion', 'mood'));`);

    this.addSql(`alter table "product_tags" add constraint "product_tags_product_id_foreign" foreign key ("product_id") references "product" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "product_tags" add constraint "product_tags_tag_id_foreign" foreign key ("tag_id") references "tag" ("id") on update cascade on delete cascade;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "product_variant" drop constraint "product_variant_product_id_foreign";`);
    this.addSql(`alter table "product_image" drop constraint "product_image_product_id_foreign";`);
    this.addSql(`alter table "product_tags" drop constraint "product_tags_product_id_foreign";`);
    this.addSql(`alter table "product_image" drop constraint "product_image_variant_id_foreign";`);
    this.addSql(`alter table "product_tags" drop constraint "product_tags_tag_id_foreign";`);

    this.addSql(`drop table if exists "gift_wrap" cascade;`);
    this.addSql(`drop table if exists "product" cascade;`);
    this.addSql(`drop table if exists "product_variant" cascade;`);
    this.addSql(`drop table if exists "product_image" cascade;`);
    this.addSql(`drop table if exists "tag" cascade;`);
    this.addSql(`drop table if exists "product_tags" cascade;`);
  }

}

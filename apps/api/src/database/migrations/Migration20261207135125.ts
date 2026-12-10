import { Migration } from '@mikro-orm/migrations';

export class Migration20261207135125 extends Migration {

  override name = 'Migration20261207135125';

  override up(): void | Promise<void> {
    this.addSql(`create table "farfoor_usage" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "day" date not null, "messages" int not null);`);
    this.addSql(`alter table "farfoor_usage" add constraint "farfoor_usage_day_unique" unique ("day");`);

    this.addSql(`alter table "farfoor_usage" add constraint "farfoor_usage_messages_check" check (messages > 0);`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "farfoor_usage" cascade;`);
  }

}

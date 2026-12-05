import { Migration } from '@mikro-orm/migrations';

export class Migration20261205133442 extends Migration {

  override name = 'Migration20261205133442';

  override up(): void | Promise<void> {
    this.addSql(`create table "payment" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "order_id" int not null, "session_id" varchar(255) not null, "payment_intent_id" varchar(255) null, "amount_fils" int not null, "state" text not null);`);
    this.addSql(`alter table "payment" add constraint "payment_order_id_unique" unique ("order_id");`);
    this.addSql(`alter table "payment" add constraint "payment_session_id_unique" unique ("session_id");`);
    this.addSql(`create index "payment_state_index" on "payment" ("state");`);

    this.addSql(`alter table "order" drop constraint "order_payment_status_check";`);
    this.addSql(`alter table "order" add constraint "order_payment_status_check" check ("payment_status" in ('unpaid', 'paid', 'refunded'));`);

    this.addSql(`alter table "payment" add constraint "payment_order_id_foreign" foreign key ("order_id") references "order" ("id") on delete restrict;`);
    this.addSql(`alter table "payment" add constraint "payment_amount_fils_check" check (amount_fils >= 0);`);
    this.addSql(`alter table "payment" add constraint "payment_state_check" check ("state" in ('open', 'paid', 'closed', 'mismatch', 'refund_due', 'refunded'));`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "payment" cascade;`);

    this.addSql(`alter table "order" drop constraint "order_payment_status_check";`);
    this.addSql(`alter table "order" add constraint "order_payment_status_check" check ("payment_status" in ('unpaid', 'paid'));`);
  }

}

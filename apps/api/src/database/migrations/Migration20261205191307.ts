import { Migration } from '@mikro-orm/migrations';

export class Migration20261205191307 extends Migration {

  override name = 'Migration20261205191307';

  override up(): void | Promise<void> {
    this.addSql(`create table "staff_user" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "email" varchar(254) not null, "password_hash" varchar(255) null, "role" text not null);`);
    this.addSql(`alter table "staff_user" add constraint "staff_user_email_unique" unique ("email");`);

    this.addSql(`create table "staff_session" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "token_hash" varchar(64) not null, "user_id" int not null, "expires_at" timestamptz not null);`);
    this.addSql(`alter table "staff_session" add constraint "staff_session_token_hash_unique" unique ("token_hash");`);
    this.addSql(`create index "staff_session_expires_at_index" on "staff_session" ("expires_at");`);

    this.addSql(`alter table "staff_user" add constraint "staff_user_password_hash_check" check ((role = 'DEMO') = (password_hash is null));`);
    this.addSql(`alter table "staff_user" add constraint "staff_user_role_check" check ("role" in ('ADMIN', 'DEMO'));`);

    this.addSql(`alter table "staff_session" add constraint "staff_session_user_id_foreign" foreign key ("user_id") references "staff_user" ("id") on delete cascade;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "staff_session" drop constraint "staff_session_user_id_foreign";`);

    this.addSql(`drop table if exists "staff_user" cascade;`);
    this.addSql(`drop table if exists "staff_session" cascade;`);
  }

}

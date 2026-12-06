import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { MAX_STAFF_EMAIL_CHARACTERS, STAFF_ROLES } from '../auth-limits.js';

const StaffUserSchema = defineEntity({
  name: 'StaffUser',
  properties: {
    ...commonProperties(),
    // Lower case, so that one address is one account.
    email: p.string().length(MAX_STAFF_EMAIL_CHARACTERS).unique(),
    // An admin always has one, and the demo account never does.
    passwordHash: p.string().nullable().check("(role = 'DEMO') = (password_hash is null)"),
    role: p.enum(STAFF_ROLES),
  },
});

export class StaffUser extends StaffUserSchema.class {}
StaffUserSchema.setClass(StaffUser);

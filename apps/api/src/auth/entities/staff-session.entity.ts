import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { StaffUser } from './staff-user.entity.js';

const StaffSessionSchema = defineEntity({
  name: 'StaffSession',
  properties: {
    ...commonProperties(),
    // Only a hash, so that reading the database does not give anyone a session.
    tokenHash: p.string().length(64).unique(),
    user: () => p.manyToOne(StaffUser).deleteRule('cascade'),
    expiresAt: p.datetime().index(),
  },
});

export class StaffSession extends StaffSessionSchema.class {}
StaffSessionSchema.setClass(StaffSession);

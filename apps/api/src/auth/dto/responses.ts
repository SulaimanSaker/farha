import type { StaffRole } from '../auth-limits.js';

/** Who is logged in. The web app keeps a copy of this shape. */
export interface StaffResponse {
  role: StaffRole;
  /** Null for the demo account, which is nobody's. */
  email: string | null;
}

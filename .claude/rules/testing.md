# Testing standards

- A feature is not done without tests for its behavior.
- A bug fix starts with a test that fails because of the bug.
- Unit test business rules: totals, stock, order status changes, permissions.
- Integration test API endpoints against a real PostgreSQL database, not a mock.
- Always cover these: no overselling, held stock released exactly once, client prices ignored, `DEMO` cannot write,
  `DEMO` sees masked data, the Stripe webhook handles a repeated event.
- A test of a safeguard (lock, permission, signature, limit) must be seen to fail without
  it.
- Never delete, skip or weaken a test to make a build pass. Say why it fails.
- Run the tests before saying a task is complete, and report the real result.

# ADR 0003: Side effects run through Payload's jobs queue as a transactional outbox

Date: 2026-12-05   Status: accepted

## Context

Emails, courier calls, analytics and WhatsApp messages (P2) are side effects
of a database change (an order placed, a status moved). If a request fails
halfway, those side effects must not be lost, and must not fire twice when
the request is retried (D19).

## Decision

Every side effect is enqueued as a Payload job in the same transaction as
the change it follows. Vercel Cron (every minute) and Next's `after()` both
run the queue. Each job handler is idempotent: safe to run twice for the
same input, keyed the way its provider expects (06, D19).

## Alternatives

- **Fire side effects inline, after the database commit:** rejected — a
  crash between commit and the side effect silently drops it, with no
  record that it was ever supposed to happen.
- **A separate message queue** (SQS, a Redis stream): rejected for P1 — more
  infrastructure to run and monitor than the order volume justifies; revisit
  if Payload's jobs queue becomes a bottleneck.

## Consequences

- Nothing is lost or double-sent when a request fails partway, at the cost
  of side effects being eventually consistent (up to the cron interval)
  rather than synchronous.
- Every job handler needs its own idempotency key and a test that runs it
  twice.

# ADR 0002: Customers and staff sign in through two different systems

Date: 2026-12-05   Status: accepted

## Context

Customers and staff have very different auth needs: customers want a
frictionless, mostly-guest checkout (D15); staff need lockout, long sessions
and a required second factor to protect orders, pricing and production data
(08 §9, D18).

## Decision

- **Customers** sign in with Better Auth's email magic-link plugin, database
  sessions in the same PostgreSQL. Accounts are optional and a P1 *Should*
  (D15) — most cash-on-delivery buyers won't create one.
- **Staff** sign in to `/admin` with Payload's own auth: lockout, 8-hour
  sessions and a required second factor land in ADM-01, which this story
  does not implement — F-01 only adds the minimal `Staff` collection
  (`auth: true`, no custom fields) so the admin boots.

The two systems never share a session or a user table.

## Alternatives

- **One auth system for both** (e.g. Payload auth for customers too, or
  Better Auth for staff): rejected — customers need guest checkout and a
  low-friction magic link; staff need lockout, roles and 2FA. Forcing one
  system onto both would either weaken staff security or add checkout
  friction for customers.
- **A third-party identity provider** (Auth0, Clerk) for one or both:
  rejected for P1 — extra vendor, extra cost, and Payload already ships a
  generated, access-controlled admin with its own auth.

## Consequences

- Two session mechanisms to reason about in code and in security review —
  kept separate deliberately, so a customer session can never read or act on
  staff-only data, and vice versa.
- `Staff` starts bare in F-01; ADM-01 adds roles, audit and the second
  factor before any real staff member signs in.

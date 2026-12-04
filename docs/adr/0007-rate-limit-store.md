# ADR 0007: Upstash Redis backs rate limiting, with Vercel Firewall in front

Date: 2026-12-05   Status: accepted

## Context

Vercel functions are serverless and stateless between invocations, so a
rate limiter needs shared state somewhere else — reachable from every
region the app deploys to, fast enough not to add meaningful latency to
every request (08 §1, §9).

## Decision

`@upstash/ratelimit` against Upstash Redis is the keyed limiter (by IP,
account or phone number, depending on the endpoint) for sign-in, checkout,
webhooks and other sensitive or expensive routes (08 §9's starting values).
Vercel Firewall rules sit in front as a coarser, infrastructure-level layer
against obvious abuse (floods, known bad IPs) before a request reaches the
function at all.

## Alternatives

- **In-memory counters in the function:** rejected — serverless instances
  are not shared and are recycled, so counts reset constantly and give no
  real protection.
- **Rely on Vercel Firewall alone:** rejected — it protects the edge, not
  per-account or per-phone-number limits that the application layer
  understands (e.g. "five OTP requests per phone per hour").

## Consequences

- Every sensitive route goes through the shared `route()` wrapper (F-06)
  so the rate-limit check is never forgotten on a new handler.
- Upstash Redis is a dependency the app cannot run sensitive routes without;
  F-03 provisions it alongside the database and buckets.

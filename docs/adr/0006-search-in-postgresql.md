# ADR 0006: Search runs in PostgreSQL, not a dedicated search engine

Date: 2026-12-05   Status: accepted

## Context

Customers need to find artworks by title, artist, tag and synonym, in
Arabic and English, with typo tolerance. The catalog is indicatively
150–300 pieces at launch (D01) — a scale PostgreSQL's own text search
handles well (06 §13).

## Decision

A generated `searchText` column, maintained by a hook from each artwork's
titles (both locales), artist name, tag names and synonyms, normalized the
same way as query input (shared `normalize()`). Artwork search ranks exact
title match, then prefix, then `pg_trgm` similarity (GIN index), over
published artworks only. Articles use PostgreSQL full-text search
(`tsvector`, `english` and `arabic` configurations, GIN). Search responses
are per-request, `s-maxage=60`, with no personal data.

## Alternatives

- **A dedicated search engine** (Algolia, Meilisearch, Typesense): rejected
  for P1 — another service to run, sync and pay for, at a catalog size
  PostgreSQL searches in milliseconds. Revisit if relevance tuning or
  faceting needs outgrow it (06 §13 says so explicitly).

## Consequences

- One fewer moving part and no search-index sync job to keep correct.
- `pg_trgm` and the `search_text` GIN index become a migration F-04 must
  create, and `normalize()` (`src/lib/search`) must stay identical between
  the indexing hook and the query path or ranking breaks.

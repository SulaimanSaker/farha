# 0012. Search a normalized text column

Status: Accepted
Date: 2026-12-05

## Context
Shoppers search in English and Arabic. Arabic is often typed without its exact letters:
without hamza or vowel marks, with ه for ة, or from a Persian or Urdu keyboard. A plain
text comparison misses these. The catalog is small.

## Options considered
- `ILIKE` on the name and description columns as stored
- PostgreSQL full-text search with its Arabic and English configurations
- A search service such as Meilisearch or Elasticsearch
- A column holding simplified text, compared with simplified search words

## Decision
`product.search_text` holds the names and descriptions in both languages, simplified by
one function: no vowel marks or accents, one form of ا, ه for ة, ي for ى, lowercase.
The Persian and Urdu keyboard letters ی and ک are read as ي and ك. Search words go
through the same function, are also split at punctuation and lose the article ال (when
three letters or more follow), and every word must be found. The application fills the
column when a product is saved through the ORM.

## Consequences
- No extra service or database extension, and the rules are plain code with unit tests.
- Matching is by substring: no ranking, no stemming, no spelling correction. Attached
  Arabic words such as لل and وال are not separated.
- A `LIKE '%word%'` search cannot use an ordinary index. This is acceptable for tens of
  products, not for a large catalog (a trigram index or a search service would be next).
- The column goes stale after updates that bypass the ORM's entities, and also when a
  name or description is changed on a product whose four texts were not all loaded: the
  old value is then kept on purpose, instead of being wiped.
- Changing the simplification rules requires rewriting the column for existing rows.

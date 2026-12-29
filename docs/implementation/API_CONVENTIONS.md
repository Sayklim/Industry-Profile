# API conventions (TASK-015)

The web app depends on these. Change them only additively.

## Responses

- A single record is returned as a plain object. A list is returned as a plain JSON array, without an envelope.
- A delete returns `{ "ok": true }`.
- Times are numbers: milliseconds since 1970.
- `POST` that creates returns 201; actions such as sign-in and setup return 200.

## Errors

Every error is `{ "error": "<code>" }`, sometimes with more fields. Clients decide by `error`, not by text.

| Status | `error` | Extra |
|---|---|---|
| 400 | `invalid` | `fields: [[name, reason]]` (content rules) or `details: [text]` (request shape) |
| 400 | `in_use` | `keys` |
| 400 | `usernameErr`, `nameErr`, `emailErr`, `pw_short`, `pw_long`, `pw_username`, `pw_simple`, `pw_same`, `bad_current`, `last_admin`, `self` | |
| 401 | `login`, `bad_login` | |
| 403 | `csrf`, `origin`, `forbidden`, `must_change`, `bad_key` | |
| 404 | `not_found` | |
| 409 | `conflict` | `current` (the stored record), when known |
| 409 | `username_taken`, `setup_done` | |
| 413 | `too_big` | |
| 415 | `bad_image` | |
| 429 | `too_many`, `locked` | `minutes` with `locked` |
| 500 | `server` | |

`GET /api/health` is the exception: it answers 503 with its normal body when the database or store is down.

## Updates

- `PUT /api/profiles/{id}` replaces the record and requires `rev`, the version the caller started from.
- `PATCH /api/users/{id}` changes only the fields sent.
- Profile and news bodies are cleaned by the shared rules: unknown fields are dropped, not rejected.
  Bodies declared as DTO classes (sign-in, password, setup, users) reject unknown fields.

## Lists and pagination

There is no pagination, except `limit` on `GET /api/audit` (default 200, at most 1000).
Pagination is TASK-022. It must be opt-in: a request without the new parameters keeps returning the
whole array.

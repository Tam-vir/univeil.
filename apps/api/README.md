# Backend guide

The API is Bun + Hono + Mongoose + Zod. This directory is a foundation, not a finished backend: health checks and shared infrastructure work, while product routes and business rules are intentionally yours to implement.

## Structure

```text
src/
  app.ts                    # Hono app, global middleware, route mounting
  index.ts                  # Database startup, Bun server, graceful shutdown
  config/
    env.ts                  # Validated environment configuration
    database.ts             # Mongoose connection lifecycle
  lib/
    api-error.ts            # Safe, typed HTTP errors
  middleware/
    error-handler.ts        # Consistent error responses
    not-found.ts
    parse-json.ts           # Zod request body parsing
    request-id.ts
    require-auth.ts         # Auth-context and role guards
  modules/
    auth/
      auth.route.ts
      auth.controller.ts
      auth.service.ts
      auth.utils.ts
      auth.validation.ts
      auth.middleware.ts
    common/
      common.validation.ts  # Shared validation used by feature modules
    community/
      community.validation.ts
    health/
      health.route.ts
      health.controller.ts
      health.service.ts
    post/
      post.validation.ts
    profile/
      profile.validation.ts
  models/                   # Mongoose schemas and indexes
  routes/v1/                # Versioned router registry
  types/api.ts              # Hono request context
```

Each feature owns a folder under `src/modules/<feature>/`. Add only the files that feature needs: `<feature>.route.ts`, `<feature>.controller.ts`, `<feature>.service.ts`, `<feature>.validation.ts`, and `<feature>.utils.ts`. Keep the layers small:

1. **Route** declares HTTP method/path and attaches middleware.
2. **Validation** parses untrusted request data.
3. **Handler** maps HTTP input/output.
4. **Service** enforces product rules and authorization.
5. **Model/repository** performs database operations; models are currently centralized in `src/models/`.

The health feature demonstrates the route → controller → service flow. Existing profile, post, and community validation schemas now live with their corresponding feature modules. Mount each feature router in `src/routes/v1/index.ts`; a path that has not been implemented returns the standard 404 response.

## Models and relationships

- `Institution` stores the selected fields needed by the app from API Ninjas. Its numeric `_id` is the provider's university ID; this identifies an institution but does not prove a user's student status.
- `User` has a required institution reference and public profile fields. Verification status is deliberately not stored on the public profile.
- Users store only an Argon2id `passwordHash`, never a reversible/encrypted plaintext password. The field is excluded from normal queries and both `toJSON()`/`toObject()` output; explicitly select it only inside credential verification. Use `modules/auth/auth.utils.ts` to hash new passwords and verify sign-ins.
- `Session` stores a hash of a random opaque cookie token, not the token itself. Session and email-verification tokens expire via MongoDB TTL indexes.
- Student profiles use a globally unique `slug`, `name`, and email. Roles default to `student`; achievement/event badges are embedded, and `spark` is a non-negative score maintained by backend logic.
- `User.projects`, `User.articles`, `User.collabs`, and `User.contributions` are Mongoose virtual references to public published projects, public published articles, and accepted project-contributor records. They are populated explicitly rather than stored as growing ID arrays; check project visibility before returning collaboration details.
- `avatarImageId` is the all-purpose avatar; `profilePhotoImageId` is the secondary profile picture; `bannerImage` stores the profile banner. Profile/list serializers must omit the secondary profile picture outside the profile page and verify uploaded assets belong to the user.
- `VerificationRequest` stores workflow metadata, not student-ID numbers, document URLs, or document images.
- `Community` belongs to an institution. `CommunityMembership` uniquely relates a user to a community and stores role plus membership state.
- `Project` has an owner; `ProjectContributor` stores collaborators separately so that contributor lists do not grow without bound inside a project document.
- `Post` can reference a community or project. `Article` has a separate long-form Markdown body.
- Comments, reactions, and bookmarks use a target type + target ID for posts, projects, and articles. Their compound indexes prevent duplicate reactions/bookmarks.
- `MediaAsset` stores public showcase media, including profile avatars and profile photos. Never use it to store private verification uploads.
- Follows, notifications, and reports are separate collections with indexes for their common user/feed/moderation queries.

The schema indexes are declared in Mongoose. Automatic index creation is disabled in production; create a migration/index deployment step before production so index changes are intentional.

User profile slugs are globally unique so each profile has a stable `/profile/<slug>` URL. Before deploying this change to an existing database, run the username migration from `apps/api`. It checks for cross-institution duplicates and stops without changing data if any need manual renaming:

```powershell
bun run migrate:user-slugs
bun run migrate:user-slugs --apply
```

The owner profile alias `/profile/owner` resolves to the current account with the
`owner` role. To assign that role to the account currently named `tamvir`, first
run the migration as a dry run, back up MongoDB, and apply only after reviewing
the result:

```powershell
bun run migrate:profile-owner
bun run migrate:profile-owner --apply
```

The migration refuses to proceed if the account is missing, inactive,
unverified, conflicts with the reserved `owner` slug, or another owner role is
already assigned. Profile themes and the analyzed banner palette are saved on
the user record; only accounts with the database-managed `owner` role may
change presets or custom colors.

The student schema replaces `username`, `displayName`, and `profileImageId` with `slug`, `name`, and `avatarImageId`/`profilePhotoImageId`; `bannerImage` stores a separate profile banner. If the database already contains user records, migrate those fields and the old username index before deploying this schema.

## Health and local setup

Set `MONGODB_URI`, `API_PORT`, `NODE_ENV`, comma-separated `CORS_ORIGINS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, and `API_NINJAS_KEY` in `.env` (see the repository `.env.example`). Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable profile image uploads; the API reads existing process environment values and falls back to `apps/api/.env` and the workspace-root `.env`. Restart the API after changing these values; uploads remain unavailable until all three are configured. For Gmail, use `smtp.gmail.com`, port `587`, and `SMTP_SECURE=false` (STARTTLS is required). Enable 2-Step Verification on the Google account and create an App Password; put that App Password in `SMTP_PASSWORD`, never your regular Google password. Set `SMTP_USER` to your Gmail address and use that address as `EMAIL_FROM` unless you have configured a Gmail send-as alias. MongoDB must be reachable before the API starts. Institution search checks MongoDB first and calls API Ninjas only on a cache miss. Registration requires a cached active institution ID; email domains are not used to assign institutions.

For an existing database, back up MongoDB first. Search for each institution to cache it, then run a dry migration with explicit mappings from each old organization ObjectId to the numeric institution ID:

```powershell
# From apps/api; repeat --map for every existing organization
bun run migrate:institutions --map=507f1f77bcf86cd799439011=473

# Apply only after reviewing the per-collection counts
bun run migrate:institutions --map=507f1f77bcf86cd799439011=473 --apply
```

The migration updates existing records in place, creates the new indexes, and removes only obsolete indexes that reference `organizationId`. The old `organizations` collection is retained; no user or content documents are deleted.

```powershell
# From the workspace root
bun run dev:api

# Or, from apps/api
bun run dev
```

- `GET /api/v1/health` — basic liveness response.
- `GET /api/v1/health/live` — process liveness.
- `GET /api/v1/health/ready` — returns `503` until MongoDB is connected.
- `GET /api/v1/institutions/search?name=Rajshahi&country=Bangladesh` — search the institution cache, or fetch and cache results from API Ninjas on a miss.
- `POST /api/v1/auth/register` — create an account for the selected institution and send an email-verification link. Provide its numeric `institutionId` from the search response; personal email addresses are allowed.
- `POST /api/v1/auth/verify-email` — consume a single-use verification token.
- `POST /api/v1/auth/resend-verification` — accepts requests generically, but issues a token only for an active, unverified account; unknown, verified, and inactive emails receive no token.
- `POST /api/v1/auth/login` — require a verified email, then issue an HttpOnly session cookie.
- `POST /api/v1/auth/logout` and `GET /api/v1/auth/me` — revoke/read the current session.
- `GET /api/v1/profile/public/:slug` — read a discoverable public profile. Only public profile fields are returned; `discoverable` and `showInstitution` preferences are enforced.
- `GET /api/v1/profile/owner` — resolve the reserved owner alias to the active account with the `owner` role.
- `GET /api/v1/profile/me` and `PATCH /api/v1/profile/me` — read/update the signed-in user's name, username, bio, department, year of study, profile visibility, and (for the owner role only) profile theme.
- `POST /api/v1/profile/me/media` — upload a `file` and a `purpose` (`avatar`, `profile_photo`, or `banner`) as multipart form data. JPEG, PNG, WebP, and AVIF images up to 5 MB are accepted; the web app optimizes larger source images before sending them. Owner banner uploads may include a validated `bannerPalette` color object extracted by the web client. Avatar URLs are included in the auth user response; the other image URLs are only returned by the profile endpoint.

The email link opens `{APP_URL}/verify-email?token=...`; the web app needs a page there that submits the token to the API verification endpoint. Email verification confirms control of the supplied email address only. Student-ID verification is a separate process and is not implemented by these auth routes.

If SMTP delivery fails after registration creates the account, retry via `/api/v1/auth/resend-verification`. Attach `sessionAuthMiddleware` before `requireAuth` on every future protected route; the auth context is not set globally.

## What to build next

1. Configure `API_NINJAS_KEY`, SMTP credentials, and a verified sender. Search for the first university before signup so it is cached.
2. Implement the frontend verification page and add a shared rate limiter before exposing public auth/write endpoints. An in-memory limiter is not sufficient across API instances.
3. Implement student verification using restricted, temporary document storage. Delete documents after the decision/appeal retention window; do not send them through public Cloudinary settings or log their URLs.
4. Add community create/join/approve/member routes. Every private/restricted read and write must check membership in the service layer, not only in the UI.
5. Add project/contributor, post, and article routes with ownership checks and publish-state transitions.
6. Add interactions, notifications, reporting, and moderation.

Use `parseJson(c, schema)` in a route to get validated, typed input. Derive the actor and institution from the verified auth context; never trust a body-supplied `userId`, role, verification status, or tenant ID. Do not return raw Mongoose documents—write response serializers that select public fields.

## Privacy and authorization invariants

- Only verified server-side credentials establish identity; client-provided IDs and roles are untrusted.
- Never return verification records or reviewer notes from public profile endpoints.
- Verification documents are absent from Mongo schemas by design. Keep the upload reference transient and restricted, then delete the source document according to the disclosed retention policy.
- Require active membership for restricted/private community access; owners/moderators have explicit scoped permissions.
- Validate and restrict uploaded media by purpose, MIME type, size, and ownership. Only public showcase assets belong in `MediaAsset`.
- Treat `spark`, roles, and badges as server-managed fields; never allow profile update payloads to set them.
- Render article Markdown with raw HTML disabled or sanitized.
- Keep secrets in environment variables; never expose Cloudinary API secrets through `NEXT_PUBLIC_*`.

## Error contract

HTTP status numbers remain standard. Use the stable application-level `code` to select UI behavior. Import the shared constants from `@univeil/shared-types`.

For example, unverified login returns HTTP `403` with `error.code === API_ERROR_CODES.EMAIL_VERIFICATION_REQUIRED`. Route to the email-verification page, then let its resend button call `POST /api/v1/auth/resend-verification`. That endpoint returns HTTP `202` with `code === API_SUCCESS_CODES.AUTH_VERIFICATION_RESEND_ACCEPTED` and a generic message that avoids exposing whether an account exists.

Errors use `{ error: { code, message, requestId, details? } }`; successful responses include a top-level `code`. `details` is only for expected client validation errors. Unexpected errors are logged server-side with the request ID and return a generic `500` message.

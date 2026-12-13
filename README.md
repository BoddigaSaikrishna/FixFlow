# FixFlow

FixFlow is a smart issue and maintenance management platform. It includes a
React/Vite dashboard, an Express API, cookie-based authentication, user roles,
and role-scoped issue management backed by MongoDB and Mongoose.

## Requirements

- Node.js and npm
- A MongoDB connection string for database-backed development

## Setup

Install dependencies from the repository root:

```powershell
npm install --prefix client
npm install --prefix server
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
```

Set the values in `server\.env` before starting the API:

- `MONGODB_URI`: your MongoDB connection string
- `JWT_SECRET` and `CSRF_SECRET`: different, randomly generated secrets of at
  least 32 bytes each
- `NODE_ENV`: defaults to development; auth cookies are Secure unless this is
  explicitly set to `development`
- `CLIENT_ORIGINS`: comma-separated exact browser origins allowed to call the
  API, such as `http://localhost:5173`
- `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and
  `BOOTSTRAP_ADMIN_PASSWORD`: required only when creating the first Admin
- `JWT_TTL_SECONDS`: optional session lifetime in seconds (default `1800`)
- `PORT`: optional API port (default `5000`)

Keep `.env` files private and never commit real credentials. The frontend API
URL can be changed through `VITE_API_URL` in `client\.env`.

### Create the first Admin

Public registration always creates a Reporter; it cannot assign an elevated
role. After configuring the server environment, create the initial Admin with:

```powershell
npm --prefix server run seed:admin
```

Run this once for a new database. The script reads its name, email, password,
and database connection from the server environment.

## Development

Start the API in one terminal:

```powershell
npm --prefix server start
```

The health endpoint is available at `http://localhost:5000/api/health`.
Start the frontend in a second terminal:

```powershell
npm --prefix client run dev
```

Open the Vite URL shown in the terminal. Register a Reporter account or sign in
with an Admin account. The browser session uses an HttpOnly authentication
cookie; the JWT is not exposed to frontend JavaScript or local storage.

## Authentication API

All paths below are under `/api`:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/auth/csrf` | Obtain a CSRF token for browser requests |
| `POST` | `/auth/register` | Register a Reporter account |
| `POST` | `/auth/login` | Sign in |
| `POST` | `/auth/logout` | Sign out and clear the session cookie |
| `GET` | `/auth/me` | Get the current authenticated user |
| `GET` | `/users` | List users (Admin only) |
| `POST` | `/users` | Create a user and assign a role (Admin only) |
| `PATCH` | `/users/:userId/role` | Change a user's role (Admin only) |
| `GET` | `/users/me` | Read the signed-in user's public profile |
| `PATCH` | `/users/me/profile` | Change the signed-in user's name (CSRF protected) |
| `PATCH` | `/users/me/notification-preferences` | Update the signed-in user's issue notification preferences (CSRF protected) |
| `GET` | `/team` | List public team names, roles, and caller-scoped workload counts |
| `GET` | `/notifications` | List notifications for the signed-in user and their unread count |
| `PATCH` | `/notifications/:notificationId/read` | Mark one owned, accessible-issue notification as read (CSRF protected) |
| `PATCH` | `/notifications/read-all` | Mark all owned, accessible-issue notifications as read (CSRF protected) |
| `GET` | `/search?q=...` | Search accessible issues and public team names (authenticated) |
| `GET` | `/issues` | List visible issues with search, due-date/status/priority/category filters, sorting, and pagination |
| `GET` | `/issues/summary` | Get role-scoped issue counts and recent issues |
| `POST` | `/issues` | Create an issue (Admin or Reporter) |
| `GET` | `/issues/:issueId` | Get one issue if visible to the signed-in user |
| `PATCH` | `/issues/:issueId` | Update an issue according to role permissions |
| `DELETE` | `/issues/:issueId` | Delete an issue according to role permissions |
| `GET` | `/issues/:issueId/comments` | List comments for an issue visible to the caller |
| `POST` | `/issues/:issueId/comments` | Add a comment to an accessible issue |
| `PATCH` | `/comments/:commentId` | Edit your comment; Admins may moderate any accessible comment |
| `DELETE` | `/comments/:commentId` | Delete your comment; Admins may moderate any accessible comment |
| `GET` | `/issues/:issueId/activity` | Read a bounded chronological issue activity timeline |
| `GET` | `/analytics/summary` | Get role-scoped issue totals and period statistics |
| `GET` | `/analytics/distributions` | Get role-scoped status, priority, and category counts |
| `GET` | `/analytics/trends` | Get daily issue creation and resolution counts |
| `GET` | `/analytics/workload` | Get role-scoped technician assignment counts |
| `GET` | `/reports/issues.csv` | Export authorized issue records as CSV |

Comments are plain text, trimmed, and limited to 2,000 characters. Any
authenticated user who can access an issue may comment. Only the comment's
author or an Admin may edit or delete it. Inaccessible issues and comments
return not-found responses to prevent identifier probing.

Issues support an optional UTC calendar due date (`YYYY-MM-DD` or `null`) and
up to 10 unique tags (each up to 30 characters). Visible issue lists accept
`dueDate=overdue|today|upcoming|none`; overdue, today, and upcoming counts
exclude resolved and closed issues. Reporters and Admins may edit these fields;
Technicians remain limited to their existing status transitions.

Issue creation, status/priority/assignment changes, and comment create/edit/delete
operations generate activity entries from trusted server-side operations.
Activity entries include the actor, action, issue, timestamp, and relevant
change details. There are no activity mutation endpoints. Issue records now
include `resolvedAt` for new status transitions; older issues have no inferred
historical resolution date.

## Analytics and Reports

The authenticated dashboard and Reports page use live MongoDB aggregations.
Statistics and charts are scoped on the server: Admins see all issues, Reporters
see their own issues, and Technicians see issues assigned to them. The dashboard
shows role-scoped totals; Reports adds status, priority, category, creation and
resolution trends, and technician workload where visible.

Analytics endpoints accept optional `from` and `to` dates in `YYYY-MM-DD`
format, plus `status`, `priority`, `category`, and `assignedTechnician` filters.
Dates default to the most recent 30 UTC days; ranges are inclusive and limited
to 366 days. The assigned-Technician selector is available to Admins; the API
still applies role visibility to every requested filter. Unknown or invalid
filters and reversed date ranges return a validation error. Summary totals
cover all matching visible issues, while the period statistic and charts use
the selected date range. Resolution trends include only issues with a recorded
`resolvedAt` date.

`GET /reports/issues.csv` applies the same filters and role visibility, includes
issue fields and reporter/technician names (not email addresses), and caps
exports at 5,000 rows. If the result is truncated, the response includes
`X-Export-Truncated: true`; spreadsheet formula prefixes are escaped. Use the
Reports page's Export CSV button to download the current filtered report.

## Roles

- **Admin** can manage users, view all issues, and access administrative
  functionality, change issue assignments, status, and details.
- **Reporter** can create issues, view their own issues, and edit or delete
  their own issues only while they are Open.
- **Technician** can view assigned issues and advance status sequentially from
  Open to In Progress, Resolved, then Closed.

Role enforcement is performed by the API. Issue categories are Climate control,
Plumbing, Electrical, Access & safety, Fire & safety, and Other; priorities are
Low, Medium, High, and Critical.

The Team directory exposes names and roles to authenticated users and calculates
workload only from issues visible to the caller. Settings permit changing the
signed-in user's name and notification preferences; email is read-only. Profile
and preference changes validate input and use the existing CSRF and Origin
protections.

Notifications are generated by trusted server operations for assignments,
status changes, and comments. The actor is never notified. Recipients are the
assigned Technician for assignments; the Reporter and assignee for status
changes; and the Reporter, assignee, and prior commenters for new comments.
Per-event notification preferences are honored. Reads and unread counts exclude
notifications whose issue is no longer visible to that user.

## Verification

Run the backend tests, frontend lint, and production build:

```powershell
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
```

The optional MongoDB integration test uses only `MONGODB_TEST_URI` and skips
when it is not set. Point it to the dedicated `fixflow_test` database; it creates and removes only its own
temporary documents and never drops a collection or database. It does not read
`server\.env`:

```powershell
$env:MONGODB_TEST_URI = "mongodb+srv://<user>:<password>@<cluster>/fixflow_test"
npm --prefix server run test:integration
Remove-Item Env:\MONGODB_TEST_URI
```

The test never prints the connection URI. A passing integration test verifies
database persistence and the issue-to-reporter reference for that test URI; it
does not verify a separately configured `MONGODB_URI`. Admin role changes use
MongoDB transactions to protect the last-Admin rule, so the deployment must
support transactions (as MongoDB Atlas does).

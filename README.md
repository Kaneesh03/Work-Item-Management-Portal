# Orbit · Work Item Management Portal

A single ASP.NET Core 10 app serves a responsive browser client and JSON API. EF Core uses SQL Server by default. The optional demo uses volatile memory. This sample has no authentication or per-user isolation. Bind to localhost for development.

## Quick start

Install the .NET 10 SDK, then run from this directory in PowerShell. No JavaScript build step is needed.

```powershell
dotnet restore
$env:Demo = 'true'
dotnet run --urls http://localhost:5050
```

Visit [Orbit](http://localhost:5050). Demo data resets on process restart. Stop with Ctrl+C. If using the local SDK downloaded during development, prepend it to the session PATH first with `$env:Path = "$PWD\.local\sdk;$env:Path"`.

## SQL Server

Use SQL Server 2022 or newer and SQL Server Management Studio or sqlcmd. The following example assumes a local default instance with Windows authentication and permission to create a database. Replace localhost with your instance name, for example `.\SQLEXPRESS`. Run each command only after the previous succeeds.

```powershell
sqlcmd -S localhost -E -C -b -Q "CREATE DATABASE Portal"
sqlcmd -S localhost -E -C -b -d Portal -i sql/setup.sql
sqlcmd -S localhost -E -C -b -d Portal -i sql/sample.sql
sqlcmd -S localhost -E -C -b -d Portal -Q "EXEC dbo.OpenWork '20991231'"
$env:Demo = 'false'
$env:ConnectionStrings__Portal = 'Server=localhost;Database=Portal;Integrated Security=True;Encrypt=True;TrustServerCertificate=True'
dotnet run --urls http://localhost:5050
```

Run setup once on an empty database. Sample data is optional and intended for one run. In SSMS select Portal before executing both scripts in order. The application never creates or replaces tables. The runtime login needs SELECT, INSERT, UPDATE and DELETE on the three tables. Use trusted certificates outside local development and keep credentials out of Git. Demo mode takes precedence over the connection string.

## Using Orbit

1. Create categories and statuses first if you skipped sample data. Mark terminal statuses as completed.
2. Choose **New task**. Supply a title, category, status and priority. Due date and notes are optional.
3. Search titles or filter by category and status. The cards count the entire workspace. Overdue means open and due before today in the browser's local calendar.
4. Select a name or the dots to edit or delete. Reassign linked tasks before removing a category or status. Refresh to see changes from other sessions. Concurrent edits use last write wins.

## API and storage

For each of `/api/tasks`, `/api/categories` and `/api/statuses`, GET lists records and POST creates one. Append `/{id}` for GET, PUT (full replacement) or DELETE. IDs come from the server. Send JSON with Content-Type application/json.

| Resource | Example body |
| --- | --- |
| categories | `{"name":"Support"}` |
| statuses | `{"name":"Resolved","isClosed":true}` |
| tasks | `{"title":"Review tickets","categoryId":1,"statusId":1,"priority":2,"dueDate":"2030-05-02","notes":""}` |

Priority runs from 1 (low) to 3 (high). Use actual lookup IDs. LINQ orders dated tasks first by date, then descending priority and ID ascending. The browser resolves lookup names from the other collections. For reporting, dbo.TaskDetails joins the three tables and dbo.OpenWork returns unfinished tasks through an inclusive date. Indexes cover category and status/date.

Success returns 200, 201 on creation or 204 on deletion. Errors include a problem detail message. Expect 400 for validation, 404 for missing records, 409 for conflicts and 503 for SQL availability errors.

## Verification and collaboration

Run `dotnet build`. With the app running, use Node.js 20+ in another terminal and run `node tests/smoke.mjs` against demo or a disposable database. The script creates, updates and deletes its own test records. To check persistence, create a task in SQL mode, restart the server and verify it remains. The GitHub workflow in .github/workflows/verify.yml uses an ephemeral SQL Server container with a test-only credential.

Use `git log --graph --oneline --all` to inspect the local merges. The retained branches cover data and API (feature/data-api), frontend and smoke tests (feature/workspace), and release checks and documentation (feature/verification).

For future changes, start from an updated main with `git switch -c feature/short-description`. Commit related changes together. After configuring an authorized GitHub remote, push the branch and open a PR targeting main. Complete the repository PR template, include screenshots for UI changes and describe database changes and rollback. Request review, address feedback and wait for CI before merging with a merge commit. The initial local merges demonstrate this structure without a hosted review.

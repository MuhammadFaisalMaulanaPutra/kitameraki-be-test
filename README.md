# Kitameraki Task Management API (Azure Functions + Cosmos DB)

Backend API built with TypeScript, Azure Functions v4, and Azure Cosmos DB for the Kitameraki Developer Programming Test.

## Prerequisites

- Node.js 20+
- Azure Functions Core Tools v4 (`func`)
- Azure Cosmos DB account or Azure Cosmos DB Emulator

## Cosmos DB Setup

Create database `TaskApp` (or configure `COSMOS_DB_DATABASE_NAME`) with two containers using `/organizationId` as the partition key:

1. `Tasks` — Partition key: `/organizationId`
2. `FormSettings` — Partition key: `/organizationId`

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `local.settings.json` in the project root (ignored by Git):
   ```json
   {
     "IsEncrypted": false,
     "Values": {
       "AzureWebJobsStorage": "UseDevelopmentStorage=true",
       "FUNCTIONS_WORKER_RUNTIME": "node",
       "COSMOS_DB_CONNECTION_STRING": "<your-cosmos-db-connection-string>",
       "COSMOS_DB_DATABASE_NAME": "TaskApp",
       "COSMOS_DB_TASKS_CONTAINER_NAME": "Tasks",
       "COSMOS_DB_FORM_SETTINGS_CONTAINER_NAME": "FormSettings"
     },
     "Host": {
       "CORS": "*"
     }
   }
   ```
   See `.env.example` for the list of supported environment variables.

3. Build and run tests:
   ```bash
   npm run build
   npm test
   ```

4. Start the Azure Functions host locally:
   ```bash
   npm start
   ```
   The API will be available at `http://localhost:7071/api`.

## API Endpoints

All endpoints expect valid UUIDs for `id` and `organizationId`.

### Tasks
- `GET /api/GetTasks?organizationId=<uuid>&search=<text>&status=<todo|in-progress|completed>&priority=<low|medium|high>&tags=<a,b>&page=<1>&limit=<10>`
  Returns `{ data: Task[], pagination: { page, limit, total, totalPages } }` (`limit` max `100`, `tags` uses AND matching).
- `GET /api/GetTask?id=<uuid>&organizationId=<uuid>`
  Returns a single `Task` or `404`.
- `POST /api/InsertTask`
  Creates a task. Validates against `task.schema.json` and organization `FormSettings` if `customFields` is provided.
- `POST /api/UpdateTask?id=<uuid>&organizationId=<uuid>`
  Partially updates task fields (`set` patch) and merges `customFields` with existing values without overwriting untouched custom fields.
- `DELETE /api/DeleteTask?id=<uuid>&organizationId=<uuid>`
  Deletes a single task (`404` if not found).
- `DELETE /api/BulkDeleteTasks?organizationId=<uuid>`
  Body: `string[]` of task UUIDs. Awaits all deletions (`Promise.allSettled`) with idempotent `404` handling.

### Form Settings
- `GET /api/GetFormSettings?organizationId=<uuid>`
  Returns `{ organizationId, fields }` (defaults to `fields: []` if not yet configured).
- `PUT /api/SaveFormSettings?organizationId=<uuid>` (also accepts `POST`)
  Body: `{ fields: FormField[] }` where each field has `id`, `name`, `type` (`text | date | datetime | email`), `order` (unique integer >= 0), and `column` (`1 | 2`).

## Architecture & Known Trade-offs

- **Authentication**: Endpoints keep `authLevel: 'anonymous'` per assessment scope; `organizationId` validation checks UUID format only (not tenant authorization).
- **Pagination**: Uses parameterized `COUNT(1)` + `ORDER BY c._ts DESC OFFSET @offset LIMIT @limit` via `.fetchNext()` so `page` and `totalPages` stay accurate for table pagination without `.fetchAll()`.
- **Custom Fields Updates**: `UpdateTask` reads and merges `customFields` before patching (no `_etag` optimistic concurrency check).
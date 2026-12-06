import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { PaginatedResponse, Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateGetTasksQuery } from "../lib/validation";
import { buildPaginatedTaskQuerySpec, buildTaskCountQuerySpec } from "../lib/taskQuery";

export async function GetTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    
    const queryValidation = validateGetTasksQuery(request.query)
    if (queryValidation.valid === false) {
        return errorResponse(queryValidation.error, 400)
    }

    const queryParams = queryValidation.data;
    const countQuerySpec = buildTaskCountQuerySpec(queryParams);

    try {
        const taskContainer = getTasksContainer();
        const countResult = await taskContainer.items
            .query<number>(countQuerySpec, { partitionKey: queryParams.organizationId })
            .fetchNext();

        const total = countResult.resources[0] ?? 0;
        const totalPages = total === 0 ? 0 : Math.ceil(total / queryParams.limit);
        const offset = (queryParams.page - 1) * queryParams.limit;

        if (total === 0 || offset >= total) {
            return jsonResponse<PaginatedResponse<Task>>({
                data: [],
                pagination: {
                    page: queryParams.page,
                    limit: queryParams.limit,
                    total,
                    totalPages,
                },
            });
        }

        const dataQuerySpec = buildPaginatedTaskQuerySpec(queryParams);
        const dataResult = await taskContainer.items
            .query<Task>(dataQuerySpec, {
                partitionKey: queryParams.organizationId,
                maxItemCount: queryParams.limit,
            })
            .fetchNext();

        return jsonResponse<PaginatedResponse<Task>>({
            data: dataResult.resources,
            pagination: {
                page: queryParams.page,
                limit: queryParams.limit,
                total,
                totalPages,
            },
        });
    } catch (error: unknown) {
        context.error("Failed to fetch tasks:", error);
        return errorResponse("Internal server error", 500);
    }
};

app.http('GetTasks', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetTasks
});

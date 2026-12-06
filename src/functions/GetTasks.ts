import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateTaskFilterQuery } from "../lib/validation";
import { buildTaskQuerySpec } from "../lib/taskQuery";

export async function GetTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    
    const queryValidation = validateTaskFilterQuery(request.query)
    if (queryValidation.valid === false) {
        return errorResponse(queryValidation.error, 400)
    }

    const filters = queryValidation.data
    const querySpec = buildTaskQuerySpec(filters)

    try {
        const taskContainer = getTasksContainer()
        const result = await taskContainer.items
            .query<Task>(querySpec, { partitionKey: filters.organizationId })
            .fetchAll()

        return jsonResponse<Task[]>(result.resources)
    } catch (error: unknown) {
        context.error("Failed to fetch tasks:", error)
        return errorResponse("Internal server error", 500)
    }
};

app.http('GetTasks', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetTasks
});

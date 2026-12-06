import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateUuidParam } from "../lib/validation";
import { SqlQuerySpec } from "@azure/cosmos";

export async function GetTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    
    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    )
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400)
    }

    const querySpec: SqlQuerySpec = {
        query: "SELECT * FROM c WHERE c.organizationId = @organizationId",
        parameters: [
            {
                name: "@organizationId",
                value: organizationIdValidation.data,
            },
        ],
    }

    try {
        const taskContainer = getTasksContainer()
        const result = await taskContainer.items.query<Task>(querySpec).fetchAll()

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

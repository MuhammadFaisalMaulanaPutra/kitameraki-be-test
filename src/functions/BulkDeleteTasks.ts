import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { emptyResponse, errorResponse } from "../lib/http";
import { validateBulkDeleteIds, validateUuidParam } from "../lib/validation";

export async function BulkDeleteTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    
    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    )
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400)
    }

    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateBulkDeleteIds(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400)
    }

    const uniqueIds = Array.from(new Set(validation.data))

    try {
        const taskContainer = getTasksContainer()
        const results = await Promise.allSettled(
            uniqueIds.map((taskId) => 
                taskContainer
                    .item(taskId, organizationIdValidation.data)
                    .delete()
            )
        )

        const unexpectedErrors: unknown[] = []
        for (const result of results) {
            if (result.status === "rejected" && getCosmosErrorCode(result.reason) !== 404) {
                unexpectedErrors.push(result.reason)
            }
        }

        if (unexpectedErrors.length > 0) {
            context.error("Failed to bulk delete tasks:", unexpectedErrors)
            return errorResponse("Internal server error", 500)
        }

        return emptyResponse()
    } catch (error: unknown) {
        context.error("Failed to initialize bulk delete tasks:", error);
        return errorResponse("Internal server error", 500);
    }
};

app.http('BulkDeleteTasks', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: BulkDeleteTasks
});

import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { emptyResponse, errorResponse } from "../lib/http";
import { validateUuidParam } from "../lib/validation";

export async function DeleteTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);

    const taskIdValidation = validateUuidParam(request.query.get("id"), "id")
    if (taskIdValidation.valid === false) {
        return errorResponse(taskIdValidation.error, 400)
    }

    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    )
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400)
    }

    try {
        const taskContainer = getTasksContainer()
        await taskContainer
            .item(taskIdValidation.data, organizationIdValidation.data)
            .delete()
        
        return emptyResponse()
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return errorResponse("Task not found", 404)
        }

        context.error("Failed to delete task:", error)
        return errorResponse("Internal server error", 500)
    }
};

app.http('DeleteTask', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: DeleteTask
});

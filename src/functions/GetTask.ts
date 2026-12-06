import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateUuidParam } from "../lib/validation";

export async function GetTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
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
        const task = await taskContainer
            .item(taskIdValidation.data, organizationIdValidation.data)
            .read<Task>()

        if (task.statusCode === 404 || !task.resource) {
            return errorResponse("Task not found", 404)
        }

        return jsonResponse<Task>(task.resource)
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return errorResponse("Task not found", 404)
        }

        context.error("Failed to fetch task:", error)
        return errorResponse("Internal server error", 500)
    }
};

app.http('GetTask', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetTask
});

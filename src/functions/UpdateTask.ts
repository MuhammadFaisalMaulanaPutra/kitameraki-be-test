import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task, UpdateTaskInput } from "../types/task";
import { PatchOperation } from "@azure/cosmos";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateUpdateTask } from "../lib/validation";

export async function UpdateTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const taskId = request.query.get('id');
    const organizationId = request.query.get('organizationId');

    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateUpdateTask(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400);
    }

    const validatedBody = validation.data
    const patchRequests: PatchOperation[] = []

    for (const key of Object.keys(validatedBody)) {
        patchRequests.push({
            "op": "replace",
            "path": `/${key}`,
            "value": validatedBody[key as keyof UpdateTaskInput]
        });
    }

    const taskContainer = getTasksContainer()
    const createdTask = await taskContainer
        .item(taskId, organizationId)
        .patch<Task>(patchRequests)

    return jsonResponse<Task>(createdTask.resource);
};

app.http('UpdateTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: UpdateTask
});

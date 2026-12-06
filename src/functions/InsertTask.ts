import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateCreateTask } from "../lib/validation";

export async function InsertTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateCreateTask(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400)
    }

    const taskContainer = getTasksContainer()
    const createdTask = await taskContainer
        .items.create<Task>(validation.data)

    return jsonResponse<Task>(createdTask.resource)
};

app.http('InsertTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: InsertTask
});

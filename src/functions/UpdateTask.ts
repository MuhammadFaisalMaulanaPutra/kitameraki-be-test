import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task, UpdateTaskInput } from "../types/task";
import { PatchOperation } from "@azure/cosmos";
import { jsonResponse } from "../lib/http";

export async function UpdateTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const body = await request.json() as UpdateTaskInput;
    const taskId = request.query.get('id');
    const organizationId = request.query.get('organizationId');

    const patchRequests: PatchOperation[] = []

    for (const key in body) {
        patchRequests.push({
            "op": "replace",
            "path": `/${key}`,
            "value": body[key as keyof UpdateTaskInput]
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

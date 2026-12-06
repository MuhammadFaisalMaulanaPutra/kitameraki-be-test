import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { jsonResponse } from "../lib/http";

export async function InsertTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const body = await request.json() as Task;

    const taskContainer = getTasksContainer()
    const createdTask = await taskContainer
        .items.create<Task>(body)

    return jsonResponse<Task>(createdTask.resource)
};

app.http('InsertTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: InsertTask
});

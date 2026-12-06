import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";

export async function InsertTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const body = await request.json();

    const taskContainer = getTasksContainer()
    const createdTask = await taskContainer
        .items.create(body)

    return { jsonBody: createdTask.resource, status: 200 };
};

app.http('InsertTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: InsertTask
});

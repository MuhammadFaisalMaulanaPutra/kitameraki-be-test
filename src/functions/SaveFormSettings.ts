import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { validateSaveFormSettings, validateUuidParam } from "../lib/validation";
import { errorResponse, jsonResponse } from "../lib/http";
import { FormSettings, FormSettingsDocument } from "../types/formSettings";
import { getFormSettingsContainer } from "../lib/cosmos";

export async function SaveFormSettings(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);

    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    );
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400);
    }

    let rawBody: unknown;
    try {
        rawBody = await request.json();
    } catch {
        return errorResponse("Invalid JSON request body", 400);
    }

    const validation = validateSaveFormSettings(rawBody);
    if (validation.valid === false) {
        return errorResponse(validation.error, 400);
    }

    const organizationId = organizationIdValidation.data;
    const sortedFields = [...validation.data.fields].sort((a, b) => a.order - b.order);

    const document: FormSettingsDocument = {
        id: organizationId,
        organizationId,
        fields: sortedFields,
    };

    try {
        const formSettingsContainer = getFormSettingsContainer();
        const saved = await formSettingsContainer.items.upsert<FormSettingsDocument>(document);

        if (!saved.resource) {
            return jsonResponse<FormSettings>({
                organizationId,
                fields: sortedFields,
            });
        }

        return jsonResponse<FormSettings>({
            organizationId: saved.resource.organizationId,
            fields: saved.resource.fields,
        });
    } catch (error: unknown) {
        context.error("Failed to save form settings:", error);
        return errorResponse("Internal server error", 500);
    }
};

app.http('SaveFormSettings', {
    methods: ['PUT', 'POST'],
    authLevel: 'anonymous',
    handler: SaveFormSettings
});
import { FormField, FormFieldColumn, FormFieldType, FormSettings, SaveFormSettingsInput } from "../types/formSettings";
import { GetTaskQueryParams, Task, TaskFilterParams, TaskPriority, TaskStatus, UpdateTaskInput } from "../types/task";

export type ValidationResult<T> =
    | { valid: true; data: T }
    | { valid: false; error: string };

const TASK_PRIORITIES: readonly TaskPriority[] = ["low", "medium", "high"];
const TASK_STATUSES: readonly TaskStatus[] = ["todo", "in-progress", "completed"];

const CREATE_ALLOWED_KEYS: ReadonlySet<string> = new Set([
    "id",
    "organizationId",
    "title",
    "description",
    "dueDate",
    "priority",
    "status",
    "tags",
    "customFields",
]);

const UPDATE_ALLOWED_KEYS: ReadonlySet<string> = new Set([
    "title",
    "description",
    "dueDate",
    "priority",
    "status",
    "tags",
    "customFields",
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|([+-])(\d{2}):(\d{2}))$/i;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }

    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

export function isUuid(value: unknown): value is string {
    return typeof value === "string" && UUID_REGEX.test(value);
}

export function isIsoDateTime(value: unknown): value is string {
    if (typeof value !== "string") {
        return false;
    }

    const match = ISO_DATETIME_REGEX.exec(value);
    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    const offsetHour = match[8] !== undefined ? Number(match[8]) : 0;
    const offsetMinute = match[9] !== undefined ? Number(match[9]) : 0;

    if (offsetHour > 23 || offsetMinute > 59) {
        return false;
    }

    const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    const isValidCalendarAndClock =
        utcDate.getUTCFullYear() === year &&
        utcDate.getUTCMonth() === month - 1 &&
        utcDate.getUTCDate() === day &&
        utcDate.getUTCHours() === hour &&
        utcDate.getUTCMinutes() === minute &&
        utcDate.getUTCSeconds() === second;

    return isValidCalendarAndClock && !Number.isNaN(Date.parse(value));
}

function isTaskPriority(value: unknown): value is TaskPriority {
    return typeof value === "string" && TASK_PRIORITIES.some((item) => item === value);
}

function isTaskStatus(value: unknown): value is TaskStatus {
    return typeof value === "string" && TASK_STATUSES.some((item) => item === value);
}

function findUnknownKey(obj: Record<string, unknown>, allowedKeys: ReadonlySet<string>): string | null {
    for (const key of Object.keys(obj)) {
        if (!allowedKeys.has(key)) {
            return key;
        }
    }
    return null;
}

function validateMutableTaskFields(obj: Record<string, unknown>): ValidationResult<UpdateTaskInput> {
    const data: UpdateTaskInput = {};

    if ("title" in obj) {
        if (typeof obj.title !== "string" || obj.title.trim().length === 0) {
            return { valid: false, error: "title must be a non-empty string" };
        }
        if (obj.title.length > 100) {
            return { valid: false, error: "title must be at most 100 characters" };
        }
        data.title = obj.title;
    }

    if ("description" in obj) {
        if (typeof obj.description !== "string") {
            return { valid: false, error: "description must be a string" };
        }
        if (obj.description.length > 1000) {
            return { valid: false, error: "description must be at most 1000 characters" };
        }
        data.description = obj.description;
    }

    if ("dueDate" in obj) {
        if (!isIsoDateTime(obj.dueDate)) {
            return { valid: false, error: "dueDate must be a valid ISO 8601 date-time string" };
        }
        data.dueDate = obj.dueDate;
    }

    if ("priority" in obj) {
        if (!isTaskPriority(obj.priority)) {
            return { valid: false, error: "priority must be one of: low, medium, high" };
        }
        data.priority = obj.priority;
    }

    if ("status" in obj) {
        if (!isTaskStatus(obj.status)) {
            return { valid: false, error: "status must be one of: todo, in-progress, completed" };
        }
        data.status = obj.status;
    }

    if ("tags" in obj) {
        if (!Array.isArray(obj.tags)) {
            return { valid: false, error: "tags must be an array of strings" };
        }
        const validTags: string[] = [];
        for (const tag of obj.tags) {
            if (typeof tag !== "string") {
                return { valid: false, error: "each tag must be a string" };
            }
            if (tag.length > 50) {
                return { valid: false, error: "each tag must be at most 50 characters" };
            }
            validTags.push(tag);
        }
        data.tags = validTags;
    }

    if ("customFields" in obj) {
        const customFieldsResult = validateRawCustomFieldsShape(obj.customFields);
        if (customFieldsResult.valid === false) {
            return { valid: false, error: customFieldsResult.error };
        }
        data.customFields = customFieldsResult.data;
    }

    return { valid: true, data };
}

export function validateCreateTask(value: unknown): ValidationResult<Task> {
    if (!isPlainObject(value)) {
        return { valid: false, error: "Request body must be a JSON object" };
    }

    const unknownKey = findUnknownKey(value, CREATE_ALLOWED_KEYS);
    if (unknownKey) {
        return { valid: false, error: `Unknown property: ${unknownKey}` };
    }

    if (!isUuid(value.id)) {
        return { valid: false, error: "id is required and must be a valid UUID" };
    }

    if (!isUuid(value.organizationId)) {
        return { valid: false, error: "organizationId is required and must be a valid UUID" };
    }

    const fieldsResult = validateMutableTaskFields(value);
    if (fieldsResult.valid === false) {
        return { valid: false, error: fieldsResult.error };
    }

    if (fieldsResult.data.title === undefined) {
        return { valid: false, error: "title is required" };
    }

    if (fieldsResult.data.status === undefined) {
        return { valid: false, error: "status is required" };
    }

    const task: Task = {
        id: value.id,
        organizationId: value.organizationId,
        title: fieldsResult.data.title,
        status: fieldsResult.data.status,
    };

    if (fieldsResult.data.description !== undefined) {
        task.description = fieldsResult.data.description;
    }
    if (fieldsResult.data.dueDate !== undefined) {
        task.dueDate = fieldsResult.data.dueDate;
    }
    if (fieldsResult.data.priority !== undefined) {
        task.priority = fieldsResult.data.priority;
    }
    if (fieldsResult.data.tags !== undefined) {
        task.tags = fieldsResult.data.tags;
    }
    if (fieldsResult.data.customFields !== undefined) {
        task.customFields = fieldsResult.data.customFields;
    }

    return { valid: true, data: task };
}

export function validateUpdateTask(value: unknown): ValidationResult<UpdateTaskInput> {
    if (!isPlainObject(value)) {
        return { valid: false, error: "Request body must be a JSON object" };
    }

    if (Object.keys(value).length === 0) {
        return { valid: false, error: "At least one field must be provided for update" };
    }

    if ("id" in value || "organizationId" in value) {
        return { valid: false, error: "id and organizationId cannot be updated" };
    }

    const unknownKey = findUnknownKey(value, UPDATE_ALLOWED_KEYS);
    if (unknownKey) {
        return { valid: false, error: `Unknown property: ${unknownKey}` };
    }

    return validateMutableTaskFields(value);
}

export function validateBulkDeleteIds(value: unknown): ValidationResult<string[]> {
    if (!Array.isArray(value) || value.length === 0) {
        return { valid: false, error: "Request body must be a non-empty array of task IDs" };
    }

    const ids: string[] = [];
    for (const item of value) {
        if (!isUuid(item)) {
            return { valid: false, error: "Every task ID must be a valid UUID" };
        }
        ids.push(item);
    }

    return { valid: true, data: ids };
}

export function validateUuidParam(value: string | null, paramName: string): ValidationResult<string> {
    if (value === null) {
        return { valid: false, error: `${paramName} query parameter is required` };
    }

    const trimmed = value.trim();
    if (trimmed.length === 0) {
        return { valid: false, error: `${paramName} query parameter cannot be empty` };
    }

    if (!isUuid(trimmed)) {
        return { valid: false, error: `${paramName} must be a valid UUID` };
    }

    return { valid: true, data: trimmed };
}

const MAX_SEARCH_LENGTH = 100
const MAX_TAG_LENGTH = 50
const MAX_FILTER_TAGS = 20

export function validateTaskFilterQuery(query: URLSearchParams): ValidationResult<TaskFilterParams> {
    const organizationIdResult = validateUuidParam(query.get("organizationId"), "organizationId");
    if (organizationIdResult.valid === false) {
        return { valid: false, error: organizationIdResult.error };
    }

    const filters: TaskFilterParams = {
        organizationId: organizationIdResult.data,
    };

    const rawSearch = query.get("search");
    if (rawSearch !== null) {
        const trimmedSearch = rawSearch.trim();
        if (trimmedSearch.length === 0) {
            return { valid: false, error: "search query parameter cannot be empty" };
        }
        if (trimmedSearch.length > MAX_SEARCH_LENGTH) {
            return { valid: false, error: `search query parameter must be at most ${MAX_SEARCH_LENGTH} characters` };
        }
        filters.search = trimmedSearch;
    }

    const rawStatus = query.get("status");
    if (rawStatus !== null) {
        const trimmedStatus = rawStatus.trim();
        if (trimmedStatus.length === 0) {
            return { valid: false, error: "status query parameter cannot be empty" };
        }
        if (!isTaskStatus(trimmedStatus)) {
            return { valid: false, error: "status must be one of: todo, in-progress, completed" };
        }
        filters.status = trimmedStatus;
    }

    const rawPriority = query.get("priority");
    if (rawPriority !== null) {
        const trimmedPriority = rawPriority.trim();
        if (trimmedPriority.length === 0) {
            return { valid: false, error: "priority query parameter cannot be empty" };
        }
        if (!isTaskPriority(trimmedPriority)) {
            return { valid: false, error: "priority must be one of: low, medium, high" };
        }
        filters.priority = trimmedPriority;
    }

    const rawTags = query.get("tags");
    if (rawTags !== null) {
        const trimmedTags = rawTags.trim();
        if (trimmedTags.length === 0) {
            return { valid: false, error: "tags query parameter cannot be empty" };
        }

        const parsedTags = rawTags.split(",").map((tag) => tag.trim());
        const seenTags = new Set<string>();

        for (const tag of parsedTags) {
            if (tag.length === 0) {
                return { valid: false, error: "tags must not contain empty values" };
            }
            if (tag.length > MAX_TAG_LENGTH) {
                return { valid: false, error: `each tag must be at most ${MAX_TAG_LENGTH} characters` };
            }
            if (seenTags.has(tag)) {
                return { valid: false, error: `tags must not contain duplicate values: ${tag}` };
            }
            seenTags.add(tag);
        }

        if (parsedTags.length > MAX_FILTER_TAGS) {
            return { valid: false, error: `tags filter supports at most ${MAX_FILTER_TAGS} tags` };
        }

        filters.tags = parsedTags;
    }

    return { valid: true, data: filters };
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

function parsePositiveIntParam(
    value: string | null,
    paramName: string,
    defaultValue: number
): ValidationResult<number> {
    if (value === null) {
        return { valid: true, data: defaultValue };
    }

    const trimmed = value.trim();
    if (trimmed.length === 0) {
        return { valid: false, error: `${paramName} query parameter cannot be empty` };
    }

    if (!/^\d+$/.test(trimmed)) {
        return { valid: false, error: `${paramName} must be a positive integer` };
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        return { valid: false, error: `${paramName} must be a positive integer` };
    }

    return { valid: true, data: parsed };
}

export function validateGetTasksQuery(query: URLSearchParams): ValidationResult<GetTaskQueryParams> {
    const filterResult = validateTaskFilterQuery(query);
    if (filterResult.valid === false) {
        return { valid: false, error: filterResult.error };
    }

    const pageResult = parsePositiveIntParam(query.get("page"), "page", DEFAULT_PAGE);
    if (pageResult.valid === false) {
        return { valid: false, error: pageResult.error };
    }

    const limitResult = parsePositiveIntParam(query.get("limit"), "limit", DEFAULT_LIMIT);
    if (limitResult.valid === false) {
        return { valid: false, error: limitResult.error };
    }

    if (limitResult.data > MAX_LIMIT) {
        return { valid: false, error: `limit must be at most ${MAX_LIMIT}` };
    }

    const offset = (pageResult.data - 1) * limitResult.data;
    if (!Number.isSafeInteger(offset)) {
        return { valid: false, error: "page is too large" };
    }

    return {
        valid: true,
        data: {
            ...filterResult.data,
            page: pageResult.data,
            limit: limitResult.data,
        },
    };
}

const FORM_FIELD_TYPES: readonly FormFieldType[] = ["text", "date", "datetime", "email"];
const FORM_SETTINGS_ALLOWED_KEYS: ReadonlySet<string> = new Set(["fields"]);
const FORM_FIELD_ALLOWED_KEYS: ReadonlySet<string> = new Set([
    "id",
    "name",
    "type",
    "order",
    "column",
]);
const FIELD_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_FIELD_NAME_LENGTH = 100;
const MAX_FORM_FIELDS = 100;

function isFormFieldType(value: unknown): value is FormFieldType {
    return typeof value === "string" && FORM_FIELD_TYPES.some((item) => item === value);
}

function isFormFieldColumn(value: unknown): value is FormFieldColumn {
    return value === 1 || value === 2;
}

export function validateSaveFormSettings(value: unknown): ValidationResult<SaveFormSettingsInput> {
    if (!isPlainObject(value)) {
        return { valid: false, error: "Request body must be a JSON object" };
    }

    const unknownRootKey = findUnknownKey(value, FORM_SETTINGS_ALLOWED_KEYS);
    if (unknownRootKey) {
        return { valid: false, error: `Unknown property: ${unknownRootKey}` };
    }

    if (!Array.isArray(value.fields)) {
        return { valid: false, error: "fields is required and must be an array" };
    }

    if (value.fields.length > MAX_FORM_FIELDS) {
        return { valid: false, error: `fields supports at most ${MAX_FORM_FIELDS} fields` };
    }

    const validatedFields: FormField[] = [];
    const seenIds = new Set<string>();
    const seenOrders = new Set<number>();

    for (let index = 0; index < value.fields.length; index++) {
        const rawField: unknown = value.fields[index];
        if (!isPlainObject(rawField)) {
            return { valid: false, error: `fields[${index}] must be an object` };
        }

        const unknownFieldKey = findUnknownKey(rawField, FORM_FIELD_ALLOWED_KEYS);
        if (unknownFieldKey) {
            return { valid: false, error: `Unknown property in fields[${index}]: ${unknownFieldKey}` };
        }

        if (typeof rawField.id !== "string") {
            return { valid: false, error: `fields[${index}].id is required and must be a string` };
        }
        const trimmedId = rawField.id.trim();
        if (!FIELD_ID_REGEX.test(trimmedId)) {
            return {
                valid: false,
                error: `fields[${index}].id must be 1-64 characters (letters, numbers, underscore, or hyphen)`,
            };
        }
        if (seenIds.has(trimmedId)) {
            return { valid: false, error: `Duplicate field id: ${trimmedId}` };
        }
        seenIds.add(trimmedId);

        if (typeof rawField.name !== "string") {
            return { valid: false, error: `fields[${index}].name is required and must be a string` };
        }
        const trimmedName = rawField.name.trim();
        if (trimmedName.length === 0) {
            return { valid: false, error: `fields[${index}].name cannot be empty` };
        }
        if (trimmedName.length > MAX_FIELD_NAME_LENGTH) {
            return {
                valid: false,
                error: `fields[${index}].name must be at most ${MAX_FIELD_NAME_LENGTH} characters`,
            };
        }

        if (!isFormFieldType(rawField.type)) {
            return {
                valid: false,
                error: `fields[${index}].type must be one of: text, date, datetime, email`,
            };
        }

        if (typeof rawField.order !== "number" || !Number.isInteger(rawField.order) || rawField.order < 0) {
            return {
                valid: false,
                error: `fields[${index}].order must be a non-negative integer`,
            };
        }
        if (seenOrders.has(rawField.order)) {
            return { valid: false, error: `Duplicate field order: ${rawField.order}` };
        }
        seenOrders.add(rawField.order);

        if (!isFormFieldColumn(rawField.column)) {
            return { valid: false, error: `fields[${index}].column must be 1 or 2` };
        }

        validatedFields.push({
            id: trimmedId,
            name: trimmedName,
            type: rawField.type,
            order: rawField.order,
            column: rawField.column,
        });
    }

    return {
        valid: true,
        data: { fields: validatedFields },
    };
}

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_CUSTOM_TEXT_LENGTH = 1000;
const MAX_EMAIL_LENGTH = 254;

export function isIsoDate(value: unknown): value is string {
    if (typeof value !== "string") {
        return false;
    }

    const match = ISO_DATE_REGEX.exec(value);
    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const utcDate = new Date(Date.UTC(year, month - 1, day));
    return (
        utcDate.getUTCFullYear() === year &&
        utcDate.getUTCMonth() === month - 1 &&
        utcDate.getUTCDate() === day
    );
}

export function isEmail(value: unknown): value is string {
    if (typeof value !== "string") {
        return false;
    }

    return value.length <= MAX_EMAIL_LENGTH && EMAIL_REGEX.test(value);
}

function validateRawCustomFieldsShape(value: unknown): ValidationResult<Record<string, string>> {
    if (!isPlainObject(value)) {
        return { valid: false, error: "customFields must be a JSON object" };
    }

    const entries = Object.entries(value);
    if (entries.length === 0) {
        return { valid: false, error: "customFields must contain at least one field when provided" };
    }

    const result: Record<string, string> = {};
    for (const [key, fieldValue] of entries) {
        if (!FIELD_ID_REGEX.test(key)) {
            return { valid: false, error: `Invalid custom field ID: ${key}` };
        }
        if (typeof fieldValue !== "string") {
            return { valid: false, error: `customFields.${key} must be a string` };
        }
        result[key] = fieldValue;
    }

    return { valid: true, data: result };
}

export function validateCustomFieldsWithSettings(
    customFields: Record<string, string>,
    formSettings: FormSettings
): ValidationResult<Record<string, string>> {
    const fieldMap = new Map<string, FormField>();
    for (const field of formSettings.fields) {
        fieldMap.set(field.id, field);
    }

    const validated: Record<string, string> = {};

    for (const [fieldId, rawValue] of Object.entries(customFields)) {
        const fieldDef = fieldMap.get(fieldId);
        if (!fieldDef) {
            return { valid: false, error: `Unknown custom field: ${fieldId}` };
        }

        const trimmedValue = rawValue.trim();
        if (trimmedValue.length === 0) {
            return { valid: false, error: `Custom field '${fieldId}' cannot be empty` };
        }

        if (fieldDef.type === "text") {
            if (trimmedValue.length > MAX_CUSTOM_TEXT_LENGTH) {
                return {
                    valid: false,
                    error: `Custom field '${fieldId}' must be at most ${MAX_CUSTOM_TEXT_LENGTH} characters`,
                };
            }
            validated[fieldId] = trimmedValue;
        } else if (fieldDef.type === "date") {
            if (!isIsoDate(trimmedValue)) {
                return {
                    valid: false,
                    error: `Custom field '${fieldId}' must be a valid date (YYYY-MM-DD)`,
                };
            }
            validated[fieldId] = trimmedValue;
        } else if (fieldDef.type === "datetime") {
            if (!isIsoDateTime(trimmedValue)) {
                return {
                    valid: false,
                    error: `Custom field '${fieldId}' must be a valid ISO 8601 date-time string`,
                };
            }
            validated[fieldId] = trimmedValue;
        } else if (fieldDef.type === "email") {
            if (!isEmail(trimmedValue)) {
                return {
                    valid: false,
                    error: `Custom field '${fieldId}' must be a valid email address`,
                };
            }
            validated[fieldId] = trimmedValue;
        }
    }

    return { valid: true, data: validated };
}
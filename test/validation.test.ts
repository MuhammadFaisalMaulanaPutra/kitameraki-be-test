import { test } from "node:test";
import * as assert from "node:assert/strict";
import {
    isEmail,
    isIsoDate,
    isIsoDateTime,
    validateBulkDeleteIds,
    validateCreateTask,
    validateCustomFieldsWithSettings,
    validateGetTasksQuery,
    validateSaveFormSettings,
    validateUpdateTask,
} from "../src/lib/validation";

const ORG_ID = "11111111-2222-3333-4444-555555555555";
const TASK_ID = "550e8400-e29b-41d4-a716-446655440000";

test("isIsoDate, isIsoDateTime, and isEmail validate formats accurately", () => {
    assert.equal(isIsoDate("2026-12-20"), true);
    assert.equal(isIsoDate("2026-02-30"), false);
    assert.equal(isIsoDateTime("2026-12-20T10:00:00Z"), true);
    assert.equal(isIsoDateTime("2026-02-30T10:00:00Z"), false);
    assert.equal(isEmail("user@example.com"), true);
    assert.equal(isEmail("invalid-email"), false);
});

test("validateCreateTask validates required fields and rejects unknown keys", () => {
    const valid = validateCreateTask({
        id: TASK_ID,
        organizationId: ORG_ID,
        title: "Write tests",
        status: "todo",
    });
    assert.equal(valid.valid, true);

    const blankTitle = validateCreateTask({
        id: TASK_ID,
        organizationId: ORG_ID,
        title: "   ",
        status: "todo",
    });
    assert.equal(blankTitle.valid, false);

    const extraProp = validateCreateTask({
        id: TASK_ID,
        organizationId: ORG_ID,
        title: "Task",
        status: "todo",
        extra: "nope",
    });
    assert.equal(extraProp.valid, false);
});

test("validateUpdateTask rejects empty object and id/organizationId", () => {
    assert.equal(validateUpdateTask({}).valid, false);
    assert.equal(validateUpdateTask({ id: TASK_ID }).valid, false);
    assert.equal(validateUpdateTask({ organizationId: ORG_ID }).valid, false);
    assert.equal(validateUpdateTask({ status: "completed" }).valid, true);
});

test("validateBulkDeleteIds requires non-empty UUID array", () => {
    assert.equal(validateBulkDeleteIds([]).valid, false);
    assert.equal(validateBulkDeleteIds(["not-uuid"]).valid, false);
    assert.equal(validateBulkDeleteIds([TASK_ID]).valid, true);
});

test("validateGetTasksQuery handles defaults, filters, and invalid pagination", () => {
    const defaults = validateGetTasksQuery(new URLSearchParams({ organizationId: ORG_ID }));
    assert.equal(defaults.valid, true);
    if (defaults.valid) {
        assert.equal(defaults.data.page, 1);
        assert.equal(defaults.data.limit, 10);
    }

    assert.equal(validateGetTasksQuery(new URLSearchParams({ organizationId: ORG_ID, page: "0" })).valid, false);
    assert.equal(validateGetTasksQuery(new URLSearchParams({ organizationId: ORG_ID, limit: "101" })).valid, false);
    assert.equal(validateGetTasksQuery(new URLSearchParams({ organizationId: ORG_ID, tags: "work,work" })).valid, false);
});

test("validateSaveFormSettings and validateCustomFieldsWithSettings enforce schema", () => {
    const settingsResult = validateSaveFormSettings({
        fields: [
            { id: "client_email", name: "Client Email", type: "email", order: 1, column: 1 },
            { id: "start_date", name: "Start Date", type: "date", order: 2, column: 2 },
        ],
    });
    assert.equal(settingsResult.valid, true);

    assert.equal(
        validateSaveFormSettings({
            fields: [{ id: "f1", name: "Bad Col", type: "text", order: 1, column: 3 }],
        }).valid,
        false
    );

    const formSettings = {
        organizationId: ORG_ID,
        fields: settingsResult.valid ? settingsResult.data.fields : [],
    };

    assert.equal(validateCustomFieldsWithSettings({ client_email: "a@b.com" }, formSettings).valid, true);
    assert.equal(validateCustomFieldsWithSettings({ client_email: "bad" }, formSettings).valid, false);
    assert.equal(validateCustomFieldsWithSettings({ unknown: "x" }, formSettings).valid, false);
});
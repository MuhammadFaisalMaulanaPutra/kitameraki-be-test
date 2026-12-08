import { test } from "node:test";
import * as assert from "node:assert/strict";
import { buildPaginatedTaskQuerySpec, buildTaskCountQuerySpec } from "../src/lib/taskQuery";

const ORG_ID = "11111111-2222-3333-4444-555555555555";

test("buildTaskCountQuerySpec and buildPaginatedTaskQuerySpec use parameterized SQL", () => {
    const params = {
        organizationId: ORG_ID,
        search: "' OR 1=1 --",
        status: "todo" as const,
        priority: "high" as const,
        tags: ["work", "urgent"],
        page: 2,
        limit: 10,
    };

    const countSpec = buildTaskCountQuerySpec(params);
    assert.equal(countSpec.query.includes("SELECT VALUE COUNT(1)"), true);
    assert.equal(countSpec.query.includes("CONTAINS(c.title, @search, true)"), true);
    assert.equal(countSpec.query.includes("' OR 1=1 --"), false);

    const dataSpec = buildPaginatedTaskQuerySpec(params);
    assert.equal(dataSpec.query.includes("OFFSET @offset LIMIT @limit"), true);
    assert.deepEqual(
        (dataSpec.parameters ?? []).slice(-2),
        [
            { name: "@offset", value: 10 },
            { name: "@limit", value: 10 },
        ]
    );
});
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Marketing and Executive default views show setup status, not offline results", async () => {
  const [workspace, overview, navigation] = await Promise.all([
    readFile(new URL("../components/product-workspace.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/module-overview.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/module-navigation.ts", import.meta.url), "utf8"),
  ]);
  assert.match(workspace, /sectionId = "overview"/);
  assert.match(workspace, /<ModuleOverview productId=\{productId\} \/>/);
  assert.doesNotMatch(workspace, /Run synthetic sample|SYNTHETIC MODULE RESPONSE|getSyntheticProductDemo/);
  assert.doesNotMatch(overview, /Bundled offline\/synthetic sample|synthetic metrics|fixture pipeline|sample results/i);
  assert.match(overview, /Offline demos have been removed from the product view/);
  assert.match(overview, /Nine Marketing roles/);
  assert.match(overview, /Campaign workspace/);
  assert.match(overview, /Marketing reporting/);
  assert.match(overview, /Seven Executive pillars/);
  assert.match(overview, /Executive assessments/);
  assert.match(overview, /Actions and reporting/);
  assert.match(navigation, /availability: "catalog" \| "not-configured"/);
  assert.doesNotMatch(navigation, /availability: "demo"/);
});

test("module sections remain navigable but unsupported Marketing and Executive sections show setup state", async () => {
  const [sidebar, routes, workspace] = await Promise.all([
    readFile(new URL("../components/module-sidebar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/module-navigation.ts", import.meta.url), "utf8"),
    readFile(new URL("../components/product-workspace.tsx", import.meta.url), "utf8"),
  ]);
  for (const section of ["agents", "campaigns", "reports", "pillars", "assessments", "actions", "tasks", "approvals", "documentation"]) {
    assert.ok(routes.includes(`id: "${section}"`), `missing section ${section}`);
  }
  assert.match(sidebar, /href=\{href\}/);
  assert.match(workspace, /This section has no live tenant-backed workflow yet/);
});

test("Operation One still renders its authenticated real-draft workflow and all role status", async () => {
  const operationOne = await readFile(new URL("../components/operation-one-workflows.tsx", import.meta.url), "utf8");
  assert.match(operationOne, /sectionId === "overview"/);
  assert.match(operationOne, /All Operation One components/);
  assert.match(operationOne, /AGENTS & WORKFLOWS/);
  assert.match(operationOne, /APPROVALS/);
  assert.match(operationOne, /DOCUMENTATION/);
  assert.match(operationOne, /createOperationDraft/);
  assert.match(operationOne, /useSupabaseAccessToken/);
});

test("no frontend code calls a synthetic demo endpoint", async () => {
  const [api, workspace, overview, catalog] = await Promise.all([
    readFile(new URL("../lib/api.ts", import.meta.url), "utf8"),
    readFile(new URL("../components/product-workspace.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/module-overview.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/product-catalog.tsx", import.meta.url), "utf8"),
  ]);
  assert.doesNotMatch(api, /getSyntheticProductDemo|\/demo/);
  assert.doesNotMatch(workspace, /getSyntheticProductDemo|\/demo/);
  assert.doesNotMatch(overview, /getSyntheticProductDemo|\/demo/);
  assert.doesNotMatch(catalog, /Pilot available/);
});

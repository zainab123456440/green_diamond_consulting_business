import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the default product view renders the complete overview without choosing a subsection", async () => {
  const [workspace, overview] = await Promise.all([
    readFile(new URL("../components/product-workspace.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/module-overview.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(workspace, /sectionId = "overview"/);
  assert.match(workspace, /section\.id === "overview"\s*\?\s*\(/);
  assert.match(workspace, /<ModuleOverview productId=\{productId\} \/>/);
  assert.match(overview, /expectedCount = productId === "marketing" \? 9 : 7/);
  assert.match(overview, /Nine-role marketing workforce/);
  assert.match(overview, /Draft content and campaign status/);
  assert.match(overview, /Run and reporting summary/);
  assert.match(overview, /Pillar assessments/);
  assert.match(overview, /Assessment and report summary/);
  assert.match(overview, /Suggested and tenant-backed actions/);
});

test("all sidebar sections remain optional links, and Operation One overview exposes full status", async () => {
  const [sidebar, routes, operationOne] = await Promise.all([
    readFile(new URL("../components/module-sidebar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/module-navigation.ts", import.meta.url), "utf8"),
    readFile(new URL("../components/operation-one-workflows.tsx", import.meta.url), "utf8"),
  ]);
  for (const section of ["agents", "campaigns", "reports", "pillars", "assessments", "actions", "tasks", "approvals", "documentation"]) {
    assert.ok(routes.includes(`id: "${section}"`), `missing optional section ${section}`);
  }
  assert.match(sidebar, /href=\{href\}/);
  assert.match(operationOne, /sectionId === "overview"/);
  assert.match(operationOne, /All Operation One components/);
  assert.match(operationOne, /AGENTS & WORKFLOWS/);
  assert.match(operationOne, /APPROVALS/);
  assert.match(operationOne, /DOCUMENTATION/);
  assert.match(operationOne, /: catalog\?\.agents/);
});

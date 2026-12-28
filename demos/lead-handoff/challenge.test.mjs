import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "./challenge.mjs";

const data = JSON.parse(readFileSync(new URL("browser.json", import.meta.url)));
test("Who gets the task if the owner changes?", () => {
  assert.equal(data["00"].length,12);
  assert.equal(assess(data,[4]).task,null);
  assert.equal(assess(data,[0,1]).human,false);
  assert.deepEqual(assess(data,[0,1,2,2,4]).task,{ref:"FOLLOW-L12",lead:"L12",owner:"SDR-West",action:"Call the returning contact"});
  assert.equal(assess(data,[2,1,2]).task.owner,"SDR-West");
  assert.equal(assess(data,[0,1,2,3,2]).task,null);
});

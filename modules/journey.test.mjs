import test from "node:test";
import assert from "node:assert/strict";
import { evaluateJourney } from "./journey.mjs";

const result = input => Object.fromEntries(evaluateJourney({schemaVersion:1, ...input}).checks
  .map(check => [check.id.replace(/^journey\./, ""), check.status]));

test("no observations are all not checked", () => {
  const report = evaluateJourney({schemaVersion:1});
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.checks.length, 6);
  assert.ok(report.checks.every(c => c.status === "not_checked"));
  assert.equal(new Set(report.checks.map(c => c.id)).size, 6);
});

test("complete compliant evidence passes all checks", () => {
  const statuses = result({
    responsive: [{viewportWidth:390,contentWidth:391},{viewportWidth:1280,contentWidth:1280}],
    keyboard: {completed:true, focusVisible:true},
    flow: {expectedSteps:["start","confirm","done"],completedSteps:["start","optional","confirm","done"]},
    locale: {expectedPath:"/ar/متجر/",actualPath:"/ar/متجر",expectedLanguage:"ar",language:"ar-EG",direction:"rtl"},
  });
  assert.ok(Object.values(statuses).every(s => s === "pass"));
});

test("observed failures are not disguised as missing coverage", () => {
  assert.deepEqual(result({
    responsive:[{viewportWidth:390,contentWidth:392}],
    keyboard:{completed:false,focusVisible:false},
    flow:{expectedSteps:["first","final"],completedSteps:["final","first"]},
    locale:{expectedPath:"/ar/product",actualPath:"/ar",expectedLanguage:"ar",language:"en",direction:"ltr"},
  }), {
    responsive_overflow:"fail", keyboard_completion:"fail", focus_visibility:"fail",
    key_flow:"fail", locale_equivalent_path:"fail", arabic_rtl:"fail",
  });
});

test("desktop-only healthy measurements do not certify small screens", () => {
  assert.equal(result({responsive:[{viewportWidth:1280,contentWidth:1280}]}).responsive_overflow,"not_checked");
  assert.equal(result({responsive:[{viewportWidth:1280,contentWidth:1290}]}).responsive_overflow,"fail");
});

test("missing evidence is handled independently from explicit false", () => {
  const statuses = result({keyboard:{completed:false}, flow:{expectedSteps:["open"]},
    locale:{actualPath:"/ar/items",expectedLanguage:"ar",language:"ar"}});
  assert.equal(statuses.keyboard_completion,"fail");
  for (const id of ["focus_visibility","key_flow","locale_equivalent_path","arabic_rtl"]) {
    assert.equal(statuses[id],"not_checked");
  }
});

test("empty observed attempts fail when a required flow is defined", () => {
  assert.equal(result({flow:{expectedSteps:["open"],completedSteps:[]}}).key_flow,"fail");
  assert.equal(result({flow:{expectedSteps:[],completedSteps:[]}}).key_flow,"not_checked");
  assert.equal(result({flow:{expectedSteps:["open","open"],completedSteps:["open"]}}).key_flow,"fail");
});

test("Arabic needs RTL; an English test cannot verify Arabic", () => {
  assert.equal(result({locale:{language:"ar",direction:"rtl"}}).arabic_rtl,"pass");
  assert.equal(result({locale:{language:"ar",direction:"ltr"}}).arabic_rtl,"fail");
  assert.equal(result({locale:{language:"en",direction:"ltr"}}).arabic_rtl,"not_checked");
});

test("reports do not copy user field values", () => {
  const report = evaluateJourney({schemaVersion:1, locale:{actualPath:"/ar/private-customer"},
    flow:{expectedSteps:["private-order-284"],completedSteps:[]}});
  assert.doesNotMatch(JSON.stringify(report),/private-customer|private-order/u);
});

test("invalid snapshot shapes throw without false success", () => {
  for (const input of [null, [], 3, {}, {schemaVersion:2},
    {schemaVersion:1,responsive:[{viewportWidth:390,contentWidth:Infinity}]},
    {schemaVersion:1,responsive:[{viewportWidth:0,contentWidth:400}]},
    {schemaVersion:1,keyboard:{completed:"false"}},
    {schemaVersion:1,flow:{expectedSteps:[""]}},
    {schemaVersion:1,locale:{actualPath:"https://example.test"}},
    {schemaVersion:1,locale:{actualPath:"//example.test/a"}},
    {schemaVersion:1,locale:{actualPath:"/ar?session=private"}},
    {schemaVersion:1,locale:{direction:"RTL"}}]) {
    assert.throws(() => evaluateJourney(input), TypeError);
  }
});

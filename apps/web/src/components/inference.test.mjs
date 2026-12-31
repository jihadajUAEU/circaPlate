import test from "node:test"; import assert from "node:assert/strict";
import { inferDish, safetyLight, parseNote } from "./inference.js";
test("no meat -> halal likely, never verified", () => { const r=inferDish("Vegetable rice","prepared_meals"); assert.equal(r.halal,"likely"); assert.equal(r.vegetarian,"likely"); });
test("meat -> halal unknown, not vegetarian", () => { const r=inferDish("Chicken biryani",""); assert.equal(r.halal,"unknown"); assert.equal(r.vegetarian,"no"); assert.equal(r.category,"protein_meat"); });
test("allergens from name", () => { assert.ok(inferDish("Dairy sauce").allergens.includes("milk")); assert.ok(inferDish("Bread rolls").allergens.includes("gluten")); assert.ok(inferDish("Peanut satay").allergens.includes("nuts")); assert.ok(inferDish("Hummus").allergens.includes("sesame")); });
test("never invents temp/hours/useby", () => { const r=inferDish("Cheese pasta","dairy"); assert.equal(r.temp,null); assert.equal(r.hours,null); assert.equal(r.expired,null); });
test("trimmings compost suggestion", () => assert.equal(inferDish("Vegetable trimmings").destination,"compost"));
test("safety light hold/amber/green", () => {
  assert.equal(safetyLight({expired:true}).level,"hold");
  assert.equal(safetyLight({temp:"",hours:1,expired:false,allergen_status:"none"}).level,"hold");
  assert.equal(safetyLight({temp:65,hours:1,expired:false,allergen_status:"none",packaging:"covered",category:"prepared_meals"},{prepared_meals:{highRisk:true}}).level,"green");
  assert.equal(safetyLight({temp:30,hours:1,expired:false,allergen_status:"none",packaging:"covered",category:"dairy"},{dairy:{highRisk:true}}).level,"hold");
});

test("parseNote extracts explicit facts for confirm-each", () => {
  const r = parseNote("2 kg tomato soup, sealed containers, 4 C, prepared 1 hour ago, in date, contains milk, vegetarian");
  assert.equal(r.grams, 2000); assert.equal(r.temp, 4); assert.equal(r.hours, 1);
  assert.equal(r.packaging, "sealed"); assert.equal(r.expired, false);
  assert.deepEqual(r.allergens, ["milk"]); assert.equal(r.vegetarian, true);
  assert.match(r.name, /tomato soup/i);
});
test("parseNote invents nothing when absent", () => {
  const r = parseNote("leftover rice");
  assert.equal(r.temp, undefined); assert.equal(r.hours, undefined); assert.equal(r.expired, undefined);
});

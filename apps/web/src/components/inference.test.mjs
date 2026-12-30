import test from "node:test"; import assert from "node:assert/strict";
import { inferDish, safetyLight } from "./inference.js";
test("no meat -> halal likely, never verified", () => { const r=inferDish("Vegetable rice","prepared_meals"); assert.equal(r.halal,"likely"); assert.equal(r.vegetarian,"likely"); });
test("meat -> halal unknown, not vegetarian", () => { const r=inferDish("Chicken biryani",""); assert.equal(r.halal,"unknown"); assert.equal(r.vegetarian,"no"); assert.equal(r.category,"protein_meat"); });
test("allergens from name", () => { assert.ok(inferDish("Dairy sauce").allergens.includes("milk")); assert.ok(inferDish("Bread rolls").allergens.includes("gluten")); assert.ok(inferDish("Peanut satay").allergens.includes("nuts")); assert.ok(inferDish("Hummus").allergens.includes("sesame")); });
test("never invents temp/hours/useby", () => { const r=inferDish("Cheese pasta","dairy"); assert.equal(r.temp,null); assert.equal(r.hours,null); assert.equal(r.expired,null); });
test("trimmings compost suggestion", () => assert.equal(inferDish("Vegetable trimmings").destination,"compost"));
test("safety light hold/amber/green", () => {
  assert.equal(safetyLight({expired:true}).level,"hold");
  assert.equal(safetyLight({temp:"",hours:1,expired:false,allergen_status:"none"}).level,"amber");
  assert.equal(safetyLight({temp:65,hours:1,expired:false,allergen_status:"none",packaging:"covered",category:"prepared_meals"},{prepared_meals:{highRisk:true}}).level,"green");
  assert.equal(safetyLight({temp:30,hours:1,expired:false,allergen_status:"none",packaging:"covered",category:"dairy"},{dairy:{highRisk:true}}).level,"hold");
});

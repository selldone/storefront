import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { parse } from "@vue/compiler-sfc";
import ts from "typescript";

const resolve = createRequire(import.meta.url).resolve;
function load(source, dependencies = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, { exports, require: name => dependencies[name] ?? {} });
  return exports;
}

const map = "@selldone/core-js/helper/map/MapHelper";
const carriers = "@selldone/core-js/enums/logistic/ShopTransportations";
const page = parse(readFileSync(new URL("./StorefrontPageBasketCart.vue", import.meta.url), "utf8"));
const component = load(page.descriptor.script.content, {
  [map]: load(readFileSync(resolve(map + ".ts"), "utf8")),
  [carriers]: load(readFileSync(resolve(carriers + ".ts"), "utf8")),
  "@selldone/components-vue/plugins/gtag/GtagEcommerce": { GtagEcommerce: { MeasuringCheckoutSteps() {} } },
}).default;

test("all-pickup requires a pickup selection for every vendor and the store", () => {
  const a = { vendor_id: 7, type: "Pickup" };
  const b = { vendor_id: 11, type: "Pickup" };
  const ctx = { vendor_shipping_options: [a, b], store_shipping_options: [{}], delivery_info: { type: "Pickup" } };
  const allPickup = () => component.computed.all_is_pickup.call(ctx);
  assert.equal(allPickup(), false);
  const sparse = [];
  sparse[4] = a;
  ctx.delivery_info.vendor_shippings = sparse;
  assert.equal(allPickup(), false);
  sparse[9] = b;
  assert.equal(allPickup(), true);
  ctx.delivery_info.vendor_shippings = JSON.parse(JSON.stringify(sparse));
  assert.equal(allPickup(), true);
  ctx.delivery_info.vendor_shippings = { 7: a, 11: { ...b, type: "Custom courier" } };
  assert.equal(allPickup(), false);
  ctx.delivery_info.vendor_shippings = { 11: b, 7: a };
  ctx.delivery_info.type = "Post";
  assert.equal(allPickup(), false);
  ctx.store_shipping_options = [];
  assert.equal(allPickup(), true);
  ctx.extra_shipping_counts = 1;
  assert.equal(allPickup(), false);
  ctx.extra_shipping_counts = 0;
  ctx.connect_shipping_options = [{}];
  assert.equal(allPickup(), false);
  ctx.connect_shipping_options = [];
  ctx.vendor_shipping_options = [];
  assert.equal(allPickup(), false);
});

test("checkout validates real coordinates including zero and honors address-only checkout", () => {
  const valid = receiver_info => component.computed.is_valid_location.call({ receiver_info });
  for (const [lng, lat] of [[0, 0], ["0", "24.5"], [-180, 90], [180, -90]]) {
    assert.equal(valid({ location: { lng, lat } }), true);
  }
  for (const [lng, lat] of [[181, 0], [1, -91], ["", 0], [0, " "], [null, 1], [1, NaN], [false, 0]]) {
    assert.equal(valid({ location: { lng, lat } }), false);
  }
  assert.equal(valid(null), false);
  assert.equal(component.computed.is_valid_location.call({ no_map: true, receiver_info: { address: "Sample Lane" } }), true);
});

test("the optional service contact form needs an eligible bill, a guest, and no shipping address", () => {
  const guest = { has_guest_payment: true, isService: true, bill: { vendor_service_guest_contact: true } };
  const visible = overrides => component.computed.show_guest_service_contact.call({ ...guest, ...overrides });
  assert.equal(visible({}), true);
  for (const blocked of [
    { bill: null }, { bill: {} }, { bill: { vendor_service_guest_contact: "true" } },
    { has_guest_payment: false }, { user: { id: 2 } }, { has_delivery: true }, { isService: false },
    { receiver_info: { address: "Delivery address" } },
  ]) {
    assert.equal(visible(blocked), false);
  }
  assert.equal(component.computed.enter_guest_email_error.call({ ...guest, guest_email: "guest@example.test" }), false);
});

test("the guest can enter, edit, and clear contact details without changing delivery or billing", () => {
  const basket = {
    guest_email: "guest@example.test", receiver_info: { country: "US" },
    billing: { name: "Billing only" }, delivery_info: { pickup_address: { name: "Pickup only" } },
  };
  const ctx = {
    ...component.methods, basket, bill: {}, show_guest_service_contact: true,
    get receiver_info() { return this.basket.receiver_info; },
    config_version: 0,
  };
  ctx.loadFromBasket();
  assert.equal(ctx.guest_name, "");
  assert.equal(ctx.guest_phone, "");
  ctx.saveGuestContact();
  assert.equal(ctx.config_version, 0);
  ctx.guest_name = " Alex ";
  ctx.guest_phone = "+1 555 0100";
  ctx.saveGuestContact();
  assert.equal(ctx.config_version, 1);
  assert.equal(ctx.pending_config_save, true);
  assert.deepEqual({ ...basket.receiver_info }, { country: "US", name: "Alex", phone: "+1 555 0100" });
  ctx.loadFromBasket();
  assert.equal(ctx.guest_name, "Alex");
  assert.equal(ctx.guest_phone, "+1 555 0100");
  ctx.guest_name = ctx.guest_phone = "";
  ctx.show_guest_service_contact = false;
  ctx.saveGuestContact();
  assert.equal(ctx.config_version, 1);
  ctx.show_guest_service_contact = true;
  ctx.saveGuestContact();
  assert.equal(ctx.config_version, 2);
  assert.deepEqual({ ...basket.receiver_info }, { country: "US", name: null, phone: null });
  assert.equal(basket.guest_email, "guest@example.test");
  assert.deepEqual(basket.billing, { name: "Billing only" });
  assert.deepEqual(basket.delivery_info, { pickup_address: { name: "Pickup only" } });
});

test("only confirming a switch to delivery clears the store pickup", () => {
  const receiver = { address: "Pickup station", phone: "5550100" };
  const vendor = [{ vendor_id: 3, type: "Pickup" }];
  const delivery = { type: "Pickup", pickup_address: receiver, vendor_shippings: vendor };
  const saved = [];
  const ctx = {
    ...component.methods, basket: { receiver_info: receiver }, delivery_info: delivery,
    USER: () => ({ phone: "5550101" }),
    $nextTick: callback => callback(),
    setBasketConfig() { saved.push(this.basket.receiver_info); },
  };
  ctx.openShippingAddress(true);
  assert.equal(ctx.map_dialog, true);
  assert.equal(delivery.type, "Pickup");
  assert.equal(ctx.basket.receiver_info, receiver);
  ctx.map_dialog = false;
  assert.deepEqual(saved, []);

  // The next ordinary address edit must not consume the canceled switch.
  ctx.openShippingAddress();
  ctx.onClickSetLocation({ ...receiver, phone: "5550102" });
  assert.equal(delivery.pickup_address, receiver);
  assert.equal(delivery.type, "Pickup");

  ctx.openShippingAddress(true);
  const address = { address: "Delivery station" };
  ctx.onClickSetLocation(address);
  assert.equal(ctx.map_dialog, false);
  assert.equal(ctx.basket.receiver_info, address);
  assert.equal(address.phone, "5550101");
  assert.equal(delivery.type, null);
  assert.equal(Object.hasOwn(delivery, "pickup_address"), false);
  assert.equal(delivery.vendor_shippings, vendor);
  assert.deepEqual(saved, [{ ...receiver, phone: "5550102" }, address]);
});

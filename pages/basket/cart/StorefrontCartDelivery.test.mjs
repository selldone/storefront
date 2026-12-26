import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { parse } from "@vue/compiler-sfc";
import ts from "typescript";
import { compile, createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { createI18n } from "vue-i18n";

const resolve = createRequire(import.meta.url).resolve;
function load(source, dependencies = {}, globals = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, { exports, require: name => dependencies[name] ?? {}, ...globals });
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

test("the deposit path precedes payment and uses the active service quote, including refund rates", async () => {
  const source = page.descriptor.template.content;
  const receipt = source.slice(source.indexOf('<div v-if="deposit_unavailable'), source.indexOf('<!-- END OF PRICES -->'));
  const previewStart = source.indexOf("<s-service-deposit-preview");
  assert.ok(previewStart > source.indexOf("<s-order-checkout-form"));
  assert.ok(previewStart < source.indexOf('@click.stop="goToPaymentBasket(null)"'));
  const actionStart = source.indexOf("<v-btn", previewStart);
  const render = compile(
    receipt.slice(0, receipt.lastIndexOf("</div>")) +
    source.slice(previewStart, source.indexOf("/>", previewStart) + 2) +
    source.slice(actionStart, source.indexOf("</v-btn>", actionStart) + "</v-btn>".length),
  );
  const preview = parse(readFileSync(resolve("@selldone/components-vue/storefront/payment/SServiceDepositPreview.vue"), "utf8"));
  const previewComponent = load(preview.descriptor.script.content, { vue: { defineComponent: value => value } }).default;
  const policy = parse(readFileSync(resolve("@selldone/components-vue/storefront/payment/SServiceDepositPolicy.vue"), "utf8"));
  const renderPolicy = compile(policy.descriptor.template.content);
  const messages = {};
  for (const locale of ["en", "fa"]) {
    const catalog = family => load(readFileSync(resolve("@selldone/translate/" + family + "/" + locale + ".ts"), "utf8")).default;
    messages[locale] = { ...catalog("shop"), global: catalog("global") };
  }
  const quote = { amount: 20, remaining: 75, currency: "USD", gateways: ["stripe_usd"] };
  const bill = { sum: 95, can_pay: true, service_deposit: quote };
  const items = [{ product_id: 24, product: { title: "Consultation" }, preferences: { appointment: { slot_minutes: 45 } } }];
  async function receiptHtml(locale, { service = true, busy = false, refreshing = false, postOrder = false } = {}) {
    const app = createSSRApp({
      render: postOrder ? renderPolicy : render,
      data: () => ({ busy_save: false, intersect_payment_btn: false, isMobile: true }),
      computed: {
        ...component.computed, basket: () => ({ bill, items }), deposit: () => quote,
        isService: () => service, isSubscription: () => false, light_checkout: () => true,
        refreshing_price: () => refreshing, busy_bill: () => busy,
        canPayAndComplete: () => true, is_service_need_pricing: () => false, bottom_nav_show: () => false,
        enter_guest_email_error: () => false, guest_service_save_failed: () => false,
        checkout_config_busy: () => false, business_vat_unsaved: () => false,
      },
    });
    app.config.warnHandler = warning => assert.fail(warning);
    app.use(createI18n({ legacy: false, messages, locale, fallbackLocale: "en", missingWarn: false, fallbackWarn: false }));
    app.config.globalProperties.getCurrentLanguage = () => ({ full_locale: locale === "fa" ? "fa-IR" : "en-US" });
    app.config.globalProperties.$vuetify = { display: { xs: true } };
    app.component("VBtn", { render() { return h("button", this.$slots.default()); } });
    app.component("VFabTransition", () => null);
    app.component("VProgressCircular", () => null);
    app.component("CreditCard", () => null);
    app.component("UPrice", ({ amount, currency }) => h("b", { "data-code": currency }, amount));
    app.component("SServiceDepositPreview", {
      ...previewComponent, render: compile(preview.descriptor.template.content),
      components: {
        Clock: () => null, ChevronDown: () => null,
        UServicePaymentPath: ({ block }, { slots }) => h("ol", block.nodes.map(node =>
          h("li", [node.label, node.isAmount ? slots.amount({ node }) : node.caption]))),
      },
    });
    app.component("TriangleAlert", () => null);
    app.component("ULoadingEllipsis", () => null);
    return renderToString(app);
  }
  for (const locale of ["en", "fa", "missing"]) {
    const html = await receiptHtml(locale);
    assert.match(html, /Consultation.*data-code="USD">95<\/b>.*data-code="USD">20<\/b>.*data-code="USD">75<\/b>/s);
    assert.ok(html.includes(locale === "fa" ? "پرداخت پس از تأیید" : "Pay after confirmation"));
    assert.match(html, /<\/section>.*<button.*select-address-button/s);
    assert.doesNotMatch(html, /s--shop-basket-buy-button/);
    assert.doesNotMatch(html, /Refund if|بازپرداخت/);
  }
  Object.assign(quote, { deposit_amount: 20, cancel_refund: 10, no_show_refund: 0, cancel_refund_percent: 50, no_show_refund_percent: 0 });
  for (const locale of ["en", "fa", "missing"]) {
    const html = await receiptHtml(locale);
    assert.match(html, locale === "fa" ? /بیعانه هنگام سفارش.*لغو از طرف شما.*50٪ از بیعانه.*عدم حضور.*0٪ از بیعانه.*سایر پرداخت‌ها/s
      : /45 min.*Deposit now.*Seller confirms.*No automatic charge.*Refund if you cancel.*50% of your deposit.*don’t show up.*0% of your deposit.*other payments/s);
    const summaries = [...html.matchAll(/<summary>(.*?)<\/summary>/gs)].map(match => match[1]);
    assert.equal(summaries.length, 2);
    assert.match(summaries[0], /data-code="USD">10<\/b>/);
    assert.match(summaries[1], /data-code="USD">0<\/b>/);
  }
  for (const state of [{ busy: true }, { refreshing: true }, { service: false }]) {
    assert.doesNotMatch(await receiptHtml("en", state), /s-deposit-preview/);
  }
  // Percentages are terms, not ratios inferred from the rounded refund.
  Object.assign(quote, { currency: "JPY", deposit_amount: 3, cancel_refund: 1, cancel_refund_percent: 40 });
  assert.match(await receiptHtml("en"), /Pay now.*Reservation deposit.*data-code="JPY">3<\/b>.*Deposit refunds.*40% of your deposit.*data-code="JPY">1<\/b>.*Seller keeps.*data-code="JPY">2<\/b>/s);
  items.push({ product_id: 93, product: { title: "Workshop" } });
  Object.assign(quote, { cancel_refund_percent: null, refund_rates: [
    { product_id: 24, cancel_refund_percent: 50, no_show_refund_percent: 0 },
    { product_id: 93, cancel_refund_percent: 25, no_show_refund_percent: 0 },
  ] });
  assert.match(await receiptHtml("en"), /Consultation.*50% of your deposit.*Workshop.*25% of your deposit.*don’t show up.*0% of your deposit/s);

  Object.assign(quote, { currency: "USD", deposit_amount: 15, cancel_refund: 7.5 });
  quote.refund_reason = "no_show";
  assert.match(await receiptHtml("en", { postOrder: true }), /Customer did not attend.*Refund.*data-code="USD">0<\/b>/s);
  assert.doesNotMatch(await receiptHtml("en", { postOrder: true }), /Refund if you cancel/);
  quote.refund_reason = "customer_cancel";
  assert.match(await receiptHtml("en", { postOrder: true }), /order has been withdrawn.*Refund.*data-code="USD">7.5<\/b>/s);
  assert.doesNotMatch(await receiptHtml("en", { postOrder: true }), /don’t show up/);
  delete quote.refund_reason;
  const ctx = { bill, get deposit_unavailable() { return component.computed.deposit_unavailable.call(this); } };
  assert.equal(component.computed.can_pay.call(ctx), true);
  for (const invalid of [{ separate: true, gateways: [] }, { gateways: [] }, { ...quote, remaining: 0 }, { ...quote, available: false }]) {
    bill.service_deposit = invalid;
    assert.equal(component.computed.can_pay.call(ctx), false);
    const html = await receiptHtml("en");
    assert.match(html, invalid.separate ? /separate order/ : /Unavailable/);
    assert.doesNotMatch(html, /s-deposit-preview/);
    component.methods.submitServiceOrder.call(ctx);
    component.methods.goToPaymentBasket.call(ctx);
  }
  delete bill.service_deposit;
  assert.equal(component.computed.can_pay.call(ctx), true);
  assert.doesNotMatch(await receiptHtml("en"), /s-deposit-preview/);
  assert.match(await receiptHtml("en"), /s--shop-basket-buy-button/);
});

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

test("a service reservation waits for guest details to save and keeps the returned order in guest history", async () => {
  const history = [], submitted = [], routes = [], receipts = [];
  let online = false;
  const { methods, computed } = load(page.descriptor.script.content, {
    "@selldone/core-js/helper/local-storage/StorefrontLocalStorages": {
      StorefrontLocalStorages: { AddCurrentGuestCodeToHistory: (...args) => history.push(args) },
    },
    "@selldone/components-vue/plugins/notification/NotificationService.ts": {
      __esModule: true, default: { showLaravelError() {}, showSuccessAlert: (...args) => receipts.push(args) },
    },
  }, {
    window: { XAPI: { PUT_SET_BASKET_CONFIG: () => "/config", POST_SUBMIT_SERVICE_BASKET: () => "/submit" } },
    axios: {
      async put(url, payload) {
        if (!online) throw new Error("Offline");
        return { data: payload };
      },
      async post(url, payload) {
        submitted.push({ ...payload });
        return { data: { basket_id: 7, code: "guest-fixture" } };
      },
    },
  }).default;
  const ctx = {
    ...methods, type: "SERVICE", isService: true, has_guest_payment: true, USER: () => null,
    $shop: { name: "fixture" }, basket: { id: 7, code: "guest-fixture", guest_email: "old@example.test" },
    guest_email: "guest@example.test", guest_name: "Guest", guest_phone: "555-0100",
    show_guest_service_contact: true, config_version: 0,
    get guest_service_save_failed() { return computed.guest_service_save_failed.call(this); },
    get enter_guest_email_error() { return computed.enter_guest_email_error.call(this); },
    get checkout_config_busy() { return computed.checkout_config_busy.call(this); },
    get receiver_info() { return this.basket.receiver_info; },
    isObject: () => false, setBasketBill() {}, fetchBasketAndShop() {}, $t: key => key,
    GetUserSelectedCurrency: () => ({ code: "USD" }), $router: { push: route => routes.push(route) },
  };
  ctx.saveGuestContact();
  ctx.submitServiceOrder();
  assert.equal(submitted.length, 0);
  await ctx.saveBasketConfig();
  assert.equal(ctx.guest_service_save_failed, true);
  ctx.submitServiceOrder();
  assert.equal(submitted.length, 0);
  online = true;
  ctx.setBasketConfig();
  await ctx.saveBasketConfig();
  assert.equal(ctx.guest_service_save_failed, false);
  assert.equal(ctx.basket.guest_email, "guest@example.test");
  assert.equal(ctx.basket.receiver_info.phone, "555-0100");
  ctx.submitServiceOrder();
  ctx.submitServiceOrder();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(submitted, [{ code: "guest-fixture", currency: "USD", selected_variant_id: null }]);
  assert.deepEqual(history, [["SERVICE", 7, "guest-fixture"]]);
  assert.deepEqual(receipts, [["global.commons.success", "order_page.hero.review.title"]]);
  assert.equal(routes[0].name, "MyServiceOrderInfoPage");
  assert.equal(routes[0].params.basket_id, 7);
});

test("service checkout requires sign-in outside guest mode and saves a changed email before submitting", () => {
  const requests = [];
  const ctx = {
    ...component.methods, NeedLogin: () => requests.push("login"), setBasketConfig: () => requests.push("save"),
    basket: { guest_email: "old@example.test" }, guest_email: "   ",
    get enter_guest_email_error() { return component.computed.enter_guest_email_error.call(this); },
  };
  ctx.submitServiceOrder();
  ctx.has_guest_payment = true;
  ctx.submitServiceOrder();
  ctx.guest_email = "new@example.test";
  ctx.submitServiceOrder();
  assert.deepEqual(requests, ["login", "save"]);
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

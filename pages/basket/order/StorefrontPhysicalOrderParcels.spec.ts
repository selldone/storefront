// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, type App } from "vue";
import { createI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import CoreMixin from "@selldone/components-vue/mixin/CoreMixin";
import CopyDirective from "@selldone/components-vue/directives/copy/CopyDirective";
import en from "@selldone/translate/shop/en";
import global from "@selldone/translate/global/en";
import fa from "@selldone/translate/shop/fa";
import globalFa from "@selldone/translate/global/fa";
import Delivery from "@selldone/components-vue/storefront/order/delivery/SShopCustomerDeliveryInfoWidget.vue";
import Dashboard from "./physical/dashbaord/StorefrontPageBasketOrderPhysicalDashboard.vue";

const blank = vi.hoisted(() => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/storefront/order/delivery-state/SOrderDeliveryState.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/return/SOrderReturnRequests.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/chat/widget/SOrderChatWidget.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/basket/SShopBasketItemsList.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/payment/SShopCustomerOrderPaymentWidget.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/share-order/SShopShareOrderButton.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/billing/card/SOrderBillCard.vue", () => blank);
vi.mock("@selldone/components-vue/storefront/order/shipping/stepper/SOrderDeliveryStatusStepper.vue", () => blank);
vi.mock("@selldone/components-vue/ui/map/view/UMapView.vue", () => blank);
vi.mock("@selldone/components-vue/ui/map/image/UMapImage.vue", () => ({
  default: { props: ["location"], template: '<span v-if="location" :data-map-lat="location.lat" :data-map-lng="location.lng" />' },
}));
vi.mock("@selldone/components-vue/ui/map/geo-button/UMapGeoButton.vue", () => blank);

const counter = "14 Sample Lane";
const destination = "28 Example Road";
const pickupLocation = { lat: 1, lng: 2 };
const destinationLocation = { lat: 3, lng: 4 };
const pickup = { type: "Pickup", custom: true, days: ["Monday"], time_spans: ["Morning"], cost: 0 };
const post = { type: "Post", custom: true, days: ["Friday"], time_spans: ["Evening"], cost: 9.25 };

function item(id: number, title: string, count: number, vendor_id: number | null) {
  return { id, product_id: id + 100, vendor_id, count, product: { id: id + 100, title } };
}
function vendor(id: number, address: string, delivery: typeof post) {
  return {
    id: id + 30, vendor_id: id, vendor: { id, name: "Merchant " + id }, type: "PHYSICAL",
    delivery_state: "OrderConfirm", currency: "USD",
    receiver_info: { address, location: delivery.type === "Pickup" ? pickupLocation : destinationLocation },
    delivery_info: delivery, delivery_price: delivery.cost,
  };
}

describe("shipping packages on a customer's physical order", () => {
  let app: App;
  let host: HTMLElement;
  afterEach(() => {
    app?.unmount();
    host?.remove();
    vi.unstubAllGlobals();
  });

  function vendorBasket(twoVendors: boolean, historical = false) {
    const pickupVendor = twoVendors ? 31 : null;
    const deliveryVendor = 42;
    const parcels = [
      { source: "vendor", vendor_id: deliveryVendor, item_ids: [7], cost: 9.25, eta: "weekday-timeframe" },
      twoVendors ? { source: "vendor", vendor_id: pickupVendor, item_ids: [3], cost: 0, eta: "weekday-timeframe" } : {
        source: "store", item_ids: [3], cost: 0, eta: "weekday-timeframe",
        pickup: { title: "Sample desk", address: counter, location: pickupLocation },
      },
    ];
    const vendorOrders = [vendor(deliveryVendor, destination, post)];
    if (pickupVendor) vendorOrders.push(vendor(pickupVendor, counter, pickup));
    return {
      id: 21, type: "PHYSICAL", status: "Payed", delivery_state: "OrderConfirm", currency: "USD",
      delivery_price: 9.25, receiver_info: { address: destination, location: destinationLocation },
      delivery_info: {
        inbound_delivery: twoVendors ? 0 : 1, vendor_delivery: vendorOrders.length,
        outbound_delivery: 0, connect_delivery: 0,
        // A prior shop choice can remain after the last shop-fulfilled line is removed.
        type: pickup.type, custom: true, days: pickup.days, time_spans: pickup.time_spans,
        pickup_address: counter,
        vendor_shippings: vendorOrders.map(order => ({ vendor_id: order.vendor_id, ...order.delivery_info })),
        ...(!historical && { parcels }),
      },
      vendor_orders: vendorOrders,
      items: [
        { ...item(7, "Linen towel", 3, deliveryVendor), check: true },
        { ...item(3, "Tea cup", 2, pickupVendor), check: false },
      ],
    };
  }

  async function render(basket: Record<string, unknown>, billingSlot?: string, locale = "en") {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("$storefront", { routes: { HISTORY_ORDERS_PHYSICAL: "orders" } });
    vi.stubGlobal("CUSTOME_TEMPLATE", { color_dark: "#20242b" });
    vi.stubGlobal("CDN", {
      GET_PRODUCT_IMAGE: (id: number) => "/fixture/" + id,
      GET_SHOP_IMAGE_PATH: () => "/fixture/shop",
    });
    host = document.createElement("div");
    const root = host.appendChild(document.createElement("div"));
    // The order page keeps a place for the billing card in its side column.
    if (billingSlot) host.appendChild(document.createElement("aside")).id = billingSlot;
    document.body.append(host);
    app = createApp({ render: () => h(basket.type === "SERVICE" ? Delivery : Dashboard, { basket }) });
    const shop = { name: "sample", options: [], theme: {}, gateways: [] };
    app.provide("$shop", shop);
    if (billingSlot) app.provide("orderBillingSlot", "#" + billingSlot);
    app.config.globalProperties.getShop = () => shop;
    app.use(createVuetify({ components }));
    app.use(createI18n({ legacy: false, locale, fallbackLocale: "en", missingWarn: false, fallbackWarn: false,
      messages: { en: { ...en, global }, fa: { ...fa, global: globalFa } } }));
    app.mixin({ methods: CoreMixin.methods });
    app.config.globalProperties.window = window;
    app.config.globalProperties.$localstorage_base_path = () => "shop/@sample/";
    app.directive("copy", CopyDirective);
    app.component("RouterLink", (_, { slots }) => h("span", slots.default?.()));
    app.component("Flag", { template: "<span />" });
    app.mount(root);
    await nextTick();
  }

  it.each(["en", "fa", "de"])("shows a service contact, address and note without shipping labels in %s", async locale => {
    await render({
      id: 21, type: "SERVICE", status: "Payed", delivery_state: "ToCustomer", items: [],
      receiver_info: { full_name: "Sample Buyer", address: destination, message: "<em>Suite 2</em>" },
    }, undefined, locale);
    const text = host.querySelector(".s--shop-customer-delivery-info-widget")!.textContent;
    const labels = (locale === "fa" ? globalFa : global).commons;
    for (const value of [labels.completed, labels.address, labels.note, "Sample Buyer", destination, "<em>Suite 2</em>"])
      expect(text).toContain(value);
    expect(text).not.toContain(labels.shipping_address);
    expect(host.querySelector("em, .s-order-delivery__done")).toBeNull();
  });

  it("shows billing details as their own card in the place the order page provides", async () => {
    await render({
      id: 21, type: "PHYSICAL", status: "Payed", delivery_state: "OrderConfirm", currency: "USD",
      delivery_price: 4, receiver_info: { address: destination, location: destinationLocation },
      delivery_info: { ...post, inbound_delivery: 1 },
      billing: { custom: true, name: "Sample Buyer", address: "5 Billing Row" },
      items: [item(7, "Linen towel", 3, null)],
    }, "billing-slot");
    const card = host.querySelector("#billing-slot details.s-order-card");
    expect(card?.textContent).toMatch(/billing details/i);
    expect(card?.textContent).toContain("Sample Buyer");
    expect(card?.textContent).toContain("5 Billing Row");
    const delivery = host.querySelector(".s--shop-customer-delivery-info-widget")!;
    expect(delivery.textContent).toContain(destination);
    expect(delivery.textContent).not.toContain("5 Billing Row");
    // A single package does not repeat the item list of the order.
    expect(delivery.querySelector("details li")).toBeNull();
    expect(delivery.textContent).toContain("Friday");
  });

  it.each([
    { title: "shop pickup and vendor delivery", twoVendors: false, historical: false },
    { title: "separately fulfilled vendor pickup and delivery", twoVendors: true, historical: false },
    { title: "an earlier mixed order with no parcel list", twoVendors: false, historical: true },
  ])("keeps the address, items, fee and chosen time scoped to each parcel for $title", async ({ twoVendors, historical }) => {
    await render(vendorBasket(twoVendors, historical));
    const vendors = [...host.querySelectorAll(".s--basket-vendor-order-item")];
    expect(vendors).toHaveLength(twoVendors ? 2 : 1);
    const pickupWidget = twoVendors ? vendors[1] : host.querySelector(".s--shop-customer-delivery-info-widget");
    const pickupText = pickupWidget?.textContent ?? "";
    const deliveryText = vendors[0].textContent ?? "";
    expect(pickupText).toMatch(/pickup/i);
    expect(deliveryText).toMatch(/shipping address/i);
    expect(pickupText).toContain(counter);
    expect(pickupText).toContain("Tea cup");
    expect(pickupText).not.toContain("Linen towel");
    expect(pickupText).toContain("Monday");
    expect(pickupText).toContain("8am - 12pm");
    expect(pickupText).not.toContain("9.25");
    if (!historical) expect(pickupText).toMatch(/free shipping/i);
    expect(deliveryText).toContain(destination);
    expect(deliveryText).not.toContain(counter);
    expect(deliveryText).toContain("Linen towel");
    expect(deliveryText).not.toContain("Tea cup");
    expect(deliveryText).toContain("Friday");
    expect(deliveryText).toContain("12 noon to 6 pm");
    expect(deliveryText).toContain("9.25");
    expect(pickupWidget?.querySelector("details[open] li")?.textContent).toMatch(/Tea cup\s*2\s+x/i);
    const deliveryItem = vendors[0].querySelector("details[open] li")?.textContent;
    expect(deliveryItem).toMatch(/Linen towel\s*3\s+x/i);
    expect(deliveryItem).toContain("Approved");
    const pickupItem = pickupWidget?.querySelector("details[open] li")?.textContent;
    if (twoVendors) expect(pickupItem).toContain("Pending");
    else expect(pickupItem).not.toContain("Pending");
    if (!historical) {
      expect(pickupWidget?.querySelector('[data-map-lat="1"][data-map-lng="2"]')).toBeTruthy();
    }
    expect(pickupWidget?.querySelector('[data-map-lat="3"][data-map-lng="4"]')).toBeFalsy();
    expect(vendors[0].querySelector('[data-map-lat="3"][data-map-lng="4"]')).toBeTruthy();
    if (twoVendors) {
      const merchant = host.querySelector(".s--shop-customer-delivery-info-widget")!;
      expect(merchant.textContent).not.toContain(destination);
      expect(merchant.textContent).not.toContain(counter);
      expect(merchant.querySelector("[data-map-lat]")).toBeNull();
    }
  });

  it("shows each provider and wholesale package with its own quote and the delivery destination", async () => {
    const basket = {
      id: 21, type: "PHYSICAL", status: "Payed", delivery_state: "OrderConfirm", currency: "USD",
      receiver_info: { address: destination, location: destinationLocation }, delivery_price: 16.75,
      delivery_info: {
        inbound_delivery: 0, vendor_delivery: 0, connect_delivery: 1, outbound_delivery: 1,
        parcels: [
          { source: "connect", item_ids: [4], method: "Tracked parcel", cost: 5.25, currency: "USD" },
          { source: "wholesale", item_ids: [9], cost: 11.50 },
        ],
      },
      items: [item(9, "Pencil set", 4, null), { ...item(4, "Art print", 1, null), connect_id: 56 }],
    };
    await render(basket);
    const parcels = [...host.querySelectorAll("section")].filter(section => section.querySelector(".order-parcel-summary"));
    expect(parcels).toHaveLength(2);
    const [provider, wholesaler] = parcels;
    expect(provider.textContent).toContain("Tracked parcel");
    expect(provider.querySelector("li")?.textContent).toMatch(/Art print\s*1\s+x/i);
    expect(provider.textContent).toContain("5.25");
    expect(provider.textContent).not.toContain("Pencil set");
    expect(wholesaler.querySelector("li")?.textContent).toMatch(/Pencil set\s*4\s+x/i);
    expect(wholesaler.textContent).toMatch(/11\.5/);
    expect(wholesaler.textContent).not.toContain("Art print");
    expect(wholesaler.textContent).not.toContain("5.25");
    for (const parcel of parcels) {
      expect(parcel.textContent).toContain(destination);
      expect(parcel.textContent).not.toContain("16.75");
    }
    const merchant = host.querySelector(".s--shop-customer-delivery-info-widget")!;
    expect(merchant.textContent).not.toContain(destination);
    expect(merchant.querySelector("[data-map-lat]")).toBeNull();
  });

  it("uses the saved pickup parcel when its vendor order is absent from the response", async () => {
    const paid = vendorBasket(true);
    await render({
      ...paid,
      vendor_orders: paid.vendor_orders.filter(order => order.vendor_id !== 31),
      delivery_info: {
        ...paid.delivery_info,
        parcels: paid.delivery_info.parcels!.map(parcel =>
          parcel.vendor_id === 31 ? { ...parcel, pickup: { address: counter, location: pickupLocation } } : parcel,
        ),
      },
    });
    const dedicated = host.querySelectorAll(".s--basket-vendor-order-item");
    expect(dedicated).toHaveLength(1);
    expect(dedicated[0].textContent).toContain("Linen towel");
    const fallback = [...host.querySelectorAll("section")].filter(section => section.querySelector(".order-parcel-summary"));
    expect(fallback).toHaveLength(1);
    const text = fallback[0].textContent!;
    expect(text).toContain("Tea cup");
    expect(fallback[0].querySelector("li")?.textContent).toContain("Pending");
    expect(text).not.toContain("Linen towel");
    expect(text).toMatch(/pickup/i);
    expect(text).toContain(counter);
    expect(text).not.toContain(destination);
    expect(text).toMatch(/free shipping/i);
    expect(text).toContain("Monday");
    expect(text).toContain("8am - 12pm");
  });
});

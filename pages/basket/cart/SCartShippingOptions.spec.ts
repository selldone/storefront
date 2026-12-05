// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, reactive, type App } from "vue";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import { createI18n } from "vue-i18n";
import StorePackage from "@selldone/components-vue/storefront/order/shipping/store/SOrderShippingStoreOptions.vue";
import VendorPackage from "@selldone/components-vue/storefront/order/shipping/vendor/SOrderShippingVendorOptions.vue";
import ConnectPackages from "@selldone/components-vue/storefront/order/shipping/connect/SShopConnectShippingOptions.vue";
import CoreMixin from "@selldone/components-vue/mixin/CoreMixin";
import en from "@selldone/translate/shop/en";
import global from "@selldone/translate/global/en";

vi.mock("@selldone/components-vue/ui/date/input/UDateInput.vue", () => ({ default: {
  props: { dateOnly: Boolean, min: Date, modelValue: String, returnUtc: Boolean },
  emits: ["update:modelValue", "change"],
  template: `<input data-schedule-date :data-date-only="dateOnly" :data-utc="returnUtc" :data-min="min.getTime()"
    :value="modelValue" @change="$emit('update:modelValue', $event.target.value); $emit('change', $event.target.value)" />`,
} }));
vi.mock("@selldone/components-vue/storefront/product/variant/VariantItemViewMicro.vue", () => ({ default: { render: () => null } }));

const depot = { title: "North desk", address: "Sample Lane", phone: "5550100", location: { lat: 0, lng: 20 } };
const pickup = { type: "Pickup", pickups: [depot], days: [], time_spans: [] };
const delivery = { type: "Motorbike", title: "City courier", days: [], time_spans: [] };
const goods = (id: number, title: string) => ({ id, product_id: id + 10, count: 2, product: { title, lead: 0 } });

describe("checkout shipping packages", () => {
  let app: App;
  let host: HTMLElement;
  afterEach(() => { app?.unmount(); host?.remove(); vi.unstubAllGlobals(); });

  async function mount(view: () => ReturnType<typeof h>) {
    host = document.createElement("div");
    document.body.append(host);
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("CUSTOME_TEMPLATE", { color_dark: "#20242b" });
    vi.stubGlobal("CDN", {
      GET_PRODUCT_IMAGE: (id: number) => "/fixture/" + id,
      GET_SHOP_IMAGE_PATH: (path: string) => path,
    });
    app = createApp({ render: view });
    app.use(createVuetify({ components }));
    app.use(createI18n({ legacy: false, locale: "en", messages: { en: { ...en, global } } }));
    app.provide("$shop", { theme: { light_checkout: false }, gateways: [], options: [] });
    app.mixin({ methods: CoreMixin.methods });
    app.component("UPrice", { props: ["amount"], template: "<span>{{ amount }}</span>" });
    app.component("Flag", { template: "<span />" });
    app.mount(host);
    await nextTick();
  }
  function button(label: string, scope: ParentNode = host) {
    const b = [...scope.querySelectorAll("button")].find((item) => item.textContent?.trim().endsWith(label));
    expect(b, label).toBeTruthy();
    return b!;
  }

  it("changes just the selected vendor package and shows its actual items and pickup map", async () => {
    const basket = reactive({ type: "PHYSICAL", items: [goods(4, "Tea cup"), goods(7, "Linen")], receiver_info: {} });
    const draft = reactive({ type: "Post", vendor_shippings: [{ vendor_id: 1, type: "Motorbike" }] });
    const scheduledPickup = { ...pickup, eta: "weekday", days: ["Tuesday", "Friday"] };
    const save = vi.fn();
    await mount(() => h("div", [1, 2].map((id) => h("section", { key: id }, [
      h(VendorPackage, { basket, deliveryInfo: draft, vendorShippingOption: {
        vendor_id: id, item_ids: [id === 1 ? 4 : 7], transportations: id === 1 ? [delivery, pickup] : [scheduledPickup],
        warehouse: depot, cost: 0,
      }, onSetBasketConfig: save }),
    ]))));
    const [first, second] = host.querySelectorAll("section");
    expect(first.querySelector("details li")?.textContent).toContain("Tea cup");
    expect(second.querySelector("details li")?.textContent).toContain("Linen");
    expect(second.textContent).not.toContain("Tea cup");
    button("Pickup", second).click();
    await nextTick();
    second.querySelector<HTMLButtonElement>("button.pickup-point")!.click();
    await nextTick();
    expect(save).toHaveBeenCalledOnce();
    expect(draft.vendor_shippings).toEqual([{ vendor_id: 1, type: "Motorbike" }, { vendor_id: 2, type: "Pickup" }]);
    expect(draft.type).toBe("Post");
    expect(basket.receiver_info).toEqual({});
    expect(second.querySelector(".pickup-map img")).toBeTruthy();
    expect(first.querySelector(".pickup-map")).toBeNull();
    expect(first.querySelector(".parcel-schedule")).toBeNull();
    const pickupHeading = second.querySelector(".parcel-schedule .spacer-line[role='heading']");
    expect(pickupHeading?.getAttribute("caption")).toBe("Pickup time");
    expect(pickupHeading?.getAttribute("aria-label")).toBe("Pickup time");
    button("Preferred time", second).click(); await nextTick();
    button("Friday", second).click(); await nextTick();
    expect(draft.vendor_shippings).toEqual([
      { vendor_id: 1, type: "Motorbike" },
      { vendor_id: 2, type: "Pickup", custom: true, days: ["Tuesday"], time_spans: [] },
    ]);
    expect(basket.receiver_info).toEqual({});
    expect(save).toHaveBeenCalledTimes(3);
  });

  it("keeps the delivery receiver for another shipment and allows switching back to a real carrier", async () => {
    const receiver = { address: "Home", phone: "5550200", location: { lat: 12, lng: 24 } };
    const basket = reactive({ type: "PHYSICAL", items: [goods(4, "Tea cup")], receiver_info: receiver, bill: { extra_shipping_counts: 1 } });
    const draft = reactive({ type: "Motorbike", pickup_address: undefined });
    const save = vi.fn();
    await mount(() => h(StorePackage, { basket, deliveryInfo: draft, storeShippingOption: {
      item_ids: [4], transportations: [delivery, pickup], cost: 3, warehouse: depot,
    }, onSetBasketConfig: save }));
    button("Change").click(); await nextTick();
    button("Pickup").click(); await nextTick();
    host.querySelector<HTMLButtonElement>("button.pickup-point")!.click(); await nextTick();
    expect(basket.receiver_info).toEqual(receiver);
    expect(draft).toMatchObject({ type: "Pickup", pickup_address: depot.address });
    button("Change").click(); await nextTick();
    button("Delivery").click(); await nextTick();
    host.querySelector<HTMLElement>('[role="radio"]')!.click(); await nextTick(); await nextTick();
    expect(draft.type).toBe("Motorbike");
    expect(draft.pickup_address).toBeUndefined();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("shows a pickup-only location with its map, and keeps saved pickup until a new delivery address is confirmed", async () => {
    const basket = reactive({ type: "PHYSICAL", items: [goods(4, "Tea cup")], receiver_info: { ...depot }, bill: {} });
    const draft = reactive({ type: "Pickup" }); // An older cart stores the chosen point in receiver_info.
    const option = reactive({ item_ids: [4], transportations: [pickup], cost: 0 });
    const requestAddress = vi.fn(), save = vi.fn();
    await mount(() => h(StorePackage, { basket, deliveryInfo: draft, storeShippingOption: option,
      onSelectAddress: requestAddress, onSetBasketConfig: save }));
    expect(host.querySelector(".pickup-map img")).toBeTruthy();
    button("Change").click(); await nextTick();
    expect(host.querySelector(".package-modes")).toBeNull();
    expect(host.querySelector("button.pickup-point")).toBeTruthy();
    option.transportations = [pickup, delivery]; await nextTick();
    button("Delivery").click(); await nextTick();
    button("Select address").click();
    expect(requestAddress).toHaveBeenCalledWith(true);
    expect(save).not.toHaveBeenCalled();
    expect(draft.type).toBe("Pickup");
    expect(basket.receiver_info.address).toBe(depot.address);
  });

  it("edits only the chosen package's offered weekdays and time windows", async () => {
    const basket = reactive({ type: "PHYSICAL", items: [goods(4, "Tea cup"), goods(7, "Linen")], receiver_info: {
      address: "Home", location: { lat: 12, lng: 24 },
    } });
    basket.items[0].product.lead = 24;
    const draft = reactive({ vendor_shippings: [1, 2].map(vendor_id => ({
      vendor_id, type: "Motorbike", custom: false, days: ["Monday"], time_spans: ["Evening"],
    })) });
    const method = { ...delivery, eta: "weekday-timeframe", days: ["Monday", "Friday"], time_spans: ["Morning", "Evening"] };
    const save = vi.fn();
    await mount(() => h("div", [1, 2].map(id => h("article", { key: id }, [
      h(VendorPackage, { basket, deliveryInfo: draft, vendorShippingOption: {
        vendor_id: id, item_ids: [id === 1 ? 4 : 7], transportations: [method], warehouse: depot, cost: 0,
      }, onSetBasketConfig: save }),
    ]))));
    const [first, second] = host.querySelectorAll("article");
    const secondSelection = { ...draft.vendor_shippings[1] };
    expect(first.querySelector(".parcel-schedule__estimate")?.textContent).toContain("24");
    button("Select Delivery Time", first).click(); await nextTick();
    expect(first.querySelector(".parcel-schedule__estimate")).toBeNull();
    expect(first.querySelector(".parcel-schedule__lead")?.textContent).toContain("24");
    expect(draft.vendor_shippings[0]).toMatchObject({ custom: true, days: method.days, time_spans: method.time_spans });
    expect(first.querySelectorAll("fieldset button")).toHaveLength(4);
    expect(second.querySelector("fieldset")).toBeNull();
    button("Friday", first).click(); await nextTick();
    button("8am - 12pm", first).click(); await nextTick();
    expect(button("Friday", first).getAttribute("aria-pressed")).toBe("false");
    expect(draft.vendor_shippings[0]).toMatchObject({ days: ["Monday"], time_spans: ["Evening"] });
    expect(draft.vendor_shippings[1]).toEqual(secondSelection);
    button("As soon as possible", first).click(); await nextTick();
    expect(draft.vendor_shippings[0].custom).toBe(false);
    expect(first.querySelector(".parcel-schedule__estimate")?.textContent).toContain("24");
    expect(first.querySelector("fieldset")).toBeNull();
    expect(save).toHaveBeenCalledTimes(4);
  });

  it.each(["date", "date-time"])("keeps the required %s picker bound to the parcel and its preparation time", async (eta) => {
    const item = goods(7, "Linen");
    item.product.lead = 6;
    const basket = { type: "PHYSICAL", items: [item], receiver_info: { address: "Home", location: { lat: 0, lng: 24 } } };
    const draft = reactive({ type: "Motorbike", date: null });
    const save = vi.fn();
    const earliest = Date.now() + 8 * 3600000;
    await mount(() => h(StorePackage, { basket, deliveryInfo: draft, storeShippingOption: {
      item_ids: [7], transportations: [{ ...delivery, eta, etd: 2 }], warehouse: depot, cost: 0,
    }, onSetBasketConfig: save }));
    const picker = host.querySelector<HTMLInputElement>("[data-schedule-date]")!;
    expect(host.querySelector(".parcel-schedule__estimate")).toBeNull();
    expect(host.querySelector(".parcel-schedule__modes")).toBeNull();
    expect(picker.dataset.dateOnly).toBe(String(eta === "date"));
    expect(picker.dataset.utc).toBe("true");
    expect(Number(picker.dataset.min)).toBeGreaterThanOrEqual(earliest);
    expect(Number(picker.dataset.min)).toBeLessThanOrEqual(Date.now() + 8 * 3600000);
    picker.value = "2027-01-08T12:00:00Z";
    picker.dispatchEvent(new Event("change")); await nextTick();
    expect(draft.date).toBe(picker.value);
    expect(save).toHaveBeenCalledOnce();
  });

  it("uses the quoted Connect item IDs and preserves choices on a second provider", async () => {
    const rates = [
      { id: "s", name: "Standard", rate: 3, currency: "USD" },
      { id: "e", name: "Express <em>Plus</em>", message: "Next working day", rate: 8, currency: "USD" },
    ];
    const options = [1, 2].map(id => ({ connect_id: id, connect_name: "Origin " + id, item_ids: [id], options: rates }));
    const basket = { items: [goods(1, "Book"), goods(2, "Bag")], bill: { connect_shipping_options: options } };
    const draft = reactive({ connect_shippings: [{ connect_id: 2, shipping_id: "e" }] });
    await mount(() => h(ConnectPackages, { basket, deliveryInfo: draft, onChange: value => { draft.connect_shippings = value; } }));
    expect([...host.querySelectorAll("details")].map(el => el.querySelector("li")?.textContent)).toEqual([
      expect.stringContaining("Book"), expect.stringContaining("Bag"),
    ]);
    button("Change").click(); await nextTick();
    const [standard, express] = host.querySelectorAll<HTMLElement>('[role="radio"]');
    expect(express.textContent).toContain(rates[1].name);
    expect(express.textContent).toContain(rates[1].message);
    expect(express.querySelector("em")).toBeNull();
    expect(standard.getAttribute("aria-checked")).toBe("true");
    standard.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await nextTick();
    expect(draft.connect_shippings).toEqual([{ connect_id: 2, shipping_id: "e" }, { connect_id: 1, shipping_id: "e" }]);
  });
});

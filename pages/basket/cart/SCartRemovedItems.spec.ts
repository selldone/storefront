// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { createApp, h, type App } from "vue";
import { createI18n } from "vue-i18n";
import SCartRemovedItems from "./SCartRemovedItems.vue";
import cartPage from "./StorefrontPageBasketCart.vue?raw";
import en from "@selldone/translate/shop/en";
import fa from "@selldone/translate/shop/fa";

const item = (over = {}) => ({
  product_id: 4, variant_id: null, count: 1, title: "Course", returns: true,
  reason: "Not sold in Washington.", message: "", ...over,
});

describe("cart items set aside by sales locations", () => {
  let app: App;
  afterEach(() => app?.unmount());

  function text(items: object[], locale = "en") {
    const host = document.createElement("div");
    app = createApp({ render: () => h(SCartRemovedItems, { items }) });
    app.use(createI18n({ legacy: false, locale, fallbackLocale: "en", messages: { en, fa } }));
    app.mount(host);
    return host;
  }

  it("names each item with the seller's reason and says how it comes back", () => {
    const host = text([item(), item({ title: "<i>Pack</i>", reason: "فروخته نمی‌شود." })]);
    expect(host.querySelectorAll("li")).toHaveLength(2);
    expect(host.textContent).toContain("Not sold in Washington.");
    expect(host.querySelector("li i")).toBeNull();
    expect(host.textContent).toContain(en.basket_page.removed_items.hint);
  });

  it("does not promise a return for an item that can no longer be bought", () => {
    expect(text([item({ returns: false })]).textContent).not.toContain(en.basket_page.removed_items.hint);
  });

  it("uses the Persian copy and falls back to English elsewhere", () => {
    expect(text([item()], "fa").textContent).toContain(fa.basket_page.removed_items.title);
    app.unmount();
    expect(text([item()], "de").textContent).toContain(en.basket_page.removed_items.title);
  });

  it("refreshes the item list from both the bill and the saved address", () => {
    expect(cartPage.match(/if \(data\.items\) this\.basket\.items = data\.items;/g)).toHaveLength(2);
  });
});

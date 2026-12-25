// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, reactive } from "vue";
import { createI18n } from "vue-i18n";

const { empty, alert } = vi.hoisted(() => ({ empty: { default: { render: () => null } }, alert: vi.fn() }));
vi.mock("@selldone/components-vue/plugins/notification/NotificationService.ts", () => ({
  default: { showErrorAlert: alert, showLaravelError: alert },
}));
vi.mock("@selldone/core-js", () => ({ Basket: { PhysicalOrderStates: { CheckQueue: {} } }, BasketItemReturn: { States: {} } }));
vi.mock("@selldone/core-js/utils", () => ({ FileHelper: { GetFileExtensionImage: () => "" } }));
vi.mock("@selldone/core-js/helper/shop/ShopOptionsHelper", () => ({ ShopOptionsHelper: { HasGuestCheckout: () => true } }));
vi.mock("@selldone/components-vue/mixin/auth/AuthMixin.ts", () => ({ default: {} }));
vi.mock("@selldone/components-vue/mixin/date/DateMixin.ts", () => ({ default: {} }));
vi.mock("@selldone/components-vue/ui/text/decimal/UTextDecimal.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/order/return/SOrderReturnRequests.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/order/return/SShopBasketItemReturnForm.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/order/product-input/BasketItemUserMessageForm.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/order/basket/SShopBasketItemTaxInfo.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/product/variant/VariantItemViewMicro.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/product/section/valuation/SProductSectionValuation.vue", () => empty);
vi.mock("@selldone/components-vue/storefront/order/chat/box/SOrderChatBox.vue", () => ({
  default: { props: ["modelValue"], render(this: any) { return this.modelValue ? h("i", { class: "chat" }) : null; } },
}));

import Dashboard from "./StorefrontPageBasketOrderFileDashboard.vue";
import en from "@selldone/translate/shop/en";

const files = [
  { id: 1, product_id: 501, name: "brushes.zip", size: 1239 * 1024 ** 2 },
  { id: 2, product_id: 501, name: "guide.pdf", size: 18 * 1024 ** 2 },
];
const item = (id: number, list: object[]) => ({
  id, product_id: 500 + id, count: 1, price: 12, check: true, product: { id: 500 + id, type: "FILE", title: `Product ${id}`, files: list },
});

describe("Buyer page of a file order", () => {
  let app: ReturnType<typeof createApp> | null = null;
  const plain = (element: Element | null) => element!.textContent!.replace(/\s+/g, " ").trim();
  const text = () => plain(document.body);
  const all = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];
  const button = (label: string) => all("button").filter((element) => element.textContent!.trim() === label);

  beforeEach(() => {
    alert.mockClear();
    (window as any).$storefront = { routes: { PRODUCT_PAGE: "product" } };
    (window as any).XAPI = { GENERATE_DOWNLOAD_PRODUCT_FILE_TEMP_URL: () => "/file" };
    vi.stubGlobal("name", "");
  });
  afterEach(() => {
    app?.unmount();
    app = null;
    document.body.innerHTML = "";
    delete (window as any).XAPI;
    vi.unstubAllGlobals();
  });

  async function mount(downloads_paused: object | null, items = [item(1, files)]) {
    const basket = reactive<any>({ id: 405, type: "FILE", status: "Payed", currency: "USD", items, downloads_paused });
    app = createApp({ render: () => h(Dashboard, { basket }) });
    app.use(createI18n({ legacy: false, locale: "en", messages: { en: { ...en, global: { actions: { download: "Download" } } } as any }, missingWarn: false, fallbackWarn: false }));
    app.mixin({
      methods: {
        getCurrentLanguage: () => ({ full_locale: "en-US" }),
        numeralFormat: (size: number) => `${size / 1024 ** 2} MiB`,
        getShopImagePath: () => "", getProductImage: () => "", getShop: () => ({}), USER: () => null,
      },
      computed: { window: () => window },
    });
    app.config.globalProperties.$route = { query: {} } as any;
    app.config.warnHandler = () => {};
    const slot = (tag: string) => ({ inheritAttrs: true, render(this: any) { return h(tag, this.$slots.default?.()); } });
    app.component("v-btn", slot("button"));
    app.component("v-dialog", { props: ["modelValue"], render(this: any) { return this.modelValue ? h("section", { class: "dialog" }, this.$slots.default()) : null; } });
    for (const name of ["v-icon", "v-img", "v-avatar", "v-chip", "v-tooltip", "v-progress-linear", "u-price", "router-link"]) app.component(name, { render: () => null });
    app.mount(document.body.appendChild(document.createElement("div")));
    await nextTick();
    return basket;
  }

  it("keeps the Download button while downloads are open", async () => {
    await mount(null);
    expect(button("Download")).toHaveLength(1);
    expect(all("[role=status]")).toHaveLength(0);
    button("Download")[0].click();
    await nextTick();
    expect(all(".dialog li")).toHaveLength(2);
    expect(text()).toContain("Scan downloaded files");
  });

  it("replaces it with the date while downloads are paused, and lists the files with disabled buttons", async () => {
    await mount({ resumes_at: "2027-01-26" });
    expect(button("Download")).toHaveLength(0);
    expect(text()).toContain("Downloads are paused until 26 January.");
    expect(text()).toContain("Contact the store if you need it sooner.");

    button("2 files")[0].click();
    await nextTick();
    expect(all(".dialog li").map((row) => row.textContent)).toEqual(["brushes.zip1239 MB", "guide.pdf18 MB"]);
    expect(all(".dialog li button").map((element) => element.disabled)).toEqual([true, true]);
    expect(document.querySelector(".dialog")!.textContent).toContain("Contact the store if you need a file sooner.");
    expect(text()).not.toContain("Scan downloaded files");
  });

  it("names no date when the store does not know one, and opens the conversation with the store", async () => {
    await mount({ resumes_at: null });
    expect(text()).toContain("Downloads are paused.Your file is safe and your order stays in your account. Contact the store.");
    expect(all(".chat")).toHaveLength(0);
    button("Contact the store")[0].click();
    await nextTick();
    expect(all(".chat")).toHaveLength(1);
  });

  it("tells about deleted files per item, and about the pause once", async () => {
    await mount({ resumes_at: "2027-01-26" }, [item(1, files), item(2, []), item(3, files)]);
    expect(all("[role=status] strong").map(plain)).toEqual([
      "This file is no longer available.",
      "Downloads are paused until 26 January.",
    ]);
    document.body.innerHTML = "";
    await mount({ resumes_at: "2027-01-26" }, [item(2, [])]);
    expect(text()).toContain("Your order and its receipt stay in your account.");
    expect(text()).not.toContain("Downloads are paused");
  });

  it("shows the pause that starts between opening the page and a download", async () => {
    const basket = await mount(null);
    vi.stubGlobal("axios", { get: vi.fn().mockResolvedValue({ data: { error: true, code: 21043, error_msg: "Paused", resumes_at: "2027-01-26" } }) });
    button("Download")[0].click();
    await nextTick();
    all(".dialog li button")[0].click();
    await vi.waitFor(() => expect(basket.downloads_paused).toEqual({ resumes_at: "2027-01-26" }));
    await nextTick();
    expect(alert).not.toHaveBeenCalled();
    expect(all(".dialog li button").every((element) => element.disabled)).toBe(true);
    expect(button("Download")).toHaveLength(0);
  });
});

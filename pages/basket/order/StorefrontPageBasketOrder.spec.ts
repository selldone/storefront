// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, reactive } from "vue";
import { createI18n } from "vue-i18n";

vi.mock("@selldone/components-vue/plugins/notification/NotificationService.ts", () => ({
  default: { showErrorAlert: vi.fn(), showLaravelError: vi.fn() },
}));
vi.mock("@selldone/components-vue/plugins/gtag/GtagEcommerce", () => ({
  GtagEcommerce: { MeasuringPurchasesBasket: vi.fn() },
}));
vi.mock("@selldone/core-js", () => ({
  Basket: {
    Status: { Open: { code: "Open" }, Reserved: { code: "Reserved" }, Payed: { code: "Payed" }, COD: { code: "COD" }, Canceled: { code: "Canceled" } },
    ServiceOrderStates: { CheckQueue: {}, OrderConfirm: {}, PreparingOrder: {}, ToCustomer: {} },
  },
  Order: { RejectReasons: {}, DeliveryStateCode: { SentOrder: "SentOrder" } },
}));
vi.mock("@selldone/core-js/enums/product/ProductType", () => ({
  ProductType: {
    FILE: { code: "FILE" }, PHYSICAL: { code: "PHYSICAL" }, VIRTUAL: { code: "VIRTUAL" },
    SUBSCRIPTION: { code: "SUBSCRIPTION" }, SERVICE: { code: "SERVICE" },
  },
}));
vi.mock("@selldone/core-js/utils", () => ({ FileHelper: {} }));
vi.mock("@selldone/core-js/helper/shop/ShopOptionsHelper", () => ({
  ShopOptionsHelper: { HasGuestCheckout: () => true },
}));
vi.mock("@selldone/components-vue/mixin/auth/AuthMixin.ts", () => ({ default: {} }));
vi.mock("@selldone/components-vue/mixin/route/RouteMixin.ts", () => ({ RouteMixin: { methods: { buildReturnRoute: () => ({}) } } }));
vi.mock("@selldone/components-vue/mixin/template/TemplateMixin.ts", () => ({ default: { data: () => ({ ThemeColorDeepDark: "surface" }) } }));
vi.mock("@selldone/components-vue/utils/events/EventBus.ts", () => ({ EventBus: { $on: vi.fn(), $off: vi.fn() } }));
vi.mock("@selldone/components-vue/ui/loading/ellipsis/ULoadingEllipsis.vue", () => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/ui/count-down/UCountDown.vue", () => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/storefront/order/payment/SShopCustomerOrderPaymentWidget.vue", () => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/storefront/order/payment/withdraw/SShopCustomerOrderWithdraw.vue", () => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/storefront/order/chat/widget/SOrderChatWidget.vue", () => ({ default: { render: () => null } }));
vi.mock("@selldone/components-vue/storefront/order/share-order/SShopShareOrderButton.vue", () => ({ default: { render: () => null } }));

import OrderPage from "./StorefrontPageBasketOrder.vue";
import FileList from "@selldone/components-vue/storefront/product/file/SShopProductFilesList.vue";
import { StorefrontLocalStorages } from "@selldone/core-js/helper/local-storage/StorefrontLocalStorages";

const orderId = 101;
const paidCode = "synthetic-paid-order-code";
const openCode = "synthetic-new-open-basket-code";

describe("SERVICE order progress", () => {
  function summary(items: { vendor_service_state?: string }[]) {
    const page: any = {
      basket: { type: "SERVICE", status: "Reserved", delivery_state: "CheckQueue", items },
      $t: (key: string) => key,
      shortDate: (date: string) => date,
    };
    for (const [key, get] of Object.entries(OrderPage.computed!)) {
      Object.defineProperty(page, key, { get: get.bind(page) });
    }
    return page;
  }

  it("uses only a shared provider step and follows corrections without changing the order", () => {
    const item = { vendor_service_state: "ToCustomer" };
    const page = summary([item]);
    expect(page.titleKey).toBe("global.commons.completed");
    expect(page.steps.every((step: { done: boolean }) => step.done)).toBe(true);
    item.vendor_service_state = "OrderConfirm";
    expect(page.titleKey).toBe("order_page.hero.confirmed.title");
    expect(page.steps.find((step: { current: boolean }) => step.current).code).toBe("OrderConfirm");
    item.vendor_service_state = "CustomerNoShow";
    expect(page.titleKey).toBe("order_page.service.no_show");
    expect(page.lead).toBeNull();
    expect(page.steps).toBeNull();
    page.basket.items.push({ vendor_service_state: "PreparingOrder" });
    expect(page.titleKey).toBe("order_page.service.title");
    expect(page.steps).toBeNull();
    page.basket.items[1] = {};
    expect(page.titleKey).toBe("order_page.service.title");
    expect(page.basket.delivery_state).toBe("CheckQueue");
    page.basket.status = "Canceled";
    expect(page.titleKey).toBe("order_page.hero.cancelled.title");
  });

  it("keeps a marketplace-completed service out of the vendor review queue", () => {
    const page = summary([{ vendor_service_state: "CheckQueue" }]);
    page.basket.delivery_state = "ToCustomer";
    expect(page.titleKey).toBe("global.commons.completed");
    expect(page.steps.every((step: { done: boolean }) => step.done)).toBe(true);
  });

  it("shows a service completion date without parcel delivery wording", () => {
    const page = summary([{}]);
    Object.assign(page.basket, { delivery_state: "ToCustomer", delivery_at: "2027-01-02T10:00:00Z" });
    expect(page.titleKey).toBe("global.commons.completed");
    expect(page.lead).toBe("order_page.hero.delivered.lead");
    expect(page.steps.at(-1)).toMatchObject({ title: "global.commons.completed", date: page.basket.delivery_at });
  });

  it("waits for confirmation, then offers only the outstanding reservation balance", () => {
    const page = summary([{}]);
    const deposit = { paid: true, settled: false, amount: 20, remaining: 75, bill_id: null as number | null };
    Object.assign(page.basket, { status: "Payed", price: 95, service_deposit: deposit, bills: [] });
    expect(page.stage).toBe("review");
    expect(page.orderTotal).toBe(95);
    deposit.bill_id = 7;
    page.basket.delivery_state = "OrderConfirm";
    page.basket.bills = [{ id: 7, status: "PENDING" }];
    expect(page.stage).toBe("pay");
    page.basket.transactions_pending = [{ status: "RequireAction" }];
    expect(page.payTransaction).toBe(page.basket.transactions_pending[0]);
    page.basket.reject = "Declined";
    expect(page.stage).toBe("cancelled");
    expect(page.payTransaction).toBeNull();
    delete page.basket.reject;
    deposit.settled = true;
    page.basket.bills[0].status = "PAYED";
    expect(page.payTransaction).toBeNull();
    expect(page.stage).toBe("confirmed");
  });

  it("keeps other order types unchanged and suppresses payment retries during cash review", () => {
    const page = summary([{ vendor_service_state: "OrderConfirm" }]);
    page.basket.transactions_pending = [{ status: "RequireAction" }];
    page.basket.bills = [{ status: "PENDING", cash_receipt_status: "pending" }];
    expect(page.payTransaction).toBeNull();
    expect(page.stage).toBe("confirmed");
    page.basket.bills[0].cash_receipt_status = "declined";
    expect(page.stage).toBe("pay");
    page.basket.transactions_pending = [];
    page.basket.type = "PHYSICAL";
    expect(page.stage).toBe("review");
  });

  it("does not describe a confirmed unpriced booking as awaiting review", async () => {
    const basket = reactive({
      id: orderId, type: "SERVICE", status: "Reserved", delivery_state: "CheckQueue", price: 0,
      items: [{ vendor_service_state: "OrderConfirm" }],
    });
    const app = createApp({
      ...OrderPage,
      created() {},
      computed: { ...OrderPage.computed, history_list_page_name: () => "orders" },
      data: () => ({ ...OrderPage.data!(), basket }),
    });
    Object.assign(app.config.globalProperties, {
      $route: { params: { basket_id: orderId }, query: {} }, USER: () => null,
      getBasketOrderCode: () => "SS-101", $t: (key: string) => key,
    });
    app.provide("$shop", {});
    for (const component of ["VCard", "VIcon", "VBtn", "UPrice", "RouterLink", "RouterView"]) {
      app.component(component, (_, { slots }) => h("div", slots.default?.()));
    }
    const host = document.createElement("div");
    app.mount(host);
    try {
      expect(host.querySelector("h1")!.textContent).toBe("order_page.hero.confirmed.title");
      expect(host.textContent).not.toContain("global.commons.waiting_review");
      basket.items[0].vendor_service_state = "CustomerNoShow";
      await nextTick();
      expect(host.querySelector("h1")!.textContent).toBe("order_page.service.no_show");
      expect(host.querySelector("ol")).toBeNull();
    } finally {
      app.unmount();
    }
  });
});

describe("FILE order guest download access", () => {
  let get: ReturnType<typeof vi.fn>;
  let headers: Record<string, string>;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("guest-basket:" + orderId, paidCode);
    localStorage.setItem("guest-code", openCode);
    headers = { "S-Guest": openCode };
    get = vi.fn().mockResolvedValue({ data: { basket: { id: orderId, status: "Payed" } } });
    vi.stubGlobal("axios", { get, defaults: { headers: { common: headers } } });
    vi.stubGlobal("name", "");
    (window as any).XAPI = {
      GET_ORDER_BASKET_INFO: (_shop: string, id: number) => `/orders/${id}`,
      GET_PENDING_PAYMENT_INFO: (_shop: string, gateway: string, id: number) => `/gateways/${gateway}/${id}`,
      GENERATE_DOWNLOAD_PRODUCT_FILE_TEMP_URL: (_shop: string, product: number, file: number) => `/products/${product}/files/${file}`,
    };
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    localStorage.clear();
    delete (window as any).XAPI;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function context(user: object | null = null, query: Record<string, string> = {}) {
    return {
      USER: () => user,
      $shop: { name: "synthetic-shop" },
      $route: { params: { basket_id: orderId }, query },
      basket: null as any,
      busy: false,
      get orderAccessScope() {
        return OrderPage.computed!.orderAccessScope.call(this);
      },
    };
  }

  async function fetchOrder(ctx: ReturnType<typeof context>) {
    OrderPage.methods!.fetchOrderInfo.call(ctx);
    await vi.waitFor(() => expect(ctx.busy).toBe(false));
  }

  async function download(ctx: ReturnType<typeof context>) {
    get.mockResolvedValueOnce({ data: { url: "https://example.invalid/synthetic-download" } });
    const file = { id: 301, product_id: 201 };
    const fileContext = {
      USER: ctx.USER,
      getShop: () => ctx.$shop,
      shop_name: ctx.$shop.name,
      basket: ctx.basket,
      $route: ctx.$route,
      busy_get_file: null,
    };
    FileList.methods!.getBuyerFileUrl.call(fileContext, file);
    await vi.waitFor(() => expect(fileContext.busy_get_file).toBeNull());
    return get.mock.lastCall![1].params;
  }

  it("downloads with this paid order's code after the active guest code rotates", async () => {
    const ctx = context();
    await fetchOrder(ctx);
    expect(get.mock.calls[0][1].params.code).toBe(paidCode);
    expect(ctx.basket.code).toBe(paidCode);

    expect(await download(ctx)).toMatchObject({ code: paidCode, basket_id: orderId });
    expect(OrderPage.computed!.documentAccess.call(ctx)).toMatchObject({ code: paidCode });
    expect(headers["S-Guest"]).toBe(openCode);
    expect(localStorage.getItem("guest-code")).toBe(openCode);
  });

  it("retains the exact code sent even if stored history changes during the request", async () => {
    let resolve!: (value: object) => void;
    get.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    const ctx = context();
    OrderPage.methods!.fetchOrderInfo.call(ctx);
    localStorage.setItem("guest-basket:" + orderId, "synthetic-replacement");
    resolve({ data: { basket: { id: orderId, status: "Payed" } } });
    await vi.waitFor(() => expect(ctx.busy).toBe(false));
    expect(ctx.basket.code).toBe(paidCode);
  });

  it("keeps authenticated purchases independent of guest history", async () => {
    const history = vi.spyOn(StorefrontLocalStorages, "GetShopHistoryGuestCodeOfOrder");
    const ctx = context({ id: 501 });
    await fetchOrder(ctx);
    expect(history).not.toHaveBeenCalled();
    expect(ctx.basket.code).toBeUndefined();
    expect(await download(ctx)).toMatchObject({ code: undefined, basket_id: orderId });
    expect(OrderPage.computed!.documentAccess.call(ctx).code).toBeUndefined();
  });

  it("preserves signed-order proof without attaching an unrelated guest code", async () => {
    const query = { signature: "synthetic-signature", timestamp: "12345" };
    const ctx = context(null, query);
    await fetchOrder(ctx);
    expect(ctx.basket.code).toBeUndefined();
    expect(await download(ctx)).toMatchObject({
      code: undefined,
      basket_id: orderId,
      ...query,
    });
    expect(OrderPage.computed!.documentAccess.call(ctx)).toEqual({ code: undefined, ...query });
  });

  it("discards a basket response after signed order access changes", async () => {
    let resolve!: (value: object) => void;
    get.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    const ctx = context(null, { signature: "first-synthetic-proof", timestamp: "12345" });
    OrderPage.methods!.fetchOrderInfo.call(ctx);
    ctx.$route.query.signature = "second-synthetic-proof";
    await fetchOrder(ctx);

    resolve({ data: { basket: { id: orderId + 1, status: "Payed" } } });
    await Promise.resolve();
    expect(ctx.basket.id).toBe(orderId);
  });

  it("only lets the loaded order mount credit notes in the current route", async () => {
    const ctx = context();
    const visible = () => OrderPage.computed!.showCreditNotes.call(ctx);
    expect(visible()).toBe(false);
    await fetchOrder(ctx);
    expect(visible()).toBe(true);
    ctx.basket.status = "Open";
    expect(visible()).toBe(false);
    ctx.basket.status = "Canceled";
    expect(visible()).toBe(true);
    ctx.$route.params.basket_id++;
    expect(visible()).toBe(false);
  });

  it("loads credit notes through the rendered order only after its basket arrives", async () => {
    let resolveOrder!: (value: object) => void;
    get.mockReturnValueOnce(new Promise((resolve) => { resolveOrder = resolve; }));
    get.mockResolvedValueOnce({ data: { credit_notes: [] } });
    get.mockReturnValueOnce(new Promise(() => {}));
    window.XAPI.GET_ORDER_BASKET_CREDIT_NOTES = (_shop, id) => `/orders/${id}/credit-notes`;

    const route = reactive({ params: { basket_id: orderId }, query: {} });
    const host = document.createElement("div");
    const app = createApp(OrderPage);
    app.config.globalProperties.$route = route;
    app.config.globalProperties.USER = () => null;
    app.config.globalProperties.getBasketOrderCode = basket => String(basket.id);
    app.config.globalProperties.setPageTitle = vi.fn();
    app.provide("$shop", { name: "synthetic-shop" });
    app.use(createI18n({ legacy: false, locale: "en", missingWarn: false }));
    for (const component of ["VCard", "VIcon", "VBtn", "UPrice", "RouterLink", "RouterView"]) {
      app.component(component, (_, { slots }) => h("div", slots.default?.()));
    }
    app.mount(host);
    try {
      expect(get.mock.calls.map(([url]) => url)).toEqual([`/orders/${orderId}`]);
      resolveOrder({ data: { basket: { id: orderId, status: "Payed" } } });
      await vi.waitFor(() => expect(get).toHaveBeenNthCalledWith(
        2,
        `/orders/${orderId}/credit-notes`,
        expect.objectContaining({ params: expect.objectContaining({ code: paidCode }) }),
      ));

      route.params.basket_id++;
      await nextTick();
      expect(get.mock.calls.map(([url]) => url)).toEqual([
        `/orders/${orderId}`,
        `/orders/${orderId}/credit-notes`,
        `/orders/${orderId + 1}`,
      ]);
    } finally {
      app.unmount();
    }
  });

  it("does not substitute the new open basket code when order history is missing", async () => {
    localStorage.removeItem("guest-basket:" + orderId);
    const ctx = context();
    await fetchOrder(ctx);
    expect(get.mock.calls[0][1].params.code).toBeNull();
    expect(ctx.basket.code).toBeUndefined();
    expect(localStorage.getItem("guest-code")).toBe(openCode);
  });

  it("checks a returned Stripe payment once with the guest's order code, then shows the result", async () => {
    const pending = { id: 7, gateway_code: "stripe_usd", status: "RequireAction" };
    get.mockImplementation((url: string) => Promise.resolve({
      data: url.startsWith("/gateways") ? { success: true } : { basket: { id: orderId, status: "Reserved", transactions_pending: [pending] } },
    }));
    const ctx = Object.assign(context(null, { payment_intent: "pi_synthetic" }), {
      payment_checked: false,
      payTransaction: pending,
      ...OrderPage.methods,
    });
    await fetchOrder(ctx);
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(3));
    await new Promise((done) => setTimeout(done));
    expect(get.mock.calls.map(([url]) => url)).toEqual([`/orders/${orderId}`, "/gateways/stripe_usd/7", `/orders/${orderId}`]);
    expect(get.mock.calls[1][1].params).toEqual({ code: paidCode });
  });

  it("does not attach a code when order access is rejected", async () => {
    get.mockResolvedValueOnce({ data: { error: true, error_msg: "Synthetic access denied" } });
    const ctx = context();
    await fetchOrder(ctx);
    expect(ctx.basket).toBeNull();
  });

  it("preserves an order code already supplied by the response", async () => {
    get.mockResolvedValueOnce({ data: { basket: { id: orderId, status: "Payed", code: "synthetic-response-code" } } });
    const ctx = context();
    await fetchOrder(ctx);
    expect(ctx.basket.code).toBe("synthetic-response-code");
  });
});

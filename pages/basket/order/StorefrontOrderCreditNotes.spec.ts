// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, shallowRef, type App } from "vue";
import { createI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import { VBtn } from "vuetify/components/VBtn";
import {
  VCard,
  VCardActions,
  VCardText,
  VCardTitle,
} from "vuetify/components/VCard";
import { VDialog } from "vuetify/components/VDialog";
import { VIcon } from "vuetify/components/VIcon";
import { VProgressLinear } from "vuetify/components/VProgressLinear";
import { VSpacer } from "vuetify/components/VGrid";
import { XAPI } from "@selldone/sdk-storefront/apis/XAPI";
import en from "@selldone/translate/shop/en";
import fa from "@selldone/translate/shop/fa";
import "vuetify/styles";
import StorefrontOrderCreditNotes from "./StorefrontOrderCreditNotes.vue";

const firstNote = {
  id: 21,
  number: "CN-21",
  invoice_number: "PH-101",
  issued_at: "2026-11-25T10:00:00Z",
  currency: "EUR",
  minor_units: 2,
  total_minor: 1205,
  refund_type: "full",
};
const secondNote = {
  ...firstNote,
  id: 22,
  number: "CN-22",
  currency: "KWD",
  minor_units: 3,
  total_minor: 1205,
  refund_type: "partial",
};
const endpoint =
  "https://checkout.example.invalid/shops/@sample/baskets/101/credit-notes";

describe("credit notes on the buyer's order", () => {
  let app: App;
  let host: HTMLElement;
  let get: ReturnType<typeof vi.fn>;
  let revoke: ReturnType<typeof vi.fn>;
  let xapiMeta: HTMLMetaElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    xapiMeta = document.createElement("meta");
    xapiMeta.name = "selldone-xapi";
    xapiMeta.content = "https://checkout.example.invalid";
    document.head.append(xapiMeta);

    get = vi.fn();
    revoke = vi.fn();
    window.XAPI = new XAPI();
    vi.stubGlobal("axios", { get });
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = vi.fn(() => "blob:synthetic-pdf");
        static revokeObjectURL = revoke;
      },
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("visualViewport", null);
  });

  afterEach(() => {
    app?.unmount();
    host.remove();
    xapiMeta.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function mount(language: "en" | "fa" = "en") {
    const props = shallowRef({
      shopName: "sample",
      basketId: 101,
      access: { code: "sample-order-proof" },
    });
    host.dir = language === "fa" ? "rtl" : "ltr";
    vi.stubGlobal("$language", {
      full_locale: language,
      calendar: { calendar: language === "fa" ? "persian" : "gregory" },
    });
    const vuetify = createVuetify({
      components: {
        VBtn,
        VCard,
        VCardActions,
        VCardText,
        VCardTitle,
        VDialog,
        VIcon,
        VProgressLinear,
        VSpacer,
      },
      locale: { locale: language, rtl: { fa: true } },
      theme: { defaultTheme: language === "fa" ? "dark" : "light" },
    });
    app = createApp({
      render: () => h(StorefrontOrderCreditNotes, props.value),
    });
    app.use(vuetify);
    app.use(
      createI18n({
        legacy: false,
        locale: language,
        messages: {
          en: {
            order_page: en.order_page,
            global: { actions: { close: "Close" } },
          },
          fa: {
            order_page: fa.order_page,
            global: { actions: { close: "بستن" } },
          },
        },
      }),
    );
    app.mount(host);
    return props;
  }

  it("shows original invoice numbers and exact currency precision, then previews and downloads the selected document", async () => {
    const pdf = { data: new Blob(["%PDF-1.7"], { type: "application/pdf" }) };
    get.mockResolvedValueOnce({
      data: { credit_notes: [firstNote, secondNote] },
    });
    get.mockResolvedValueOnce(pdf).mockResolvedValueOnce(pdf);
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    mount();

    await vi.waitFor(() => expect(host.textContent).toContain("CN-22"));
    expect(host.textContent).toContain("Original invoice PH-101");
    expect(host.textContent).toContain("EUR 12.05");
    expect(host.textContent).toContain("KWD 1.205");
    expect(host.textContent).toContain("Full refund");
    expect(host.textContent).toContain("Partial refund");
    expect(get).toHaveBeenNthCalledWith(
      1,
      endpoint,
      expect.objectContaining({ params: { code: "sample-order-proof" } }),
    );

    const view = host.querySelector<HTMLButtonElement>(
      '[aria-label="View PDF for credit note CN-22"]',
    )!;
    view.focus();
    view.click();
    await vi.waitFor(() =>
      expect(document.querySelector("iframe")?.src).toBe("blob:synthetic-pdf"),
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      `${endpoint}/22/pdf`,
      expect.objectContaining({
        responseType: "blob",
        params: { code: "sample-order-proof" },
      }),
    );
    [...document.querySelectorAll<HTMLButtonElement>("[role=dialog] button")]
      .find((button) => button.textContent?.trim() === "Close")!
      .click();
    await vi.waitFor(() =>
      expect(revoke).toHaveBeenCalledWith("blob:synthetic-pdf"),
    );
    await vi.waitFor(() => expect(document.activeElement).toBe(view));

    host
      .querySelector<HTMLButtonElement>(
        '[aria-label="Download PDF for credit note CN-21"]',
      )!
      .click();
    await vi.waitFor(() => expect(downloads).toEqual(["CN-21.pdf"]));
    expect(get).toHaveBeenNthCalledWith(
      3,
      `${endpoint}/21/pdf?download=1`,
      expect.objectContaining({ responseType: "blob" }),
    );
  });

  it("renders issued credit notes in Persian and discards requests after an order change", async () => {
    get.mockResolvedValueOnce({ data: { credit_notes: [firstNote] } });
    const props = mount("fa");
    await vi.waitFor(() =>
      expect(host.textContent).toContain("برگه‌های بستانکاری"),
    );
    expect(host.textContent).toContain("بازپرداخت کامل");
    expect(host.textContent).toContain("۱۲٫۰۵");

    let completed!: (result: object) => void;
    get.mockReturnValueOnce(
      new Promise((resolve) => {
        completed = resolve;
      }),
    );
    host
      .querySelector<HTMLButtonElement>(
        '[aria-label="نمایش PDF برگهٔ بستانکاری CN-21"]',
      )!
      .click();
    const oldRequest = get.mock.calls[1][1];
    get.mockResolvedValueOnce({ data: { credit_notes: [] } });
    props.value = {
      ...props.value,
      basketId: 102,
      access: { code: "sample-second-order-proof" },
    };
    await nextTick();
    expect(oldRequest.signal.aborted).toBe(true);
    expect(host.textContent).not.toContain("CN-21");
    completed({ data: new Blob(["%PDF-1.7"], { type: "application/pdf" }) });
    await nextTick();
    expect(document.querySelector("iframe")).toBeNull();
    expect(host.querySelector("section")).toBeNull();
  });

  it("keeps an unavailable list retryable, and drops documents when current access is denied", async () => {
    get.mockRejectedValueOnce(new Error("synthetic network error"));
    get.mockResolvedValueOnce({ data: { credit_notes: [firstNote] } });
    get.mockRejectedValueOnce({ response: { status: 403 } });
    mount();
    await vi.waitFor(() =>
      expect(host.querySelector("[role=alert]")?.textContent).toContain(
        "could not be loaded",
      ),
    );
    host.querySelector<HTMLButtonElement>("button")!.click();
    await vi.waitFor(() => expect(host.textContent).toContain("CN-21"));
    host
      .querySelector<HTMLButtonElement>(
        '[aria-label="View PDF for credit note CN-21"]',
      )!
      .click();
    await vi.waitFor(() =>
      expect(host.querySelector("[role=alert]")?.textContent).toContain(
        "with this order access",
      ),
    );
    expect(host.textContent).not.toContain("CN-21");
    expect(host.querySelector("button")).toBeNull();
  });
});

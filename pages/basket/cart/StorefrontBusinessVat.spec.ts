// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, shallowRef, type App } from "vue";
import { createI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import SShopBillingAddressForm from "@selldone/components-vue/storefront/order/billing/SShopBillingAddressForm.vue";
import CoreMixin from "@selldone/components-vue/mixin/CoreMixin";
import GlobalRules from "@selldone/core-js/helper/rules/GlobalRules";
import en from "@selldone/translate/shop/en";
import fa from "@selldone/translate/shop/fa";
import globalEn from "@selldone/translate/global/en";
import globalFa from "@selldone/translate/global/fa";

vi.mock(
  "@selldone/components-vue/plugins/notification/NotificationService.ts",
  () => ({ default: { showLaravelError: vi.fn() } }),
);

const billing = {
  custom: true,
  business: true,
  country: "DE",
  name: "Fixture Trading",
  tax_id: "DE000000001",
  address: "Sample Street 1",
  city: "Berlin",
  postal: "12345",
  verify_eu_vat: false,
};
const receiver = {
  name: "Alex Lane",
  country: "US",
  state: "California",
  state_code: "CA",
  address: "Delivery Street 8",
};

describe("business billing in online checkout", () => {
  let app: App;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("visualViewport", null);
    vi.stubGlobal("axios", {
      get: vi.fn().mockResolvedValue({ data: { tax_regions: [] } }),
    });
    vi.stubGlobal("XAPI", {
      GET_TAX_REGIONS: (_shop: string, country: string) => "/fixture/tax-regions/" + country,
    });
  });

  afterEach(() => {
    app?.unmount();
    host.remove();
    vi.unstubAllGlobals();
  });

  function mount(lang: "en" | "fa" = "en", available = true, overrides: {
    modelValue?: (Partial<typeof billing> & { state?: string; state_code?: string }) | null;
    receiverInfo?: Partial<typeof receiver> | null;
    forceShowForm?: boolean;
    requireAddress?: boolean;
  } = {}) {
    const change = vi.fn();
    const props = shallowRef({
      businessVatAvailable: available,
      businessVatChecking: false,
      businessVatResult: { status: "not_eligible", reverse_charge: false },
      savedBilling: billing,
      modelValue: billing,
      receiverInfo: receiver,
      dark: lang === "fa",
      ...overrides,
      onChange: change,
    });
    host.dir = lang === "fa" ? "rtl" : "ltr";
    app = createApp({ render: () => h(SShopBillingAddressForm, {
      ...props.value,
      "onUpdate:modelValue": value => { props.value = { ...props.value, modelValue: value }; },
    }) });
    const i18n = createI18n({
      legacy: false,
      locale: lang,
      messages: {
        en: { ...en, global: globalEn, countries: { DE: "Germany", US: "United States" } },
        fa: { ...fa, global: globalFa, countries: { DE: "آلمان", US: "ایالات متحده" } },
      },
    });
    app.use(i18n);
    vi.stubGlobal("$i18n_global", i18n.global);
    app.use(
      createVuetify({
        components,
        theme: { defaultTheme: lang === "fa" ? "dark" : "light" },
        locale: { locale: lang, rtl: { fa: true } },
      }),
    );
    app.mixin({ methods: CoreMixin.methods });
    app.component("Flag", { render: () => null });
    app.config.globalProperties.GlobalRules = GlobalRules;
    app.config.globalProperties.$store = { getters: { getCountries: [
      { alpha2: "DE", name: "Germany" },
      { alpha2: "US", name: "United States", states: [{ code: "WA", name: "Washington" }, { code: "CA", name: "California" }] },
    ] } };
    app.mount(host);
    return { change, props };
  }

  function input(selector: string) {
    const element = host.querySelector<HTMLInputElement>(selector);
    expect(element, selector).toBeTruthy();
    return element!;
  }

  async function edit(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    await nextTick();
  }

  it("uses the current delivery address and restores the separate billing draft when switched back", async () => {
    const { change } = mount();
    const useDelivery = input('[role="switch"]');
    expect(useDelivery.checked).toBe(false);
    await edit(input('[autocomplete="street-address"]'), "Invoice Street 12");
    useDelivery.click();
    await nextTick();
    expect(host.textContent).toContain(receiver.address);
    expect(host.querySelector('input[type="radio"]')).toBeNull();
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({
      ...receiver, custom: false, business: false, tax_id: null, city: null, postal: null, verify_eu_vat: false,
    }));
    useDelivery.click();
    await nextTick();
    expect(input('input[value="business"]').checked).toBe(true);
    expect(input('[autocomplete="street-address"]').value).toBe("Invoice Street 12");
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({
      ...billing, address: "Invoice Street 12",
    }));
  });

  it("keeps personal and company names independent and sends tax details only for a company", async () => {
    const { change } = mount();
    input('input[value="personal"]').click();
    await nextTick();
    expect(host.textContent).not.toContain(en.basket_page.business_vat.verify);
    await edit(input('[autocomplete="name"]'), "Ana Example");
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({
      name: "Ana Example", business: false, tax_id: null, city: null, postal: null, verify_eu_vat: false,
    }));
    input('input[value="business"]').click();
    await nextTick();
    expect(input('[autocomplete="organization"]').value).toBe(billing.name);
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining(billing));
    input('input[value="personal"]').click();
    await nextTick();
    expect(input('[autocomplete="name"]').value).toBe("Ana Example");
  });

  it("offers custom billing for a basket with no delivery address", async () => {
    const { change } = mount("en", true, { modelValue: null, receiverInfo: null });
    const toggle = input('[role="switch"]');
    expect(toggle.checked).toBe(true);
    toggle.click(); await nextTick();
    expect(input('input[value="personal"]').checked).toBe(true);
    await edit(input('[autocomplete="name"]'), "Lena Sample");
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Lena Sample", custom: true }));
  });

  it("shows the required subscription billing form without a delivery address", async () => {
    const { change } = mount("en", false, { modelValue: null, receiverInfo: null, forceShowForm: true });
    await nextTick();
    expect(host.querySelector('[role="switch"]')).toBeNull();
    expect(input('input[value="personal"]').checked).toBe(true);
    await edit(input('[autocomplete="name"]'), "Lena Sample");
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Lena Sample", custom: true, business: false }));
  });

  it("collects the full address for products sold only in certain locations", async () => {
    const { change, props } = mount("en", false, { modelValue: null, receiverInfo: { country: "US", state: "California", state_code: "CA" } });
    expect(input('[role="switch"]').checked).toBe(true);
    props.value = { ...props.value, forceShowForm: true, requireAddress: true };
    await nextTick(); await nextTick();
    expect(host.querySelector('[role="switch"]')).toBeNull();
    expect(host.querySelector(".v-select")?.textContent).toContain("California");
    expect(host.textContent).not.toContain(en.basket_page.errors.select_billing_state);
    await edit(input('[autocomplete="street-address"]'), "1 Test Street");
    await edit(input('[autocomplete="address-level2"]'), "Sacramento");
    await edit(input('[autocomplete="postal-code"]'), " 95814 ");
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({
      custom: true, business: false, country: "US", state: "California",
      address: "1 Test Street", city: "Sacramento", postal: "95814",
    }));
  });

  it("clears the selected region and ignores late region results for the previous country", async () => {
    let finishGermanRegions!: (reply: { data: { tax_regions: string[] } }) => void;
    const pending = new Promise((resolve) => { finishGermanRegions = resolve; });
    const get = vi.fn((url: string) => url.endsWith("/DE") ? pending :
      Promise.resolve({ data: { tax_regions: ["California"] } }));
    vi.stubGlobal("axios", { get });
    const { change } = mount("en", true, { modelValue: { ...billing, state: "Berlin", state_code: "BE" } });
    await nextTick();
    const country = input(".v-autocomplete input");
    country.focus();
    country.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await nextTick();
    const us = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent?.includes("United States"));
    expect(us).toBeTruthy();
    us!.click(); await nextTick();
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ country: "US", state: null, state_code: null }));
    expect(get).toHaveBeenCalledWith("/fixture/tax-regions/US");
    await vi.waitFor(() => expect(host.querySelector('input[id$="-state"]')).toBeTruthy());
    finishGermanRegions({ data: { tax_regions: [] } });
    await pending; await nextTick();
    expect(host.querySelector('input[id$="-state"]')).toBeTruthy();
  });

  it("keeps VIES optional and clears a previous confirmation as soon as the number changes", async () => {
    const { change, props } = mount();
    const verify = [...host.querySelectorAll("button")].find(
      (button) =>
        button.textContent?.trim() === en.basket_page.business_vat.verify,
    );
    expect(verify).toBeTruthy();
    expect(host.textContent).not.toContain(
      en.basket_page.business_vat.not_eligible,
    );
    expect(change).not.toHaveBeenCalled();

    verify!.click();
    await nextTick();
    expect(change).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...billing, verify_eu_vat: true }),
    );
    expect(host.textContent).not.toContain(
      en.basket_page.business_vat.reverse_charge,
    );

    props.value = {
      ...props.value,
      savedBilling: { ...billing, verify_eu_vat: true },
      businessVatResult: { status: "verified", reverse_charge: true },
    };
    await nextTick();
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      en.basket_page.business_vat.reverse_charge,
    );

    const field = [...host.querySelectorAll("input")].find(
      (input) => input.value === billing.tax_id,
    )!;
    field.value = "DE000000002";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(host.textContent).not.toContain(
      en.basket_page.business_vat.reverse_charge,
    );

    field.dispatchEvent(new Event("change", { bubbles: true }));
    await nextTick();
    expect(change).toHaveBeenLastCalledWith(
      expect.objectContaining({ tax_id: "DE000000002", verify_eu_vat: false }),
    );
    await edit(input('[autocomplete="postal-code"]'), "");
    expect(verify!.disabled).toBe(true);
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      en.basket_page.business_vat.complete_details,
    );
  });

  it("keeps existing Tax ID collection when the server does not offer EU VAT verification", () => {
    mount("en", false);
    expect(host.textContent).toContain("Tax ID");
    expect(host.textContent).not.toContain(
      en.basket_page.business_vat.verification_details,
    );
    expect(host.textContent).not.toContain(en.basket_page.business_vat.verify);
  });

  it("presents localized taxable fallback when the opted-in check is unavailable", async () => {
    const { props } = mount("fa");
    const verify = [...host.querySelectorAll("button")].find(
      (button) =>
        button.textContent?.trim() === fa.basket_page.business_vat.verify,
    )!;
    verify.click();
    props.value = {
      ...props.value,
      savedBilling: { ...billing, verify_eu_vat: true },
      businessVatResult: { status: "unavailable", reverse_charge: false },
    };
    await nextTick();
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      fa.basket_page.business_vat.unavailable,
    );
  });
});

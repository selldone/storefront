// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick, shallowRef, type App } from "vue";
import { createI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import { VBtn } from "vuetify/components/VBtn";
import { VBtnToggle } from "vuetify/components/VBtnToggle";
import { VCol, VContainer, VRow } from "vuetify/components/VGrid";
import { VIcon } from "vuetify/components/VIcon";
import { VSelect } from "vuetify/components/VSelect";
import { VTextField } from "vuetify/components/VTextField";
import { VExpandTransition } from "vuetify/components/transitions";
import SShopBillingAddressForm from "@selldone/components-vue/storefront/order/billing/SShopBillingAddressForm.vue";
import en from "@selldone/translate/shop/en";
import fa from "@selldone/translate/shop/fa";
import globalEn from "@selldone/translate/global/en";
import globalFa from "@selldone/translate/global/fa";

vi.mock(
  "@selldone/components-vue/ui/country/select/SCountrySelect.vue",
  () => ({ default: { render: () => null } }),
);
vi.mock("@selldone/components-vue/ui/smart/switch/USmartSwitch.vue", () => ({
  default: { render: () => null },
}));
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
      GET_TAX_REGIONS: () => "https://checkout.example.invalid/tax-regions",
    });
  });

  afterEach(() => {
    app?.unmount();
    host.remove();
    vi.unstubAllGlobals();
  });

  function mount(lang: "en" | "fa" = "en", available = true) {
    const change = vi.fn();
    const props = shallowRef({
      businessVatAvailable: available,
      businessVatChecking: false,
      businessVatResult: { status: "not_eligible", reverse_charge: false },
      savedBilling: billing,
      modelValue: billing,
      onChange: change,
    });
    host.dir = lang === "fa" ? "rtl" : "ltr";
    app = createApp({ render: () => h(SShopBillingAddressForm, props.value) });
    app.use(
      createI18n({
        legacy: false,
        locale: lang,
        messages: {
          en: { ...en, global: globalEn },
          fa: { ...fa, global: globalFa },
        },
      }),
    );
    app.use(
      createVuetify({
        components: {
          VBtn,
          VBtnToggle,
          VCol,
          VContainer,
          VExpandTransition,
          VIcon,
          VRow,
          VSelect,
          VTextField,
        },
        theme: { defaultTheme: lang === "fa" ? "dark" : "light" },
        locale: { locale: lang, rtl: { fa: true } },
      }),
    );
    app.mount(host);
    return { change, props };
  }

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

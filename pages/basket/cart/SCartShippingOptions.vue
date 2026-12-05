<!--
  - Copyright (c) 2024. Selldone® Business OS™
  -
  - Author: M.Pajuhaan
  - Web: https://selldone.com
  - ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  -
  - All rights reserved. In the weave of time, where traditions and innovations intermingle, this content was crafted.
  - From the essence of thought, through the corridors of creativity, each word, and sentiment has been molded.
  - Not just to exist, but to inspire. Like an artist's stroke or a sculptor's chisel, every nuance is deliberate.
  - Our journey is not just about reaching a destination, but about creating a masterpiece.
  - Tread carefully, for you're treading on dreams.
  -->

<template>
  <!-- ════════════════════════ Shipping options ════════════════════════ -->
  <div v-if="warehouse" class="package-origin">
    <Warehouse :size="16" :stroke-width="1.75" aria-hidden="true" />
    <div>
      <div class="package-origin__heading">
        <span>{{ $t("global.commons.origin") }}</span>
        <strong v-if="warehouse.title">{{ warehouse.title }}</strong>
      </div>
      <span class="package-origin__address">
        <flag v-if="warehouse.country" :iso="warehouse.country" :squared="false" class="me-1" />
        {{ warehouse_address }}
      </span>
    </div>
  </div>
  <s-order-shipping-package-items :items="package_items">
    <span v-if="cost !== null && cost !== undefined">
      <u-price v-if="cost > 0" :amount="cost" :currency="basket.currency" />

      <span v-else-if="cost === 0">
        {{ $t("basket_page.free_shipping") }}
      </span>

      <span v-else>
        {{ $t("basket_page.shipping_not_pay") }}
      </span>
    </span>
  </s-order-shipping-package-items>
  <!-- ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ Select Shipping Method (Except Pickup) ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃  -->

  <div v-if="has_selected_method" class="package-method">
    <component :is="selectedPickup ? 'Store' : 'Truck'" :size="17" :stroke-width="1.75" aria-hidden="true" />
    <div>
      <strong>{{ selectedPickup ? $t("global.commons.pickup") : $t("global.commons.delivery") }}</strong>
      <span v-if="!selectedPickup">{{ transportation.title || $t(getShopTransportationObject(transportation.type).name) }}</span>
    </div>
    <button type="button" class="package-method__edit" :aria-expanded="editing" @click="toggleEditor">
      {{ $t(editing ? "global.actions.close" : "global.actions.change") }}
    </button>
  </div>

  <div v-if="show_choices && can_pickup && can_deliver" class="package-modes s-checkout-choice-group" role="group" :aria-label="$t('global.commons.shipping')">
    <button v-for="mode in ['delivery', 'pickup']" :key="mode" type="button" class="s-checkout-choice" :aria-pressed="active_mode === mode"
      @click="editing_mode = mode">
      <component :is="mode === 'delivery' ? 'Truck' : 'Store'" :size="16" :stroke-width="1.75" aria-hidden="true" />
      {{ $t(mode === "delivery" ? "global.commons.delivery" : "global.commons.pickup") }}
    </button>
  </div>

  <template v-if="show_choices && active_mode === 'delivery'">
    <v-btn v-if="deliveryNeedsAddress || (has_delivery && !is_valid_location)" class="package-address-action mb-2" variant="text" @click="$emit('select-address')">
      <MapPin :size="16" :stroke-width="1.75" class="me-2" aria-hidden="true" />{{ $t("global.commons.select_address") }}
    </v-btn>
    <u-smart-select
      v-else-if="transportation_exclude_pickup.length"
      background-color="var(--choice-surface)"
      color="var(--receipt-mint, currentColor)"
      :dark="!light_checkout"
      :item-image="
        (item) =>
          item.logo
            ? getShopImagePath(item.logo)
            : getShopTransportationObject(item.type).icon
      "
      :items="transportation_exclude_pickup"
      :model-value="transportation?.type"
      force-show-all
      accessible
      :aria-label="$t('global.commons.delivery_options')"
      item-value="type"
      item-class="s-checkout-choice"
      rounded
      @update:model-value="selectDelivery"
      class="s-checkout-methods mb-2"
      gray-unselected
    >
      <template #title="{ item }">
        <b>{{ item.title || $t(getShopTransportationObject(item.type).name) }}</b>
      </template>
      <template v-slot:description="{ item }">
        <div v-if="item.message" class="op-0-7 small">{{ item.message }}</div>
        <v-row no-gutters>
          <span v-if="item.cod && cod_payment_exists" class="me-4 small"
            >● {{ $t("global.commons.cod") }}</span
          >
          <span v-if="item.sod" class="me-4 small"
            >● {{ $t("global.commons.sod") }}
          </span>

          <span v-if="item.free_shipping" class="me-2 small">
            ● {{ $t("global.commons.free_shipping") }}
            {{
              item.free_shipping_limit ? `${$t("global.commons.for")} + ` : ""
            }}
            <u-price
              :amount="item.free_shipping_limit"
              :currency="item.currency"
            ></u-price>
          </span>
        </v-row>
      </template>
    </u-smart-select>
  </template>

  <!-- ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ Select Pickup Address ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃  -->

  <s-cart-shipping-pickups
    v-if="can_pickup && ((show_choices && active_mode === 'pickup') || (!show_choices && selectedPickup))"
    :basket="basket"
    :transportations="transportations"
    :compact="!show_choices"
    @pickupSelected="
      ({ pickup, transportation }) => {
        editing = false;
        editing_mode = null;
        $emit('pickupSelected', { pickup, transportation });
      }
    "
    :selectedPickup="selectedPickup"
  ></s-cart-shipping-pickups>

  <!-- ════════════════════════ Delivery time ════════════════════════ -->
  <section v-if="showCustomDeliveryTimeButton" class="parcel-schedule">
    <div
      class="spacer-line my-3"
      :caption="$t(scheduleHeading)"
      role="heading"
      aria-level="4"
      :aria-label="$t(scheduleHeading)"
    />

    <div v-if="scheduleGroups.length" class="parcel-schedule__modes s-checkout-choice-group" role="group" :aria-label="$t(scheduleHeading)">
      <button type="button" class="s-checkout-choice" :aria-pressed="!deliveryInfo.custom" @click="setScheduleMode(false)">
        {{ $t("basket_page.no_select_time") }}
      </button>
      <button type="button" class="s-checkout-choice" :aria-pressed="!!deliveryInfo.custom" @click="setScheduleMode(true)">
        {{ $t(selectedPickup ? "global.service.availability.request_time" : "basket_page.select_time") }}
      </button>
    </div>
    <p v-else-if="!need_ask_shipping_date" class="parcel-schedule__value">{{ $t("basket_page.no_select_time") }}</p>
    <p v-if="max_lead_time > 0 && !need_ask_shipping_date && !(deliveryInfo.custom && scheduleGroups.length)" class="parcel-schedule__estimate">
      {{ $t("global.commons.from_lead_time", { hours: max_lead_time }) }}
    </p>

    <template v-if="deliveryInfo.custom">
      <fieldset v-for="group in scheduleGroups" :key="group.field" class="parcel-schedule__choices">
        <legend>{{ $t(group.label) }}</legend>
        <div>
          <button v-for="option in group.options" :key="option.value" type="button"
            :aria-pressed="!!deliveryInfo[group.field]?.includes(option.value)"
            @click="toggleScheduleOption(group.field, option.value)">
            <Check :size="13" :stroke-width="2" aria-hidden="true" />
            {{ $t(option.name) }}
          </button>
        </div>
      </fieldset>
    </template>

    <u-date-input v-if="need_ask_shipping_date"
      v-model="deliveryInfo.date" :date-only="transportation.eta === ETA.date.code"
      :min="new Date().addHours(preparationHours)"
      :label="$t(scheduleDateLabel)" :placeholder="$t(scheduleDateLabel)"
      :append-inner-icon="null" class="parcel-schedule__date" dense outlined return-utc hide-details
      @change="setBasketConfig">
      <template #prepend-inner>
        <CalendarDays :size="17" :stroke-width="1.75" aria-hidden="true" />
      </template>
    </u-date-input>

    <div class="parcel-schedule__lead">
      <Clock3 :size="14" :stroke-width="1.75" aria-hidden="true" />
      <span>{{ $t("basket_page.lead_time") }}</span>
      <strong>{{ preparationHours }} {{ $t("basket_page.lead_time_unit") }}</strong>
    </div>
  </section>
  <!-- ━━━━━━━━━━━━━━━━━━ Package dimensions and distance ━━━━━━━━━━━━━━━━━━ -->
  <div v-if="weight > 0 || volume?.width > 0 || distance > 0" class="package-measures">
    <span v-if="weight > 0"><Weight :size="14" :stroke-width="1.75" aria-hidden="true" /> {{ weight }} {{ mass_unit }}</span>
    <span v-if="volume?.width > 0"><Ruler :size="14" :stroke-width="1.75" aria-hidden="true" /> <bdi>{{ volume.width }} × {{ volume.length }} × {{ volume.height }}</bdi> {{ size_unit }}</span>
    <span v-if="distance > 0"><Navigation :size="14" :stroke-width="1.75" aria-hidden="true" /> {{ Math.round(distance) }} {{ distance_unit }}</span>
  </div>
</template>

<script lang="ts">
import "@selldone/components-vue/storefront/order/checkout-choice.scss";
import { defineComponent } from "vue";
import {
  CalendarDays, Check, Clock3, MapPin, Navigation,
  Ruler, Store, Truck, Warehouse, Weight,
} from "@lucide/vue";
import SOrderShippingPackageItems from "@selldone/components-vue/storefront/order/shipping/SOrderShippingPackageItems.vue";
import UDateInput from "@selldone/components-vue/ui/date/input/UDateInput.vue";
import USmartSelect from "@selldone/components-vue/ui/smart/select/USmartSelect.vue";
import { ShopTransportations } from "@selldone/core-js/enums/logistic/ShopTransportations.ts";
import { ETA } from "@selldone/core-js/enums/logistic/ETA.ts";
import { MapHelper, ShopOptionsHelper } from "@selldone/core-js/helper";
import { ProductType } from "@selldone/core-js/enums/product/ProductType.ts";
import { WeekDays } from "@selldone/core-js/enums/logistic/WeekDays.ts";
import { TimeSpans } from "@selldone/core-js/enums/logistic/TimeSpans.ts";
import SCartShippingPickups from "@app-storefront/pages/basket/cart/SCartShippingPickups.vue";
import ProductMixin from "@selldone/components-vue/mixin/product/ProductMixin.ts";

export default defineComponent({
  name: "SCartShippingOptions",
  mixins: [ProductMixin],

  components: {
    SCartShippingPickups,
    MapPin, Navigation, Ruler, Store, Truck, Warehouse, Weight,
    USmartSelect,
    UDateInput,
    SOrderShippingPackageItems,
    CalendarDays, Check, Clock3,
  },
  inject: ["$shop"],
  emits: ["update:transportation", "set-basket-config", "pickupSelected", "select-address"],
  props: {
    basket: {
      require: true,
    },

    transportations: {},
    transportation: {},

    deliveryInfo: {},
    /**
     * Included item ids in this shipping option
     */
    itemIds: { type: Array },
    weight: {},
    volume: {},
    distance: {},
    cost: {},
    warehouse: {
      type: Object,
    },

    selectedPickup: {},

    deliveryNeedsAddress: Boolean,
  },
  data: () => ({
    ETA: ETA,

    editing: false,
    editing_mode: null,

  }),

  computed: {
    package_items() {
      return this.basket.items.filter((item) => this.itemIds?.includes(item.id));
    },
    has_selected_method() {
      if (this.selectedPickup) return true;
      return !!this.transportation && this.transportation.type !== ShopTransportations.Pickup.code &&
        this.transportation.type === this.deliveryInfo?.type;
    },
    show_choices() {
      return this.editing || !this.has_selected_method;
    },
    can_deliver() {
      // Until an address is supplied the bill only quotes pickup locations.
      return !!this.transportation_exclude_pickup.length || (this.has_delivery && !this.is_valid_location);
    },
    can_pickup() {
      return this.basket.type === ProductType.PHYSICAL.code && !!this.pickup_transportation?.pickups?.length;
    },
    active_mode() {
      if (!this.can_pickup) return "delivery";
      if (!this.can_deliver) return "pickup";
      return this.editing_mode || (this.selectedPickup ? "pickup" : this.has_selected_method ? "delivery" : null);
    },
    cod_payment_exists() {
      return this.$shop.gateways?.some(
        (gateway) => gateway.currency === this.basket.currency && gateway.cod,
      );
    },
    warehouse_address() {
      return MapHelper.GenerateFullAddressFromMapInfo(this.warehouse);
    },
    // transport_types -> transportations
    //delivery_info->deliveryInfo

    no_map() {
      return !ShopOptionsHelper.HasMap(this.$shop);
    },

    size_unit() {
      return ShopOptionsHelper.GetSizeUnit(this.$shop);
    },

    mass_unit() {
      return ShopOptionsHelper.GetMassUnit(this.$shop);
    },
    distance_unit() {
      return ShopOptionsHelper.GetDistanceUnit(this.$shop);
    },

    max_lead_time() {
      if (!this.basket) return 0;
      let max_lead = 0;
      this.package_items.forEach((item) => {
        let lead = this.leadProduct(
          item.product,
          item.variant,
          item.vendor_product,
        );
        if (lead) max_lead = Math.max(max_lead, lead);
      });

      return max_lead;
    },

    light_checkout() {
      return this.$shop.theme && this.$shop.theme.light_checkout;
    },

    receiver_info() {
      return this.basket.receiver_info;
    },

    has_delivery() {
      return ShopOptionsHelper.AskShippingAddress(this.$shop, this.basket.type);
      /*
      if (this.isPhysical || this.isService) {
        return true;
      }
      return false;*/
    },

    showCustomDeliveryTimeButton() {
      if (!this.transportation) return false;
      if (this.transportation.type === ShopTransportations.Pickup.code) {
        return !!this.selectedPickup?.address;
      }
      return this.has_delivery && this.is_valid_location;
    },

    is_valid_location() {
      if (!this.receiver_info?.address) return false;
      if (this.no_map) return true;
      const location = this.receiver_info.location;
      return MapHelper.HasCoordinates(location?.lng, location?.lat);
    },

    // ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅ Pickup ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅

    pickup_transportation() {
      return (
        this.transportations &&
        this.transportations.find(
          (t) => t.type === ShopTransportations.Pickup.code,
        )
      );
    },
    transportation_exclude_pickup() {
      return (this.transportations || []).filter((t) => t.type !== ShopTransportations.Pickup.code);
    },

    need_ask_shipping_date() {
      return (
        this.transportation &&
        [ETA.date.code, ETA.date_time.code].includes(this.transportation.eta)
      );
    },

    preparationHours() {
      return this.max_lead_time + Number(this.transportation?.etd || 0);
    },
    scheduleHeading() {
      return this.selectedPickup ? "global.service.availability.pickup" : "basket_page.receive_time";
    },
    scheduleDateLabel() {
      return this.selectedPickup ? "global.service.availability.request_date" : "global.commons.deliver_date";
    },
    scheduleGroups() {
      const method = this.transportation;
      if (!method) return [];
      return [
        { field: "days" as const, label: this.selectedPickup ? "global.service.availability.week_days" : "basket_page.days_input", eta: [ETA.weekday.code, ETA.weekday_timeframe.code], values: WeekDays },
        { field: "time_spans" as const, label: this.selectedPickup ? "global.commons.time" : "basket_page.time_input", eta: [ETA.timeframe.code, ETA.weekday_timeframe.code], values: TimeSpans },
      ].filter(group => group.eta.includes(method.eta)).map(group => ({
        field: group.field,
        label: group.label,
        options: (method[group.field] || []).map(code => group.values[code]).filter(option => option?.value),
      })).filter(group => group.options.length);
    },
  },

  watch: {
    "deliveryInfo.type": "syncTransportation",
    transportations: "syncTransportation",
  },
  mounted() {
    this.syncTransportation();
  },

  methods: {
    getShopTransportationObject(type) {
      return ShopTransportations[type];
    },

    toggleEditor() {
      this.editing = !this.editing;
      this.editing_mode = null;
    },
    syncTransportation() {
      if (!this.deliveryInfo) return;
      const selected = this.transportations?.find((item) => item.type === this.deliveryInfo.type);
      this.$emit("update:transportation", selected || null);
    },
    selectDelivery(type) {
      const method = this.transportation_exclude_pickup.find((item) => item.type === type);
      if (!method) return;
      if (this.deliveryInfo.custom) {
        this.deliveryInfo.days = this.deliveryInfo.days?.filter((day) => method.days?.includes(day));
        this.deliveryInfo.time_spans = this.deliveryInfo.time_spans?.filter((time) => method.time_spans?.includes(time));
      }
      this.$emit("update:transportation", method);
      this.editing = false;
      this.editing_mode = null;
      this.$nextTick(this.setBasketConfig);
    },
    setScheduleMode(custom: boolean) {
      if (!!this.deliveryInfo.custom === custom) return;
      this.deliveryInfo.custom = custom;
      if (custom) {
        this.deliveryInfo.days = [...(this.transportation.days || [])];
        this.deliveryInfo.time_spans = [...(this.transportation.time_spans || [])];
      }
      this.setBasketConfig();
    },
    toggleScheduleOption(field: "days" | "time_spans", value: string) {
      const selected = this.deliveryInfo[field] || [];
      this.deliveryInfo[field] = selected.includes(value)
        ? selected.filter(choice => choice !== value)
        : [...selected, value];
      this.setBasketConfig();
    },
    setBasketConfig() {
      this.$emit("set-basket-config");
    },
  },
});
</script>

<style scoped lang="scss">
.parcel-schedule {
  --schedule-line: var(--receipt-line, rgba(var(--v-theme-on-surface), .2));
  --schedule-muted: var(--receipt-muted, rgba(var(--v-theme-on-surface), .72));
  --schedule-tint: var(--receipt-inset, rgba(var(--v-theme-on-surface), .07));
  --schedule-accent: var(--receipt-mint, currentColor);
  margin-block: 10px;
  text-align: start;

  &__lead {
    display: flex;
    align-items: center;
    gap: 7px;
    svg { flex: none; color: var(--schedule-muted); }
  }
  &__modes { margin-block-start: 8px; }
  &__choices button {
    min-block-size: 32px;
    font: inherit;
    font-size: 12px;
    line-height: 1.35;
    overflow-wrap: anywhere;
    &:focus-visible { outline: 2px solid var(--schedule-accent); outline-offset: 1px; }
    @media (pointer: coarse) { min-block-size: 44px; }
  }
  &__value, &__estimate { margin: 5px 0 0; font-size: 12px; color: var(--schedule-muted); }
  &__choices {
    min-inline-size: 0;
    border: 0;
    margin: 10px 0 0;
    padding: 0;
    legend { margin-block-end: 5px; font-size: 12px; font-weight: 600; }
    > div { display: flex; flex-wrap: wrap; gap: 5px; }
    button {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      max-inline-size: 100%;
      padding: 3px 8px;
      border: 1px solid var(--schedule-line);
      border-radius: 7px;
      svg { flex: none; visibility: hidden; color: var(--schedule-accent); }
      &[aria-pressed="true"] {
        background: var(--schedule-tint);
        border-color: color-mix(in srgb, var(--schedule-accent) 42%, var(--schedule-line));
        svg { visibility: visible; }
      }
    }
  }
  &__date { margin-block-start: 12px; }
  &__lead {
    margin-block-start: 10px;
    color: var(--schedule-muted);
    font-size: 12px;
    strong { margin-inline-start: auto; color: var(--receipt-ink, inherit); font-weight: 600; }
  }
}
.package-origin, .package-method {
  display: grid;
  grid-template-columns: 17px minmax(0, 1fr);
  gap: 7px;
  align-items: start;
  overflow-wrap: anywhere;
  font-size: 12.5px;
  line-height: 1.5;

  > svg { margin-block-start: 2px; color: var(--receipt-muted, currentColor); }
  strong { font-weight: 620; }
}
.package-origin__heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 7px; }
.package-origin__heading > span, .package-origin__address, .package-method div > span {
  color: var(--receipt-muted, currentColor);
  font-size: 12px;
}
.package-origin__address, .package-method div > span { display: block; }
.package-method {
  grid-template-columns: 17px minmax(0, 1fr) auto;
  padding-block: 9px 3px;
  border-block-start: 1px solid var(--receipt-line, rgba(var(--v-theme-on-surface), .18));
}
.package-method__edit {
  align-self: center;
  min-block-size: 32px;
  padding-inline: 5px;
  margin-block: -6px;
  font-size: 12px;
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.package-method__edit:focus-visible {
  outline: 2px solid var(--receipt-mint, currentColor);
  outline-offset: -2px;
}
.package-modes { margin-block: 9px; }
.package-address-action { text-transform: none; letter-spacing: normal; font-size: 12px; }
.package-measures {
  display: flex; flex-wrap: wrap; gap: 5px 14px; align-items: center;
  margin-block: 9px; color: var(--receipt-muted, currentColor); font-size: 11.5px;
  > span { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; }
}
@media (pointer: coarse) {
  .package-method__edit { min-block-size: 44px; }
}
</style>

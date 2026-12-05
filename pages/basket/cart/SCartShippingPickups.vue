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
  <div v-if="pickups.length" class="pickup-points">
    <component
      :is="compact ? 'div' : 'button'"
      v-for="pickup in visible_pickups" :key="pickup.address"
      :type="compact ? undefined : 'button'"
      class="pickup-point" :class="compact ? 'pickup-point--compact' : 's-checkout-choice'"
      :aria-pressed="compact ? undefined : pickup.address === selectedPickup?.address"
      @click="!compact && selectPickup(pickup)"
    >
      <div class="pickup-point__label">
        <div>
          <strong v-if="pickup.title || pickup.name">{{ pickup.title || pickup.name }}</strong>
          <span><flag v-if="pickup.country" :iso="pickup.country" :squared="false" /> {{ MapHelper.GenerateFullAddressFromMapInfo(pickup) }}</span>
          <span v-if="pickup.phone" class="pickup-point__phone"><Phone :size="13" :stroke-width="1.75" aria-hidden="true" /> <bdi>{{ pickup.phone }}</bdi></span>
        </div>
      </div>
    </component>
    <div v-if="map_image" class="pickup-map" :aria-label="$t('global.commons.pickup')" role="img">
      <img :src="map_image" alt="" loading="lazy" />
      <MapPin :size="22" :stroke-width="1.75" aria-hidden="true" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import "@selldone/components-vue/storefront/order/checkout-choice.scss";
import { MapPin, Phone } from "@lucide/vue";
import { ShopTransportations } from "@selldone/core-js/enums/logistic/ShopTransportations.ts";
import { ProductType } from "@selldone/core-js/enums/product/ProductType.ts";
import { MapHelper, ShopOptionsHelper } from "@selldone/core-js/helper";

export default defineComponent({
  name: "SCartShippingPickups",
  components: { MapPin, Phone },
  emits: ["pickupSelected"],
  inject: ["$shop"],
  props: {
    basket: { type: Object, required: true },
    transportations: { type: Array, required: true },
    selectedPickup: Object,
    compact: Boolean,
  },
  computed: {
    MapHelper() { return MapHelper; },
    pickup_transportation() {
      return this.transportations.find((method) => method.type === ShopTransportations.Pickup.code);
    },
    pickups() { return this.basket.type === ProductType.PHYSICAL.code ? this.pickup_transportation?.pickups || [] : []; },
    visible_pickups() { return this.compact && this.selectedPickup ? [this.selectedPickup] : this.pickups; },
    map_image() {
      const point = this.selectedPickup || (this.pickups.length === 1 ? this.pickups[0] : null);
      if (!point?.location || !ShopOptionsHelper.HasMap(this.$shop)) return null;
      return MapHelper.GetMapImage(point.location.lng, point.location.lat, 15, "640x180",
        this.$shop.theme?.light_checkout ? "streets-v12" : "dark-v11");
    },
  },
  methods: {
    selectPickup(pickup) {
      this.$emit("pickupSelected", { pickup, transportation: this.pickup_transportation });
    },
  },
});
</script>

<style scoped lang="scss">
.pickup-points { display: grid; gap: 6px; margin-block: 6px; }
.pickup-point--compact { padding-inline-start: 24px; }
.pickup-point__label {
  display: flex; gap: 7px; align-items: flex-start; font-size: 12px; line-height: 1.5;
  color: var(--receipt-muted, currentColor);
  > div { min-width: 0; overflow-wrap: anywhere; }
  strong { display: block; color: var(--receipt-ink, inherit); font-size: 12.5px; font-weight: 620; }
  .pickup-point__phone { display: flex; align-items: center; gap: 5px; margin-block-start: 2px; }
}
.pickup-map {
  position: relative; overflow: hidden; border-radius: 10px; height: 96px;
  border: 1px solid var(--receipt-line, rgba(var(--v-theme-on-surface), .18));
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  > svg {
    position: absolute; inset: 50% auto auto 50%; transform: translate(-50%, -100%);
    color: #155947; fill: #fff; filter: drop-shadow(0 1px 2px #202d2738);
  }
}
</style>

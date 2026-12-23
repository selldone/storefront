<!--
  - Copyright (c) 2026. Selldone® Business OS™
  - Items the seller does not sell at the buyer's address. The server keeps them out of the order
  - and puts them back in the cart when the address allows it.
  -->
<template>
  <section class="cart-removed" role="status">
    <span class="cart-removed-icon" aria-hidden="true">
      <map-pin-off :size="17" :stroke-width="1.75" />
    </span>
    <div class="cart-removed-body">
      <h2>{{ $t("basket_page.removed_items.title") }}</h2>
      <ul>
        <li v-for="(item, i) in items" :key="i">
          <b><bdi>{{ item.title }}</bdi></b>
          <span><bdi>{{ item.reason }}</bdi></span>
        </li>
      </ul>
      <p v-if="items.some((item) => item.returns)">{{ $t("basket_page.removed_items.hint") }}</p>
    </div>
  </section>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import { MapPinOff } from "@lucide/vue";
import type { BasketBilling } from "@selldone/core-js/models/shop/order/basket/billing/basket.billing.model.ts";

export default defineComponent({
  name: "SCartRemovedItems",
  components: { MapPinOff },
  props: {
    items: { type: Array as PropType<BasketBilling.IRemovedItem[]>, required: true },
  },
});
</script>

<style lang="scss" scoped>
.cart-removed {
  --removed-wash: #fdf6e7;
  --removed-tint: #f8e7c0;
  --removed-ink: #7a4b00;
  display: flex;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 12px;
  background: var(--removed-wash);
  font-size: .875rem;
  line-height: 1.5;
  text-align: start;
}
.v-theme--dark .cart-removed {
  --removed-wash: #332c1f;
  --removed-tint: #4a3d22;
  --removed-ink: #ffd98a;
}
.cart-removed-icon {
  flex: 0 0 36px;
  block-size: 36px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  background: var(--removed-tint);
  color: var(--removed-ink);
}
.cart-removed-body { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
h2 { margin: 0; font-size: .875rem; font-weight: 650; line-height: 1.4; }
ul { display: grid; gap: 6px; margin: 4px 0 0; padding: 0; list-style: none; }
li b, li span { display: block; }
li b { font-weight: 600; }
li span, p { color: rgba(var(--v-theme-on-surface), .74); }
p { margin: 8px 0 0; font-size: .75rem; }
</style>

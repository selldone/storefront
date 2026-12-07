<!--
  - Copyright (c) 2023-2024. Selldone® Business OS™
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
  <div>
    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List > Items ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <s-shop-basket-items-list
      v-if="basket"
      :basket="basket"
      :items="basket.items"
    />

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Virtual item > info ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <template v-for="item in basket.items" :key="item.id">
      <virtual-item-info
        v-for="virtual_item in item.virtual_items"
        :key="`vi-${virtual_item.id}`"
        :basket="basket"
        :item="item"
        :virtual-item="virtual_item"
      />
    </template>

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Delivery > State ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->

    <s-shop-customer-delivery-info-widget
      v-if="basket"
      :basket="basket"
    ></s-shop-customer-delivery-info-widget>
  </div>
</template>

<script lang="ts">
import VirtualItemInfo from "@selldone/components-vue/storefront/product/virtual/VirtualItemInfo.vue";
import SShopBasketItemsList from "@selldone/components-vue/storefront/order/basket/SShopBasketItemsList.vue";
import SShopCustomerDeliveryInfoWidget from "@selldone/components-vue/storefront/order/delivery/SShopCustomerDeliveryInfoWidget.vue";

export default {
  name: "StorefrontPageBasketOrderVirtualDashboard",
  components: {
    SShopCustomerDeliveryInfoWidget,
    SShopBasketItemsList,
    VirtualItemInfo,
  },

  props: {
    basket: {
      type: Object,
      require: true,
    },
  },
};
</script>

<style lang="scss" scoped></style>

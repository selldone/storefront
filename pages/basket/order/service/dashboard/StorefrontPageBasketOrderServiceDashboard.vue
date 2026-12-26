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

<template xmlns:v-slot="http://www.w3.org/1999/XSL/Transform">
  <div>
    <s-shop-customer-delivery-info-widget
      v-if="basket"
      :basket="basket"
    ></s-shop-customer-delivery-info-widget>

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List > Items ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <s-shop-basket-items-list
      v-if="basket?.items"
      :basket="basket"
      :items="basket.items"
    />

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Service > Tasks ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <s-shop-service-tasks
      v-if="basket?.items"
      :basket="basket"
      :items="basket.items"
    />

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List > Return Requests ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->

    <s-order-return-requests v-if="basket" :basket="basket" />
  </div>
</template>

<script lang="ts">
import SShopBasketItemsList from "@selldone/components-vue/storefront/order/basket/SShopBasketItemsList.vue";
import SOrderReturnRequests from "@selldone/components-vue/storefront/order/return/SOrderReturnRequests.vue";
import SShopCustomerDeliveryInfoWidget from "@selldone/components-vue/storefront/order/delivery/SShopCustomerDeliveryInfoWidget.vue";
import SShopServiceTasks from "@selldone/components-vue/storefront/product/service/SShopServiceTasks.vue";

export default {
  name: "StorefrontPageBasketOrderServiceDashboard",
  components: {
    SShopServiceTasks,

    SShopCustomerDeliveryInfoWidget,
    SOrderReturnRequests,
    SShopBasketItemsList,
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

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
    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Delivery ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->

    <s-shop-customer-delivery-info-widget
      v-if="basket"
      :basket="basket"
    ></s-shop-customer-delivery-info-widget>

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Vendor Orders (In marketplace with direct shipping mode) ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <s-basket-vendor-orders v-if="basket" :basket="basket" />

    <s-order-card
      v-for="parcel in otherParcels"
      :key="parcel.item_ids[0]"
      :title="`${$t('global.commons.package')} ${parcel.number}`"
      icon="inventory_2"
    >
      <p v-if="parcel.method" class="s-order-muted mb-3">{{ parcel.method }}</p>
      <s-order-parcel-summary
        :items="parcel.items"
        :cost="parcel.cost"
        :currency="parcel.currency || basket.currency"
        :show-item-status="parcel.source === 'vendor'"
        :delivery-info="parcel.selection"
        :eta="parcel.eta"
      />
      <div v-if="parcel.address" class="s-order-part">
        <span class="s-order-cap">{{ $t(parcel.isPickup ? "global.commons.pickup" : "global.commons.shipping_address") }}</span>
        {{ parcel.address }}
      </div>
    </s-order-card>

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List > Items ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
    <s-shop-basket-items-list
      v-if="basket"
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
import SOrderCard from "@selldone/components-vue/storefront/order/card/SOrderCard.vue";
import SOrderParcelSummary from "@selldone/components-vue/storefront/order/shipping/SOrderParcelSummary.vue";
import { MapHelper } from "@selldone/core-js/helper/map/MapHelper";

import SBasketVendorOrders from "@selldone/components-vue/storefront/order/vendor-order/SBasketVendorOrders.vue";

export default {
  name: "StorefrontPageBasketOrderPhysicalDashboard",
  components: {
    SBasketVendorOrders: SBasketVendorOrders,
    SShopCustomerDeliveryInfoWidget,
    SOrderParcelSummary,
    SOrderCard,
    SOrderReturnRequests,
    SShopBasketItemsList,
  },

  props: {
    basket: {
      type: Object,
      require: true,
    },
  },

  computed: {
    otherParcels() {
      const delivery = this.basket?.delivery_info;
      const parcels = delivery?.parcels;
      if (!Array.isArray(parcels)) return [];
      return parcels.flatMap((parcel, index) => {
        if (!Array.isArray(parcel?.item_ids)) return [];
        let selection;
        if (parcel.source === "vendor") {
          // A historical direct shipment can outlive the shop's direct-shipping mode.
          if (this.basket.vendor_orders?.some(order => order.vendor_id === parcel.vendor_id)) return [];
          selection = Array.isArray(delivery.vendor_shippings)
            ? delivery.vendor_shippings.find(choice => choice?.vendor_id === parcel.vendor_id)
            : null;
        } else if (!["connect", "wholesale"].includes(parcel.source)) {
          return [];
        }
        const isPickup = !!parcel.pickup || selection?.type === "Pickup";
        return [{
          ...parcel,
          number: index + 1,
          items: (this.basket.items || []).filter(item => parcel.item_ids.includes(item.id)),
          selection,
          isPickup,
          address: MapHelper.GenerateFullAddressFromMapInfo(isPickup ? parcel.pickup : this.basket.receiver_info),
        }];
      });
    },
  },
};
</script>

<style lang="scss" scoped></style>

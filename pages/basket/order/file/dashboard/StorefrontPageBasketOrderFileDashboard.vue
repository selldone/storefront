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
      @show-download-list="
        (item) => {
          files_show = true;
          selected_item = item;
        }
      "
    />

    <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List > Return Requests ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->

    <s-order-return-requests v-if="basket" :basket="basket" />

    <!-- █████████████████ Dialog > Files List █████████████████ -->
    <s-order-dialog
      v-model="files_show"
      :title="$t('global.commons.files_list')"
      icon="folder_open"
    >
      <template v-if="selected_item">
        <p class="s-order-muted">{{ selected_item.product.title }}</p>
        <s-shop-file-notice
          v-if="!files?.length"
          class="s-order-files__state"
        />
        <s-shop-product-files-list
          v-else
          :basket="basket"
          :class="{ 's-order-files__state': basket.downloads_paused }"
          :files="files"
          :paused="basket.downloads_paused"
          purchased
          @paused="(paused) => (basket.downloads_paused = paused)"
        ></s-shop-product-files-list>

        <template v-if="files?.length">
          <div v-if="basket.downloads_paused" class="s-order-files__contact">
            <s-order-contact-button :basket="basket" />
          </div>
          <p v-else class="s-order-muted s-order-part">
            {{ $t("order_page.files.scan_note") }}
          </p>
        </template>
      </template>
    </s-order-dialog>
  </div>
</template>

<script lang="ts">
import SShopBasketItemsList from "@selldone/components-vue/storefront/order/basket/SShopBasketItemsList.vue";
import SOrderReturnRequests from "@selldone/components-vue/storefront/order/return/SOrderReturnRequests.vue";
import SShopProductFilesList from "@selldone/components-vue/storefront/product/file/SShopProductFilesList.vue";
import SShopFileNotice from "@selldone/components-vue/storefront/product/file/SShopFileNotice.vue";
import SOrderContactButton from "@selldone/components-vue/storefront/order/chat/SOrderContactButton.vue";
import SOrderDialog from "@selldone/components-vue/storefront/order/card/SOrderDialog.vue";

export default {
  name: "StorefrontPageBasketOrderFileDashboard",
  components: {
    SOrderContactButton,
    SOrderDialog,
    SShopFileNotice,
    SShopProductFilesList,
    SOrderReturnRequests,
    SShopBasketItemsList,
  },

  props: {
    basket: {
      type: Object,
      require: true,
    },
  },
  data: function () {
    return {
      files_show: false,
      selected_item: null,
    };
  },
  computed: {
    files() {
      if (!this.selected_item || !this.selected_item.product) return [];
      return this.selected_item.product.files;
    },

  },
};
</script>

<style lang="scss" scoped>
.s-order-files__state {
  margin-block-start: 12px;
}
.s-order-files__contact {
  display: flex;
  justify-content: flex-end;
  margin-block-start: 12px;
}
</style>

<!--
  - Copyright (c) 2023. Selldone® Business OS™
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
<!--
  🍉 This view will be shown in the StorefrontLayout.vue ▶ <router-view> component.

  Header
  ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
  ┃ Top Shop Menu                      ┃
  ┃  + <s-storefront-primary-header>   ┃
  ┃  + <s-storefront-top-menu>         ┃
  ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

  Primary Footer
  ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
  ┃ Show Vendor Info                   ┃
  ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

  Products Listing
  ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
  ┃ ⬜⬜⬜ ┃ 🟨   🟨   🟨   🟨   🟨  ┃
  ┃ ⬜⬜⬜ ┃ 🟨   ⬛   ⬛   ⬛   ⬛  ┃
  ┃ ⬜⬜⬜ ┃ ⬛   ⬛   ⬛   ⬛   ⬛  ┃
  ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

  -->
<template>
  <div>
    <v-card
      :flat="isMobile"
      class="s--shop-card s--shadow-no-padding -hide1720 pb-16"
    >
      <h1 v-if="!vendor_id && !seoListing?.parent?.page" class="d-sr-only">
        {{ seoListing?.parent?.title || $store.getters.getShop?.title }}
      </h1>
      <!-- ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ Top Shop Menu ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ -->
      <div
        :class="{
          'add-marginal-side-menu-open':
            show_filter_menu && $vuetify.display.smAndUp,
        }"
        style="transition: all 400ms ease"
      >
        <slot name="header" :center="true"></slot>
      </div>

      <!-- ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ Show Vendor Info ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ -->
      <s-shop-vendor-header :vendor-id="vendor_id"></s-shop-vendor-header>

      <!-- ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ Products Listing ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ -->
      <p
        v-if="!vendor_id && seoListing?.parent?.link_parts?.length"
        class="mx-auto px-5 pt-4 text-start"
        style="max-width: 76ch; white-space: pre-wrap"
        dir="auto"
      >
        <template v-for="(part, index) in seoListing.parent.link_parts" :key="index">
          <router-link v-if="part.path" :to="part.path">{{ part.text }}</router-link>
          <template v-else>{{ part.text }}</template>
        </template>
      </p>

      <s-products-listing
        ref="listing"
        :key="$route.path"
        :vendor-id="vendor_id"
        has-breadcrumb
        has-filter
        has-sort
        load-more
        route-mode
        update-route
        @fetch-products="updateProductsSeo"
      ></s-products-listing>
    </v-card>
  </div>
</template>

<script lang="ts">
import SProductsListing from "@selldone/components-vue/storefront/products/listing/SProductsListing.vue";
import SShopVendorHeader from "@selldone/components-vue/storefront/vendor/SShopVendorHeader.vue";
import TemplateMixin from "@selldone/components-vue/mixin/template/TemplateMixin.ts";
import {StorefrontSeo} from "../../helpers/StorefrontSeo";
import { computed, provide, useTemplateRef } from "vue";
import type { Category } from "@selldone/core-js/models/shop/category/category.model";

export default {
  name: "StorefrontPageProducts",
  components: {
    SShopVendorHeader,
    SProductsListing,
  },
  mixins: [TemplateMixin],
  setup() {
    // The header slot and the grid share only this page's currently loaded category photos.
    const listing = useTemplateRef<{ folders: Category[]; categoryImageEdge: number | null }>("listing");
    provide("catalogCategoryImages", computed(() => {
      const images = new Map();
      const grid = listing.value;
      if (!grid?.folders) return images;
      for (const folder of grid.folders) {
        if (folder.icon && folder.image_sizes?.[folder.icon]) {
          images.set(folder.icon, { shopId: folder.shop_id, sizes: folder.image_sizes, edge: grid.categoryImageEdge });
        }
      }
      return images;
    }));
  },

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Data
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  data: () => ({
    vendor_id: null /*Show only for this vendor! */,
    seoNavigation: StorefrontSeo.captureNavigation(),
    seoListing: null,
  }),
  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Compute Section
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  computed: {
    show_filter_menu() {
      return this.$store.getters.getShowFilterMenu;
    },
  },

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Watch Section
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  watch: {
    "$route.path"() {
      this.seoListing = null;
      this.seoNavigation = StorefrontSeo.captureNavigation();
    },
    // A translated shop can arrive after the category when switching languages.
    "$store.getters.getShop"(shop) {
      if (shop && this.seoListing)
        StorefrontSeo.updateProducts(this.seoListing, shop, this.seoNavigation);
    },
  },

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Component Lifecycle
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  created() {
    // ━━━━━━━ Initialize by query ━━━━━━━

    /*First load keep vendor ID to show products for this vendor.*/
    this.vendor_id = this.$route.params?.vendor_id
      ? this.$route.params?.vendor_id
      : this.$route.query?.vendor_id;

    this.setPageTitle(); // Set Page Title!
  },
  methods: {
    updateProductsSeo(data) {
      this.seoListing = data.parent ? data : null;
      const shop = this.getShop();
      if (shop) StorefrontSeo.updateProducts(data, shop, this.seoNavigation);
    },
  },
};
</script>

<style lang="scss" scoped>
/*
━━━━━━━━━━━━━━━━━━━━ 🎺 Variables ━━━━━━━━━━━━━━━━━━━━
 */

/*
━━━━━━━━━━━━━━━━━━━━ 🪅 Classes ━━━━━━━━━━━━━━━━━━━━
 */
</style>

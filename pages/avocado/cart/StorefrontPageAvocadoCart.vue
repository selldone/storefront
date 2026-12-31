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
  <div class="px-2">
    <v-container class="c-avocado">
      <img
        class="me-1 zoomIn delay_500"
        height="32"
        src="@selldone/components-vue/assets/icons/avocado.svg"
        width="32"
      />
      <img
        class="flipInX delay_300"
        height="48"
        src="@selldone/components-vue/assets/selldone-logo/logo-box.svg"
      />

      <!-- ................ Back to buyer form (If login) ................ -->

      <v-btn
        v-if="USER()"
        :to="{ name: 'AvocadoPage' }"
        class="absolute-top-start slideInDown"
        exact
        variant="text"
      >
        <v-icon class="me-1">{{ $t("icons.chevron_back") }}</v-icon>
        {{ $t("global.actions.back") }}
      </v-btn>

      <v-row
        align="center"
        class="flex-column"
        justify="center"
        style="min-height: 65vh"
      >
        <u-loading-ellipsis v-if="busy" css-mode light></u-loading-ellipsis>

        <v-col v-if="shop && avocado" class="flex-grow-1" cols="12">
          <!-- ................ Progress ................ -->

          <div v-if="isPayed" class="pt-3 d-flex flex-column">
            <s-order-delivery-status-stepper
              :state="avocado.delivery_state"
              :states="deliveryStates"
              :rejected="!!avocado.reject"
              :size="16"
              :color="ThemeColorDeepDark"
              class="mx-auto fadeInUp"
              style="min-width: 250px; width: 330px; max-width: 100%"
            />
            <v-progress-linear
              v-if="avocado.progress"
              :model-value="avocado.progress"
              class="mt-4 max-width-field mx-auto d-block fadeInUp delay_200"
              color="#9eb644"
              height="8"
              rounded
              striped
            ></v-progress-linear>
          </div>

          <!-- ................ Show Avocado Details ................ -->
          <div class="text-start max-width-field mx-auto my-16 fadeIn">
            <h1>{{ avocado.title ? avocado.title : "AVO-" + avocado.id }}</h1>
            <p class="text-subtitle-2 my-1">{{ avocado.message }}</p>

            <small :title="getLocalTimeString(avocado.created_at)">
              {{ getFromNowString(avocado.created_at) }}

              |
              {{ "AVO-" + avocado.id }}
            </small>

            <p class="mb-0 mt-4 text-subtitle-2">
              {{ $t("avocado.items_list") }}
            </p>
            <s-shop-avocado-customer-order-items
              :avocado="avocado"
              :items="items"
              class="my-3"
            >
            </s-shop-avocado-customer-order-items>

            <hr />

            <div class="d-flex">
              <p class="flex-grow-1">{{ $t("global.commons.net_price") }}</p>

              <u-price
                :amount="
                  avocado.price -
                  (avocado.delivery ? avocado.delivery_price : 0)
                "
                :currency="avocado.currency"
                not-show-zero
              >
              </u-price>
            </div>

            <div class="d-flex">
              <p class="flex-grow-1">
                {{ $t("global.commons.delivery_price") }}
              </p>

              <u-price
                :amount="avocado.delivery_price"
                :currency="avocado.currency"
                not-show-zero
              >
              </u-price>
            </div>

            <div class="d-flex">
              <p class="flex-grow-1">{{ $t("global.commons.tax") }}</p>

              <u-price
                :amount="avocado.tax"
                :currency="avocado.currency"
                :line-through="avocado.tax_included"
                not-show-zero
              >
              </u-price>
            </div>

            <div v-if="isPayed" class="text-subtitle-2">
              <v-icon class="me-1" color="success">check_circle</v-icon>
              {{ $t("global.status.paid") }}
              {{ getLocalTimeString(avocado.pay_at) }}
            </div>
            <div v-else-if="isCanceled" class="text-subtitle-2">
              <v-icon class="me-1" color="red">cancel</v-icon>
              {{ $t("global.status.canceled") }}
              {{ getLocalTimeString(avocado.reject_at) }}
            </div>

            <hr />

            <div class="py-3">
              <u-price
                :amount="sum"
                :currency="avocado.currency"
                large
                not-show-zero
              >
              </u-price>
              <u-stamp v-if="isPayed" class="float-end" is-approved>
                {{ $t("global.status.paid") }}
              </u-stamp>
              <u-stamp v-if="isCanceled" class="float-end" is-declined>
                {{ $t("global.status.canceled") }}
              </u-stamp>
            </div>

            <div v-if="avocado.delivery" class="mb-4">
              <div v-if="need_address">
                <div class="widget-buttons">
                  <v-btn
                    :loading="busy_save"
                    class="-delivery-btn"
                    color="#03A9F4"
                    dark
                    rounded
                    size="x-large"
                    @click="showMapSelect"
                  >
                    <v-icon class="me-1 blink-me" size="small">lens</v-icon>
                    {{ $t("global.commons.select_address") }}
                  </v-btn>
                </div>

                <div class="my-2">
                  <v-icon class="me-1">tips_and_updates</v-icon>
                  {{ $t("avocado.select_address_message") }}
                </div>
              </div>

              <div v-else>
                <s-shop-customer-receiver-info-widget
                  :receiver-info="avocado.receiver_info"
                  @show:detail="
                    () => {
                      startup_mode_map_dialog = 'detail';
                      showMapSelect();
                    }
                  "
                  @show:map="
                    startup_mode_map_dialog = 'default';
                    showMapSelect();
                  "
                ></s-shop-customer-receiver-info-widget>
              </div>
            </div>

            <div v-if="isReserved && !need_address" class="pt-4">
              <div class="widget-buttons">
                <v-btn
                  :class="{ disabled: !can_pay }"
                  class="-pay-btn"
                  color="#90a60f"
                  dark
                  rounded
                  size="x-large"
                  @click="goToPaymentAvocado"
                >
                  <v-icon
                    v-if="pricing_completed"
                    class="me-1 blink-me"
                    size="small"
                    >lens
                  </v-icon>

                  {{ $t("avocado.pay_online") }}
                </v-btn>
              </div>
              <p v-if="!pricing_completed" class="my-5 text-subtitle-2">
                <v-icon class="blink-me" color="blue" size="10">lens</v-icon>

                {{ $t("avocado.pricing_not_completed_message") }}
              </p>
            </div>
          </div>
        </v-col>
      </v-row>

      <!-- ................ Footer ................ -->

      <div class="-footer">
        Powered by
        <a href="/public" target="_blank">
          <img
            height="10"
            src="@selldone/components-vue/assets/selldone-logo/logo-mini-dark.svg"
            width="10"
          />
          Selldone</a
        >
        | The Business OS
      </div>

      <v-progress-linear
        v-if="busy_save"
        class="loader-to-bar"
        color="success"
        indeterminate
      ></v-progress-linear>
    </v-container>
  </div>
</template>

<script lang="ts">
import NotificationService from "@selldone/components-vue/plugins/notification/NotificationService.ts";

import SShopCustomerReceiverInfoWidget from "@selldone/components-vue/storefront/order/delivery/SShopCustomerReceiverInfoWidget.vue";
import { GtagEcommerce } from "@selldone/components-vue/plugins/gtag/GtagEcommerce";
import UStamp from "@selldone/components-vue/ui/stamp/UStamp.vue";
import SOrderDeliveryStatusStepper from "@selldone/components-vue/storefront/order/shipping/stepper/SOrderDeliveryStatusStepper.vue";
import SShopAvocadoCustomerOrderItems from "@selldone/components-vue/storefront/order/avocado/SShopAvocadoCustomerOrderItems.vue";
import { Avocado, AvocadoItem, Basket } from "@selldone/core-js";
import ULoadingEllipsis from "@selldone/components-vue/ui/loading/ellipsis/ULoadingEllipsis.vue";
import DateMixin from "@selldone/components-vue/mixin/date/DateMixin.ts";
import TemplateMixin from "@selldone/components-vue/mixin/template/TemplateMixin.ts";
import MapMixin from "@selldone/components-vue/mixin/map/MapMixin.ts";

export default {
  name: "StorefrontPageAvocadoCart",
  mixins: [DateMixin, MapMixin, TemplateMixin],

  components: {
    ULoadingEllipsis,
    SShopAvocadoCustomerOrderItems,
    SOrderDeliveryStatusStepper,
    UStamp,
    SShopCustomerReceiverInfoWidget,
  },

  props: {
    shop: {
      require: true,
      type: Object,
    },
  },

  data: () => ({
    deliveryStates: Avocado.DeliveryStates,

    avocado: null,
    busy: false,
    //-----------------------
    startup_mode_map_dialog: "default",
    center: { lat: 0, lng: 0 },
    map_location: {},
    //-----------------------
    busy_save: false,
  }),

  computed: {
    sum() {
      return (
        this.avocado.price + // delivery_price included in price!
        (this.avocado.tax_included ? 0 : this.avocado.tax)
      );
    },
    need_address() {
      return (
        this.avocado.delivery &&
        (!this.avocado.receiver_info || !this.avocado.receiver_info.address)
      );
    },
    can_pay() {
      return (
        this.isReserved &&
        (!this.avocado.delivery ||
          (this.avocado.receiver_info &&
            this.avocado.receiver_info.address &&
            this.avocado.receiver_info.phone)) &&
        this.pricing_completed
      );
    },
    pricing_completed() {
      if (this.avocado.price <= 0) return false;
      if (!this.items.length) return true; // no items mode!

      const has_pending = this.items.some(
        (it) =>
          it.status === AvocadoItem.Status.PENDING.code ||
          (!it.price && it.status === AvocadoItem.Status.ACCEPTED.code),
      ); // Pending or not have price!

      return !has_pending;
    },

    items() {
      return this.avocado.items;
    },
    isOpen() {
      return this.avocado.status === Basket.Status.Open.code;
    },
    isReserved() {
      return this.avocado.status === Basket.Status.Reserved.code;
    },
    isPayed() {
      return this.avocado.status === Basket.Status.Payed.code;
    },
    isCanceled() {
      return this.avocado.status === Basket.Status.Canceled.code;
    },
  },
  created() {
    this.fetchAvocado();
  },
  mounted() {},

  methods: {
    fetchAvocado() {
      this.busy = true;

      const handleSuccessResponse = ({ avocado }) => {
        this.avocado = avocado;
      };

      window.$storefront.avocado
        .force()
        .getOrder(this.$route.params.hash)
        .cache(handleSuccessResponse)
        .then(handleSuccessResponse)
        .catch((error) => {
          NotificationService.showLaravelError(error);
        })
        .finally(() => {
          this.busy = false;
        });
    },

    showMapSelect() {
      if (this.avocado.receiver_info && this.avocado.receiver_info.location) {
        this.center = {
          lat: this.avocado.receiver_info.location.lat,
          lng: this.avocado.receiver_info.location.lng,
        };
      }
      if (this.avocado.receiver_info) {
        this.map_location = Object.assign({}, this.avocado.receiver_info);
      }

      this.showMap(
        this.center,
        this.startup_mode_map_dialog,
        this.map_location,
        this.onClickSetLocation,
        false,
      );
    },
    onClickSetLocation(info) {
      if (!info.phone && this.USER()) info.phone = this.USER().phone; // Auto fill phone!

      this.avocado.receiver_info = info;
      this.closeMap();
      this.saveInfo();
    },
    saveInfo() {
      this.busy_save = true;

      window.$storefront.avocado
        .updateReceiverInfo(this.$route.params.hash, this.avocado.receiver_info)

        .then(({ avocado }) => {
          this.avocado.receiver_info = avocado.receiver_info;
        })
        .catch((error) => {
          NotificationService.showLaravelError(error);
        })
        .finally(() => {
          this.busy_save = false;
        });
    },

    //―――――――――――――――――――――― Final Step > Go to payment bill (Service) ――――――――――――――――――――

    goToPaymentAvocado() {
      this.ShowPaymentDialogAvocado(this.avocado, () => {
        this.fetchAvocado(); // Refresh order info...
      });

      GtagEcommerce.MeasuringCheckoutSteps(this.avocado, 2, null);
    },
  },
};
</script>

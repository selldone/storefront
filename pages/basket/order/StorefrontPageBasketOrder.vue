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
  <v-card
    :color="ThemeColorDeepDark"
    class="s--shop-card s--shadow-no-padding -hide1720 mb-16 s-order-page"
  >
    <!-- ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ Order > Status ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ -->

    <header class="s-order-hero">
      <div class="s-order-hero__bar">
        <!-- ⦿ Back -->
        <router-link
          :to="
            buildReturnRoute(
              $route.query.return_id
                ? window.$storefront.routes.USER_RETURN_REQUESTS
                : history_list_page_name,
            )
          "
          class="s-order-hero__ghost"
        >
          <v-icon size="18">{{ $t("icons.arrow_back") }}</v-icon>
          {{ $t("global.commons.orders") }}
        </router-link>

        <span v-if="basket" class="s-order-hero__tools">
          <button
            v-if="hasInvoice"
            :disabled="busy_invoice"
            class="s-order-hero__ghost"
            type="button"
            @click="downloadInvoice"
          >
            <v-icon size="18">download</v-icon>
            {{ $t("global.commons.invoice") }}
          </button>
          <!-- Share order - Secure link generator -->
          <s-shop-share-order-button
            v-if="!isSubscription"
            :basket="basket"
            class="s-order-hero__share"
            compact
          />
        </span>
      </div>

      <div v-if="basket && type" class="s-order-hero__main">
        <div class="s-order-hero__text">
          <p class="s-order-hero__eyebrow">
            {{ $t("global.commons.order") }}
            <strong>{{ getBasketOrderCode(basket) }}</strong>
            <!-- 🎗️ Created by a subscription basket -->
            <template v-if="basket.subscription_id">
              ·
              <router-link
                :to="{
                  name: 'MySubscriptionOrderInfoPage',
                  params: { basket_id: basket.subscription_id },
                }"
                >SN-{{ basket.subscription_id }}</router-link
              >
            </template>
            <template v-if="basket.reserved_at">
              ·
              {{
                $t("order_page.hero.placed", {
                  date: getLocalDateString(basket.reserved_at),
                })
              }}
            </template>
            <template v-if="basket.items?.length">
              ·
              {{
                $t(
                  "order_page.hero.items",
                  { count: basket.items.length },
                  basket.items.length,
                )
              }}
            </template>
            <template v-if="!awaitingQuote">
              · <u-price :amount="orderTotal" :currency="basket.currency" />
            </template>
            <template v-else-if="!vendorService && !isCanceled">
              · {{ $t("global.commons.waiting_review") }}
            </template>
          </p>
          <h1 class="s-order-hero__title">
            {{ $t(titleKey) }}
          </h1>
          <p v-if="balanceDue" class="s-order-hero__lead">
            {{ $t("basket_page.service_balance") }}
            <u-price :amount="basket.service_deposit.remaining" :currency="basket.currency" />
          </p>
          <p v-else-if="rejectReason || lead" class="s-order-hero__lead">
            {{ rejectReason || lead }}
          </p>
          <p v-if="rejectDeadline" class="s-order-hero__lead">
            {{ $t("order_page.hero.cancel_countdown") }}
            <u-count-down :end="rejectDeadline" class="p-0" />
          </p>
        </div>

        <!-- One primary action for the current state -->
        <button
          v-if="payTransaction && !payTransaction.dir"
          class="s-order-hero__action"
          type="button"
          @click="
            TryToPayOrder(
              payTransaction.gateway_code,
              payTransaction.id,
              $route.params.basket_id,
            )
          "
        >
          <v-icon size="18">credit_card</v-icon>
          {{ $t("global.actions.pay_now") }}
        </button>
        <a
          v-else-if="balanceDue"
          class="s-order-hero__action"
          href="#order-payment"
        >
          {{ $t("order_page.payment.title") }}
          <v-icon size="18">south</v-icon>
        </a>
        <a
          v-else-if="stage === 'pickup'"
          class="s-order-hero__action"
          href="#order-delivery"
        >
          {{ $t("order_page.hero.pickup_action") }}
          <v-icon size="18">south</v-icon>
        </a>
        <a
          v-else-if="stage === 'sent'"
          :href="basket.delivery_info?.tracking_url || '#order-delivery'"
          :target="basket.delivery_info?.tracking_url ? '_blank' : undefined"
          class="s-order-hero__action"
          rel="noopener noreferrer"
        >
          {{ $t("order_page.hero.track") }}
          <v-icon size="18">{{
            basket.delivery_info?.tracking_url ? "open_in_new" : "south"
          }}</v-icon>
        </a>
      </div>
      <u-loading-ellipsis v-else css-mode></u-loading-ellipsis>

      <ol
        v-if="steps"
        :style="{ '--steps': steps.length }"
        class="s-order-hero__steps"
      >
        <li
          v-for="step in steps"
          :key="step.code"
          :aria-current="step.current ? 'step' : undefined"
          :class="{ 'is-done': step.done, 'is-current': step.current }"
        >
          <span class="s-order-hero__node">
            <v-icon size="18">{{ step.icon }}</v-icon>
          </span>
          <span class="s-order-hero__step">{{ step.title }}</span>
          <span v-if="step.date" class="s-order-hero__date">{{
            step.date
          }}</span>
        </li>
      </ol>
    </header>

    <!-- ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ Order > Card ▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆ -->

    <v-card
      class="s--card-window-content s-order-page__window"
      flat
      style="min-height: 80vh"
    >
      <div v-if="basket" class="s-order-page__columns">
        <router-view
          :basket="basket"
          class="s-order-page__main"
          @request:refresh="fetchOrderInfo()"
        />

        <aside id="order-payment" class="s-order-page__side">
          <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Payment ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
          <s-shop-customer-order-payment-widget
            :order="basket"
            :withdraw="false"
            @request:refresh="fetchOrderInfo()"
          >
            <template v-if="hasInvoice" #actions>
              <v-btn
                :loading="busy_invoice"
                class="s-order-btn s-order-page__invoice"
                color="primary"
                prepend-icon="download"
                variant="text"
                @click="downloadInvoice"
              >
                {{ $t("order_page.payment.invoice_pdf") }}
              </v-btn>
            </template>
          </s-shop-customer-order-payment-widget>

          <storefront-order-credit-notes
            v-if="showCreditNotes"
            :shop-name="$shop.name"
            :basket-id="basket.id"
            :access="documentAccess"
          />

          <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Chat ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
          <s-order-chat-widget :basket="basket" />

          <!-- The delivery card of the order places its billing details here. -->
          <div id="s-order-billing" class="s-order-page__slot"></div>

          <s-shop-customer-order-withdraw
            :order="basket"
            :payment="basket.payment"
            @request:refresh="fetchOrderInfo()"
          />
        </aside>
      </div>
    </v-card>
  </v-card>
</template>

<script lang="ts">
import NotificationService from "@selldone/components-vue/plugins/notification/NotificationService.ts";

import { GtagEcommerce } from "@selldone/components-vue/plugins/gtag/GtagEcommerce";
import { ProductType } from "@selldone/core-js/enums/product/ProductType";
import { ShopTransportations } from "@selldone/core-js/enums/logistic/ShopTransportations";
import { StorefrontLocalStorages } from "@selldone/core-js/helper/local-storage/StorefrontLocalStorages";
import { RouteMixin } from "@selldone/components-vue/mixin/route/RouteMixin.ts";
import { Basket, Order } from "@selldone/core-js";
import ULoadingEllipsis from "@selldone/components-vue/ui/loading/ellipsis/ULoadingEllipsis.vue";
import TemplateMixin from "@selldone/components-vue/mixin/template/TemplateMixin.ts";
import {EventBus} from "@selldone/components-vue/utils/events/EventBus.ts";
import StorefrontOrderCreditNotes from "./StorefrontOrderCreditNotes.vue";
import DateMixin from "@selldone/components-vue/mixin/date/DateMixin.ts";
import SShopCustomerOrderPaymentWidget from "@selldone/components-vue/storefront/order/payment/SShopCustomerOrderPaymentWidget.vue";
import SShopCustomerOrderWithdraw from "@selldone/components-vue/storefront/order/payment/withdraw/SShopCustomerOrderWithdraw.vue";
import SOrderChatWidget from "@selldone/components-vue/storefront/order/chat/widget/SOrderChatWidget.vue";
import SShopShareOrderButton from "@selldone/components-vue/storefront/order/share-order/SShopShareOrderButton.vue";
import UCountDown from "@selldone/components-vue/ui/count-down/UCountDown.vue";
import { DateConverter } from "@selldone/core-js/helper/date/DateConverter";
import { vendorServiceProgress } from "../../../components/orders/list/service-progress";

// Progress node of each delivery state: existing step title and icon.
const STEPS = {
  CheckQueue: { step: 1, icon: "shopping_bag", stage: "review" },
  OrderConfirm: { step: 2, icon: "check_circle_outline", stage: "confirmed" },
  PreparingOrder: { step: 3, icon: "inventory_2", stage: "preparing" },
  SentOrder: { step: 4, icon: "local_shipping", stage: "sent" },
  ToCustomer: { step: 5, icon: "home", stage: "delivered" },
};

export default {
  name: "StorefrontPageBasketOrder",
  mixins: [RouteMixin, TemplateMixin, DateMixin],

  components: {
    ULoadingEllipsis,
    UCountDown,
    SShopShareOrderButton,
    SShopCustomerOrderPaymentWidget,
    SShopCustomerOrderWithdraw,
    SOrderChatWidget,
    StorefrontOrderCreditNotes,
  },
  inject: ["$shop"],
  // Side-column place of the billing card that the delivery card owns.
  provide: { orderBillingSlot: "#s-order-billing" },
  props: {},

  data: function () {
    return {
      basket: null,

      busy: false,
      busy_invoice: false,
      payment_checked: false,
    };
  },

  computed: {
    showCreditNotes() {
      return (
        !!this.$shop?.name &&
        !!this.basket &&
        this.basket.status !== Basket.Status.Open.code &&
        String(this.basket.id) === String(this.$route.params.basket_id)
      );
    },

    orderAccessScope() {
      return JSON.stringify([
        this.$shop?.name,
        this.USER()?.id,
        this.$route.params.basket_id,
        this.$route.query.signature,
        this.$route.query.timestamp,
      ]);
    },

    documentAccess() {
      const { signature, timestamp } = this.$route.query;
      return {
        code:
          !signature && !this.USER() ? this.basket?.code || undefined : undefined,
        signature,
        timestamp,
      };
    },

    isSubscription() {
      return this.basket && this.basket.type === ProductType.SUBSCRIPTION.code;
    },

    type() {
      if (!this.basket) return null;
      return Object.values(ProductType).find(
        (item) => item.code === this.basket.type,
      );
    },
    history_list_page_name() {
      if (!this.type) return null;

      let page_name = window.$storefront.routes.HISTORY_ORDERS_PHYSICAL;
      if (this.type.code === ProductType.PHYSICAL.code) {
        page_name = window.$storefront.routes.HISTORY_ORDERS_PHYSICAL;
      } else if (this.type.code === ProductType.VIRTUAL.code) {
        page_name = window.$storefront.routes.HISTORY_ORDERS_VIRTUAL;
      } else if (this.type.code === ProductType.FILE.code) {
        page_name = window.$storefront.routes.HISTORY_ORDERS_FILE;
      } else if (this.type.code === ProductType.SERVICE.code) {
        page_name = window.$storefront.routes.HISTORY_ORDERS_SERVICE;
      } else if (this.type.code === ProductType.SUBSCRIPTION.code) {
        page_name = window.$storefront.routes.HISTORY_ORDERS_SUBSCRIPTION;
      }
      return page_name;
    },

    orders_states() {
      if (!this.type) return null;

      if (this.type.code === ProductType.PHYSICAL.code) {
        return Basket.PhysicalOrderStates;
      } else if (this.type.code === ProductType.VIRTUAL.code) {
        return Basket.VirtualOrderStates;
      } else if (this.type.code === ProductType.FILE.code) {
        return Basket.FileOrderStates;
      } else if (this.type.code === ProductType.SERVICE.code) {
        return Basket.ServiceOrderStates;
      } else if (this.type.code === ProductType.SUBSCRIPTION.code) {
        return Basket.SubscriptionOrderStates;
      }
      return null;
    },

    hasInvoice() {
      return this.type?.code === ProductType.PHYSICAL.code;
    },

    /** Order total as the payment card shows it: price plus the tax not already inside it. */
    orderTotal() {
      const { price, tax, tax_included, tax_shipping } = this.basket;
      return price + (tax_included ? 0 : tax || 0) + (tax_shipping || 0);
    },

    /** A service request has no price until the seller sends the bill. */
    awaitingQuote() {
      return (
        this.type?.code === ProductType.SERVICE.code &&
        this.basket.status === Basket.Status.Reserved.code &&
        !this.basket.price
      );
    },

    isCanceled() {
      return (
        !!this.basket.reject ||
        this.basket.status === Basket.Status.Canceled.code
      );
    },

    balanceDue() {
      const deposit = this.basket?.service_deposit;
      return !!deposit?.paid && !deposit.settled && !this.isCanceled && !this.basket.withdraw &&
        this.basket.bills?.some(bill => bill.id === deposit.bill_id && bill.status === "PENDING" &&
          !bill.cash_review_pending && bill.cash_receipt_status !== "pending" && bill.payment?.status !== "RequireCapture");
    },

    /** First pending payment the customer still has to complete. */
    payTransaction() {
      if (this.isCanceled || (this.basket.status === Basket.Status.Payed.code && !this.balanceDue))
        return null;
      if (this.basket.bills?.some(bill => bill.status === "PENDING" &&
        (bill.cash_review_pending === true || bill.cash_receipt_status === "pending"))) return null;
      return this.basket.transactions_pending?.find(
        (it) =>
          it.status === "RequireAction" && !it.expired && !it.cod && !it.cash,
      );
    },

    vendorService() {
      return this.type?.code === ProductType.SERVICE.code ? vendorServiceProgress(this.basket) : null;
    },

    stage() {
      if (this.isCanceled) return "cancelled";
      if (this.payTransaction || this.balanceDue) return "pay";
      if (this.vendorService) return STEPS[this.vendorService.state]?.stage || "service";
      const stage = STEPS[this.basket.delivery_state]?.stage || "review";
      // A sent pickup order waits at the pickup point instead of travelling.
      return stage === "sent" && this.isPickup ? "pickup" : stage;
    },

    titleKey() {
      if (this.vendorService && this.stage !== "pay") return this.vendorService.title;
      if (this.type?.code === ProductType.SERVICE.code && this.stage === "delivered") return "global.commons.completed";
      return `order_page.hero.${this.stage}.title`;
    },

    isPickup() {
      return (
        this.basket.delivery_info?.type === ShopTransportations.Pickup.code
      );
    },

    /** Last day a delivered item of this order can still be sent back. */
    returnUntil() {
      const delivered = this.basket.delivery_at;
      if (!delivered || this.basket.type !== ProductType.PHYSICAL.code)
        return null;
      const days = Math.max(
        0,
        ...this.basket.items
          .filter((item) => !item.return_request)
          .map((item) => item.product?.return_warranty || 0),
      );
      if (!days || !DateConverter.inDayRange(delivered, days)) return null;
      const date = new Date(delivered);
      date.setDate(date.getDate() + days - 1);
      return date;
    },

    /** Sentence under the status: a delivered order says when it arrived and how long returns stay open. */
    lead() {
      if (this.stage === "service") return null;
      const key = `order_page.hero.${this.stage}.lead`;
      if (this.stage !== "delivered" || !this.basket.delivery_at || this.type?.code === ProductType.SERVICE.code)
        return this.$t(key);
      const arrived = this.$t(key + "_dated", {
        date: this.getLocalTimeStringSmall(this.basket.delivery_at),
      });
      if (!this.returnUntil) return arrived;
      const returns = this.$t(key + "_return", {
        date: this.shortDate(this.returnUntil),
      });
      return `${arrived} ${returns}`;
    },

    rejectReason() {
      if (!this.basket.reject) return null;
      const reason = Order.RejectReasons[this.basket.reject];
      return this.$t(
        reason?.title || "global.basket_delivery_state.reject_reason_not_found",
      );
    },

    /** A rejected order stays open for 48 hours before it is canceled. */
    rejectDeadline() {
      const basket = this.basket;
      if (
        !basket.reject ||
        !basket.reject_at ||
        basket.status === Basket.Status.Canceled.code
      )
        return null;
      const date = DateConverter.convertToLocalTime(basket.reject_at);
      date.setHours(date.getHours() + 48);
      return date;
    },

    steps() {
      if (!this.basket || !this.orders_states) return null;
      const codes = Object.keys(this.orders_states);
      const current = codes.indexOf(this.vendorService?.state || this.basket.delivery_state);
      if (this.vendorService && current < 0) return null;
      const delivered = current === codes.length - 1;
      return codes.map((code, index) => {
        const done = delivered || index < current;
        const stopped = this.isCanceled && index === current;
        return {
          code,
          done,
          current: !done && index === current,
          icon: stopped ? "close" : done ? "check" : STEPS[code].icon,
          title: this.$t(
            stopped
              ? this.basket.reject
                ? "global.basket_delivery_state.rejected"
                : "global.basket_status.canceled"
              : this.type.code === ProductType.SERVICE.code && code === "ToCustomer"
                ? "global.commons.completed"
                : this.isPickup && STEPS[code].stage === "sent"
                  ? "order_page.delivery.updates.ready"
                  : `global.basket_delivery_state.step_${STEPS[code].step}`,
          ),
          date: this.shortDate(
            index === 0
              ? this.basket.reserved_at
              : code === Order.DeliveryStateCode.SentOrder && index <= current
                ? this.basket.transportation_order?.send_at
                : delivered && index === current && !this.vendorService
                  ? this.basket.delivery_at
                  : null,
          ),
        };
      });
    },
  },

  watch: {
    basket(basket) {
      if (basket) this.setPageTitle(`Order ${this.getBasketOrderCode(basket)}`); // Set Page Title!
    },
    orderAccessScope() {
      this.basket = null; // Force re-render page!
      this.fetchOrderInfo();
    },
  },

  created() {
    this.fetchOrderInfo();
  },
  mounted() {
    EventBus.$on("on-payment-completed", ({ order_type, order_id }) => {
      console.log("on-payment-completed", order_type, order_id);
      if (this.basket && this.basket.id === order_id) this.fetchOrderInfo();
    });
  },
  beforeUnmount() {
    EventBus.$off("on-payment-completed");
  },

  methods: {
    shortDate(date) {
      if (!date) return null;
      return new Intl.DateTimeFormat(window.$language?.full_locale, {
        calendar: window.$language?.calendar.calendar,
        day: "numeric",
        month: "short",
      }).format(new Date(date));
    },

    downloadInvoice() {
      if (this.busy_invoice || !this.basket || !this.$shop?.name) return;
      this.busy_invoice = true;
      const scope = this.orderAccessScope;
      const basket = this.basket;

      axios
        .get(window.XAPI.GET_ORDER_BASKET_RECEIPT(this.$shop.name, basket.id), {
          params: {
            code: basket.code || undefined,
            signature: this.$route.query.signature,
            timestamp: this.$route.query.timestamp,
          },
          responseType: "blob",
        })
        .then(({ data }) => {
          if (scope !== this.orderAccessScope) return;
          const download_url = window.URL.createObjectURL(
            new Blob([data], { type: "application/pdf" }),
          );
          const link = document.createElement("a");
          link.href = download_url;
          link.download = `${this.getBasketOrderCode(basket)}.pdf`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => window.URL.revokeObjectURL(download_url), 0);
        })
        .catch((error) => {
          if (scope === this.orderAccessScope)
            NotificationService.showLaravelError(error);
        })
        .finally(() => {
          this.busy_invoice = false;
        });
    },

    /** Stripe can send the buyer back before its webhook arrives: check the payment once, then show the result. */
    checkReturnedPayment(guest_code) {
      const payment = this.payTransaction;
      if (this.payment_checked || !payment?.gateway_code?.startsWith("stripe"))
        return;
      this.payment_checked = true;
      axios
        .get(
          window.XAPI.GET_PENDING_PAYMENT_INFO(
            this.$shop.name,
            payment.gateway_code,
            payment.id,
          ),
          { params: { code: guest_code /*🥶 Guest*/ } },
        )
        .then(() => this.fetchOrderInfo())
        .catch(() => {}); // The webhook still updates the order.
    },

    fetchOrderInfo() {
      const basket_id = this.$route.params.basket_id;
      if (!this.$shop?.name || !basket_id) return;

      this.busy = true;
      const scope = this.orderAccessScope;
      const signature = this.$route.query.signature;
      const guest_code = !this.USER()
        ? StorefrontLocalStorages.GetShopHistoryGuestCodeOfOrder(basket_id)
        : undefined;
      axios
        .get(
          window.XAPI.GET_ORDER_BASKET_INFO(this.$shop.name, basket_id),
          {
            params: {
              code: guest_code /*🥶 Guest*/,
              /**
                   This property holds the signature from the URL query parameters.
                   The signature is a cryptographic hash that ensures the integrity and authenticity
                   of the URL, preventing tampering. It's typically generated by shop staff when creating
                   secure, time-limited URLs to display order details.
                   */

              signature: signature,
              /**
                   This property holds the timestamp from the URL query parameters.
                   The timestamp indicates when the URL was created and is used to ensure the URL's validity
                   within a specific time frame. Like the signature, this is also generated by shop staff
                   when creating secure URLs to display order details.
                   */
              timestamp: this.$route.query.timestamp,
            },
          },
        )
        .then(({ data }) => {
          if (scope !== this.orderAccessScope) return;
          if (!data.error) {
            this.basket = data.basket;

            // Keep this order's guest access for downloads after the active basket code rotates.
            if (guest_code && !signature)
              this.basket.code ??= guest_code;

            if (this.basket.status === Basket.Status.Payed.code || this.basket.status === Basket.Status.COD.code)
              GtagEcommerce.MeasuringPurchasesBasket(this.basket);

            if (this.$route.query.payment_intent) this.checkReturnedPayment(guest_code);
          } else {
            NotificationService.showErrorAlert(null, data.error_msg);
          }
        })
        .catch((error) => {
          if (scope === this.orderAccessScope)
            NotificationService.showLaravelError(error);
        })
        .finally(() => {
          if (scope === this.orderAccessScope) this.busy = false;
        });
    },
  },
};
</script>

<style lang="scss" scoped>
.s-order-page {
  container-type: inline-size;

  // The colored frame keeps one even rail around the window: sides and bottom.
  &.s--shop-card {
    padding-bottom: 10px !important;
    border-radius: 28px !important;
  }
  &__window {
    margin: 0 10px;
    padding: clamp(12px, 2.4cqi, 28px);
    border-radius: 22px;
    background-color: color-mix(
      in srgb,
      rgb(var(--v-theme-on-surface)) 4.5%,
      rgb(var(--v-theme-surface))
    );
  }
  &__columns {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 20px;
    max-width: 1124px;
    margin-inline: auto;
  }
  &__main,
  &__side {
    display: grid;
    gap: 20px;
    min-width: 0;
  }
  &__main {
    flex: 999 1 560px;

    // A section with nothing to show must not leave a gap.
    > :deep(:empty) {
      display: none;
    }
  }
  &__side {
    flex: 1 1 320px;
  }
  // Holds a card of another component without a box of its own.
  &__slot {
    display: contents;
  }
  &__invoice {
    margin-block: 8px -8px;
    margin-inline-start: -10px;
  }
}

.s-order-hero {
  box-sizing: border-box;
  max-width: 1180px;
  margin-inline: auto;
  padding: 16px clamp(16px, 2.7cqi, 28px) 30px;
  color: #fff;
  text-align: start;

  &__bar,
  &__tools {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  &__tools {
    margin-inline-start: auto;
  }
  &__ghost,
  &__share :deep(.v-btn),
  &__action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: auto;
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    background-color: rgba(255, 255, 255, 0.1);
    color: #fff;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    letter-spacing: 0;
    text-decoration: none;
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background-color: rgba(255, 255, 255, 0.18);
    }
    &:disabled {
      opacity: 0.6;
      cursor: progress;
    }
  }
  &__action {
    padding: 0 18px;
    border-color: #fff;
    background-color: #fff;
    color: v-bind(ThemeColorDeepDark);

    &:hover,
    &:focus-visible {
      background-color: rgba(255, 255, 255, 0.9);
    }
  }
  &__main {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 18px 32px;
    margin-block-start: 26px;
  }
  &__text {
    flex: 1 1 320px;
    min-width: 0;
  }
  &__eyebrow {
    margin: 0;
    font-size: 13px;
    line-height: 20px;
    color: rgba(255, 255, 255, 0.8);

    strong,
    a {
      color: #fff;
      font-weight: 600;
    }
  }
  &__title {
    margin: 6px 0 0;
    font-size: clamp(26px, 3cqi, 36px);
    line-height: 1.15;
    font-weight: 650;

    &:lang(en) {
      letter-spacing: -0.02em;
    }
  }
  &__lead {
    max-width: 560px;
    margin: 10px 0 0;
    font-size: 15px;
    line-height: 24px;
    color: rgba(255, 255, 255, 0.86);
  }

  &__steps {
    display: grid;
    grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
    margin: 30px 0 0;
    padding: 0;
    list-style: none;

    li {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      color: rgba(255, 255, 255, 0.74);
    }
    // Connector to the next step.
    li:not(:last-child)::after {
      content: "";
      position: absolute;
      top: 17px;
      inset-inline: 44px 8px;
      height: 2px;
      border-radius: 2px;
      background-color: rgba(255, 255, 255, 0.28);
    }
    li.is-done::after {
      background-color: #fff;
    }
    li.is-done,
    li.is-current {
      color: #fff;
    }
  }
  &__node {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 36px;
    height: 36px;
    margin-block-end: 8px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-radius: 50%;
    color: rgba(255, 255, 255, 0.66);

    .is-done > & {
      border-color: #fff;
      background-color: #fff;
      color: v-bind(ThemeColorDeepDark);
    }
    .is-current > & {
      border-color: #fff;
      background-color: rgba(255, 255, 255, 0.14);
      box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.16);
      color: #fff;
    }
  }
  &__step {
    font-size: clamp(11.5px, 7px + 1.2cqi, 13px);
    line-height: 18px;
    font-weight: 600;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  &__date {
    font-size: clamp(11px, 6.6px + 1.2cqi, 12px);
    line-height: 16px;
    opacity: 0.82;
  }
  // Narrow screens: a step takes the room its label needs, so labels never run into each other.
  // Nodes sit centred over their labels and the connector runs through the node centres.
  @container (max-width: 520px) {
    &__steps {
      display: flex;

      li {
        flex: 1 1 auto;
        align-items: center;
        padding-inline: 4px;
        text-align: center;
      }
      li:not(:last-child)::after {
        inset-inline: 50% 0;
        border-radius: 0;
      }
      li:not(:first-child)::before {
        content: "";
        position: absolute;
        top: 17px;
        inset-inline: 0 50%;
        height: 2px;
        background-color: rgba(255, 255, 255, 0.28);
      }
      li.is-done:not(:first-child)::before,
      li.is-current:not(:first-child)::before {
        background-color: #fff;
      }
    }
    // An opaque node with a ring of the band colour keeps the gap around it.
    &__node {
      position: relative;
      z-index: 1;
      background-color: v-bind(ThemeColorDeepDark);
      outline: 6px solid v-bind(ThemeColorDeepDark);

      .is-current > & {
        background-color: color-mix(
          in srgb,
          #fff 14%,
          v-bind(ThemeColorDeepDark)
        );
        outline-offset: 4px;
        outline-width: 2px;
      }
    }
  }
}
</style>

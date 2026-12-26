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

<template xmlns:v-slot="http://www.w3.org/1999/XSL/Transform">
  <div
    :style="{
      '--color-bg-1': theme?.color_bill ? theme.color_bill : ThemeColorDeepDark,
      '--color-bg-2': ShadeColor(
        theme?.color_bill ? theme.color_bill : ThemeColorDeepDark,
        -30,
      ),
    }"
  >
    <v-card
      :flat="isMobile"
      class="s--shop-card mb-16 s--shadow-no-padding -hide1720 text-start cart-page"
    >
      <header class="cart-header">
        <v-btn icon :aria-label="$t('global.actions.back')" @click.stop="$router.go(-1)" variant="text">
          <v-icon>{{ $t("icons.arrow_back") }}</v-icon>
        </v-btn>
        <h1>{{ $t("basket_page.title") }}</h1>
      </header>

      <nav class="cart-types" :aria-label="$t('basket_page.title')">
        <router-link
          v-for="item in filtered_types"
          :key="item.code"
          :to="{ name: $route.name, params: { ...$route.params, type: item.code } }"
          replace
          class="cart-type"
          :aria-current="type === item.code ? 'page' : undefined"
        >
          <img :src="item.basket" width="21" height="21" alt="" />
          <span>{{ $t(item.name) }}</span>
          <span class="cart-type-count">{{ getCount(item.code) }}</span>
        </router-link>
      </nav>

      <v-container v-if="items.length" fluid class="cart-content">
        <v-row>
          <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ List ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
          <v-col class="cart-main" cols="12" lg="8" md="7">
            <s-cart-removed-items v-if="bill?.removed_items?.length" :items="bill.removed_items" />
            <s-shop-basket-items :key="basket.id" :items="items" />

            <details
              v-if="!isSubscription"
              :key="'coupons-' + basket.id"
              class="cart-coupons"
            >
              <summary>
                <span class="cart-coupon-icon" aria-hidden="true">
                  <ticket :size="16" :stroke-width="1.75" />
                </span>
                <span class="cart-coupon-name">
                  {{ $t("global.commons.coupon") }}
                  <small v-if="basket.coupon">{{ basket.coupon.title }}</small>
                </span>
                <span class="cart-coupon-action">
                  {{ $t(basket.coupon ? "global.commons.manage" : "coupons.choose_coupon") }}
                  <chevron-down class="cart-disclosure" :size="14" :stroke-width="1.75" aria-hidden="true" />
                </span>
              </summary>
              <s-storefront-coupons-list
                v-model="basket.coupon"
                :basket="basket"
                class="cart-coupon-list"
                force-show
                return-object
                selectable
                @loading="(val) => (refreshing_price = val)"
                @update:model-value="selectCoupon"
              />
            </details>

            <s-storefront-lottery-prizes-list
              v-if="!isSubscription"
              v-model="basket.lottery"
              :basket="basket"
              force-show
              return-object
              selectable
              @loading="(val) => (refreshing_price = val)"
              @update:model-value="selectLottery"
            />
            <s-shop-share-order-button :key="'share-' + basket.id" :basket="basket" class="cart-share" compact />
          </v-col>

          <!-- ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ Receipt ⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬⬬ -->
          <v-col
            :class="{ dark: !light_checkout }"
            class="receipt"
            cols="12"
            lg="4"
            md="5"
            sm="12"
          >
            <v-sheet
              tag="aside"
              :aria-label="$t('basket_page.order_summary')"
              :class="{
                success: canPayAndComplete,
                error: hasErrorInReceiverInfo,
              }"
              :theme="light_checkout ? 'light' : 'dark'"
              class="receipt-bg m-0"
              color="transparent"
            >
              <div class="receipt-container position-relative">
                <u-loading-progress v-if="busy_save || (busy_bill && bill)"></u-loading-progress>
                <header class="receipt-header">
                  <h2>{{ $t("basket_page.order_summary") }}</h2>
                  <ReceiptText :size="20" :stroke-width="1.75" aria-hidden="true" />
                </header>

                <div v-if="busy_bill && !bill" class="text-center" role="status">
                  <u-loading-ellipsis
                    css-mode
                    :light="light_checkout"
                  ></u-loading-ellipsis>
                </div>
                <div v-else-if="bill">
                  <!-- START OF PRICES -->

                  <div class="data-row">
                    <!-- SERVICE: Dont show price for service -->
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("basket_page.total_price") }}
                      </template>
                      <u-price :amount="raw_items_price"></u-price>
                    </u-text-value-dashed>
                  </div>

                  <!-- Delivery price -->

                  <div
                    v-if="!isService && receiver_info && is_valid_location"
                    class="data-row"
                  >
                    <!-- SERVICE: Dont show price for service / Show shipping cost after user select address! -->
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("basket_page.shipping") }}
                      </template>

                      <u-price
                        v-if="shipping_cost > 0"
                        :amount="shipping_cost"
                      ></u-price>

                      <span v-else-if="shipping_cost === 0">
                        {{ $t("basket_page.free_shipping") }}
                      </span>

                      <span v-else>
                        {{ $t("basket_page.shipping_not_pay") }}
                      </span>
                    </u-text-value-dashed>
                  </div>

                  <!-- Products Discount -->

                  <div
                    v-if="total_items_discount"
                    class="data-row"
                  >
                    <!-- SERVICE: Dont show price for service -->
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("basket_page.total_discount") }}
                      </template>
                      <p class="text-success">
                        <u-price
                          :amount="-total_items_discount"
                        ></u-price>

                        <span v-if="total_offers_amount">
                          <Plus class="mx-1" :size="13" aria-hidden="true" />
                          <Gift class="me-1" :size="15" aria-hidden="true" />
                          <u-price
                            :amount="-total_offers_amount"
                          ></u-price>
                        </span>
                      </p>
                    </u-text-value-dashed>
                  </div>

                  <!-- Cross selling discount -->

                  <div
                    v-if="cross_selling_discount > 0"
                    class="data-row"
                  >
                    <!-- SERVICE: Dont show price for service -->
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("basket_page.cross_selling_discount") }}
                      </template>
                      <p class="text-success">
                        <u-price
                          :amount="-cross_selling_discount"
                        ></u-price>
                      </p>
                    </u-text-value-dashed>
                  </div>

                  <!-- Discount Code -->
                  <div v-if="!isSubscription" class="data-row receipt-discount">
                    <s-discount-code-input
                      :key="basket.id"
                      v-model="basket.discount_code"
                      :basket="basket"
                      :currency="basket.currency"
                      @loading="(val) => (refreshing_price = val)"
                      @update:model-value="selectDiscountCode"
                    />

                    <u-price
                      v-if="discount_code_amount > 0 /*&& !isService*/"
                      :amount="-discount_code_amount"
                      class="text-success"
                    ></u-price>
                    <!-- SERVICE: Dont show price for service -->
                  </div>

                  <!-- Discount Code Info -->

                  <v-expand-transition>
                    <p v-if="discount_code" class="small">
                      <span class="font-weight-bold">
                        {{ discount_code.title }}</span
                      >
                      <br />
                      {{ discount_code.description }}
                    </p>
                  </v-expand-transition>

                  <!-- Customer Club Discount -->
                  <div v-if="club">
                    <div class="receipt-reward receipt-reward--club">
                      <img
                        :src="getCustomerClubLevel(club.level).icon"
                        alt=""
                        height="24"
                        width="24"
                      />
                      <p class="text-subtitle-2">
                        {{ $t("basket_page.customer_club") }}
                      </p>
                      <p v-if="club.description" class="small m-0" v-text="club.description"></p>
                    </div>

                    <div
                      v-if="customer_club_discount > 0"
                      class="data-row"
                    >
                      <!-- SERVICE: Dont show price for service -->
                      <u-text-value-dashed>
                        <template v-slot:label>
                          {{
                            $t("basket_page.customer_club_discount")
                          }}
                        </template>
                        <u-price
                          :amount="-customer_club_discount"
                          class="text-success"
                        ></u-price>
                      </u-text-value-dashed>
                    </div>
                  </div>

                  <!-- Coupon -->

                  <v-expand-transition>
                    <div v-if="coupon">
                      <div class="receipt-reward">
                        <Ticket class="receipt-reward__icon" :size="20" aria-hidden="true" />
                        <p>{{ coupon.title }}</p>
                        <p class="small m-0" v-text="coupon.description"></p>
                      </div>

                      <div class="data-row">
                        <!-- SERVICE: Dont show price for service -->
                        <u-text-value-dashed>
                          <template v-slot:label>
                            {{
                              $t("global.commons.coupon")
                            }}
                          </template>
                          <u-price
                            :amount="-coupon_discount"
                            class="text-success"
                          ></u-price>
                        </u-text-value-dashed>
                      </div>
                    </div>
                  </v-expand-transition>

                  <!-- Lottery -->

                  <v-expand-transition>
                    <div v-if="prize">
                      <div class="receipt-reward">
                        <Gift class="receipt-reward__icon" :size="20" aria-hidden="true" />
                        <p>{{ prize.title }}</p>
                        <p class="small m-0" v-text="prize.description"></p>
                      </div>

                      <div class="data-row">
                        <!-- SERVICE: Dont show price for service -->
                        <u-text-value-dashed>
                          <template v-slot:label>
                            {{
                              $t("global.commons.prize")
                            }}
                          </template>
                          <u-price
                            v-if="prize.discount || prize.amount"
                            :amount="-prize_discount"
                            class="text-success"
                          ></u-price>
                          <div v-else-if="prize.product">
                            <v-avatar
                              class="me-1 hover-scale-small pointer-pointer"
                              size="20"
                              @click="goToProduct(prize.product.id)"
                            >
                              <v-img
                                :src="getShopImagePath(prize.product.icon)"
                              />
                            </v-avatar>

                            {{ prize.product.title }}
                          </div>
                        </u-text-value-dashed>
                      </div>

                      <!-- Product has variant! User can select variant for prize. -->
                      <div
                        v-if="
                          prize_available_variants &&
                          lottery_win_selected_variant
                        "
                      >
                        <v-menu>
                          <template v-slot:activator="{ props }">
                            <div class="position-relative" v-bind="props">
                              <variant-item-mini
                                :product-variant="lottery_win_selected_variant"
                                class="m-2"
                                force-enable
                                selected
                              />
                              <ChevronDown class="absolute-top-end" :size="16" aria-hidden="true" />
                            </div>
                          </template>
                          <v-sheet class="py-2" :theme="light_checkout ? 'light' : 'dark'">
                            <variant-item-mini
                              v-for="(
                                product_variant, index
                              ) in prize_available_variants"
                              :key="index"
                              :product-variant="product_variant"
                              :selected="
                                product_variant === lottery_win_selected_variant
                              "
                              class="m-2"
                              @select="
                                lottery_win_selected_variant = product_variant
                              "
                            />
                          </v-sheet>
                        </v-menu>
                      </div>
                    </div>
                  </v-expand-transition>

                  <!-- SERVICE: Dont show price for service -->

                  <!-- ========== Spacer ========== -->

                  <!-- ========== Wallet (Pay by customer wallet) ========== -->

                  <div v-if="wallet" class="data-row">
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("global.commons.my_wallet") }}
                      </template>
                      <u-price
                        :amount="-wallet"
                        class="text-success"
                      ></u-price>
                    </u-text-value-dashed>
                  </div>

                  <!-- ========== Net Price ========== -->

                  <div class="data-row">
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("global.commons.net_price") }}
                      </template>
                      <u-price :amount="net_price"></u-price>
                    </u-text-value-dashed>
                  </div>

                  <!-- ========== Tax ========== -->

                  <div v-if="bill.tax" class="data-row">
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("global.commons.tax") }}
                      </template>
                      <u-price :amount="bill.tax"></u-price>
                    </u-text-value-dashed>
                  </div>

                  <div
                    v-if="bill.tax_shipping"
                    class="data-row"
                  >
                    <u-text-value-dashed>
                      <template v-slot:label>
                        {{ $t("global.commons.shipping_tax") }}
                      </template>
                      <u-price :amount="bill.tax_shipping"></u-price>
                    </u-text-value-dashed>
                  </div>

                  <!-- ====================================== TOTAL PRICE ================================= -->

                  <template v-if="bill.service_deposit && !refreshing_price">
                    <div v-if="deposit_unavailable" class="receipt-notice" role="alert">
                      <TriangleAlert :size="17" aria-hidden="true" />
                      <span v-if="bill.service_deposit.separate">{{ $t("basket_page.service_deposit_separate") }}</span>
                      <span v-else>{{ $t("global.actions.online_payment") }} · {{ $t("global.commons.unavailable") }}</span>
                    </div>
                    <template v-else>
                      <div class="data-row">
                        <u-text-value-dashed>
                          <template #label>{{ $t("basket_page.final_price") }}</template>
                          <u-price :amount="final_price" :currency="bill.service_deposit.currency" />
                        </u-text-value-dashed>
                      </div>
                      <div class="data-row">
                        <u-text-value-dashed>
                          <template #label>{{ $t("basket_page.service_balance") }}</template>
                          <u-price :amount="bill.service_deposit.remaining" :currency="bill.service_deposit.currency" />
                        </u-text-value-dashed>
                      </div>
                      <s-service-deposit-policy :deposit="bill.service_deposit" />
                    </template>
                  </template>

                  <div class="total-price-after-discount">
                    <div
                      class="spacer-line mb-2"
                      :caption="$t(payment_caption)"
                      role="heading"
                      aria-level="3"
                      :aria-label="$t(payment_caption)"
                    />
                    <p class="value">
                      <u-loading-ellipsis
                        v-if="refreshing_price"
                        css-mode
                        :light="light_checkout"
                      ></u-loading-ellipsis>

                      <u-price v-else :amount="pay_now"></u-price>

                      <span v-if="isSubscription && subscription_period_obj">
                        / {{ $t(subscription_period_obj.title) }}</span
                      >
                    </p>
                  </div>
                </div>
                <!-- END OF PRICES -->
                <div v-else class="receipt-notice" role="alert">
                  <Info :size="17" aria-hidden="true" />
                  <span>{{ $t("basket_page.bill_unavailable") }}</span>
                  <v-btn variant="text" size="small" @click="fetchBill">
                    {{ $t("basket_page.retry_bill") }}
                  </v-btn>
                </div>

                <template v-if="!isService">
                  <!-- ════════════════════════ 🦠 Connect Shipping Options ════════════════════════ -->

                  <s-shop-connect-shipping-options
                    :basket="basket"
                    :delivery-info="delivery_info"
                    @select-address="openShippingAddress"
                    @change="
                      (connect_shippings) => {
                        delivery_info.connect_shippings = connect_shippings;
                        setBasketConfig();
                      }
                    "
                    :start-package-index="0"
                  ></s-shop-connect-shipping-options>

                  <!-- ════════════════════════ 🍇 Vendors Shipping Options ════════════════════════ -->
                  <s-order-shipping-vendors-options
                    :basket="basket"
                    :deliveryInfo="delivery_info"
                    @set-basket-config="setBasketConfig"
                    @select-address="openShippingAddress"
                    :start-package-index="
                      bill?.connect_shipping_options?.length ?? 0
                    "
                  ></s-order-shipping-vendors-options>

                  <!-- ════════════════════════ 🥬 Store Shipping Options (Multi Warehouse - soon) ════════════════════════ -->

                  <s-order-shipping-stores-options
                    :basket="basket"
                    :delivery-info="delivery_info"
                    @set-basket-config="setBasketConfig"
                    @select-address="openShippingAddress"
                    :start-package-index="
                      (bill?.connect_shipping_options?.length ?? 0) +
                      (bill?.vendor_shipping_options?.length ?? 0)
                    "
                  ></s-order-shipping-stores-options>

                  <!-- ════════════════════════ 🥕 Drop Shipping delivery ════════════════════════ -->
                  <section
                    v-for="(parcel, index) in bill?.dropship_packages"
                    :key="parcel.item_ids[0]"
                    class="my-4"
                  >
                    <div class="spacer-line my-3" role="heading" aria-level="3"
                      :aria-label="$t('global.commons.package') + ' ' + (other_package_count + index + 1)"
                      :caption="$t('global.commons.package') + ' ' + (other_package_count + index + 1)" />
                    <s-order-shipping-package-items :items="items.filter(item => parcel.item_ids.includes(item.id))">
                      <u-price v-if="parcel.cost > 0" :amount="parcel.cost" :currency="basket.currency" />
                      <span v-else-if="parcel.cost === 0">{{ $t('basket_page.free_shipping') }}</span>
                    </s-order-shipping-package-items>
                  </section>
                  <div v-if="extra_shipping_counts" class="my-4">
                    <p class="text-center font-weight-bold">
                      <Package class="me-1" :size="16" aria-hidden="true" />
                      {{
                        $t("basket_page.extra_shipping_count", {
                          count: other_package_count + extra_shipping_counts,
                        })
                      }}
                    </p>
                    <p class="text-start small">
                      <Info class="me-1" :size="15" aria-hidden="true" />
                      {{ $t("basket_page.extra_shipping_message") }}
                    </p>
                  </div>
                </template>

                <!-- ========== Alert ========== -->

                <p
                  v-if="error_message_payment"
                  class="receipt-notice"
                  role="alert"
                >
                  <Info :size="17" aria-hidden="true" />
                  {{ error_message_payment }}
                </p>

                <!-- ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ Select Receiver Address ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃  -->
                <div v-if="has_delivery">
                  <div
                    class="spacer-line my-3"
                    :caption="$t('global.commons.receiver')"
                    role="heading"
                    aria-level="3"
                    :aria-label="$t('global.commons.receiver')"
                  />

                  <div
                    v-intersect="
                      (isIntersecting, entries, observer) => {
                        intersect_location_btn = isIntersecting;
                      }
                    "
                    style="min-height: 78px"
                  >
                    <div v-if="!is_valid_location" class="widget-buttons">
                      <v-btn
                        :class="{
                          's--shop-basket-buy-button slideInUp':
                            !intersect_location_btn,
                          'is-mobile': isMobile,
                          '-up': bottom_nav_show,
                        }"
                        class="select-address-button"
                        color="#4d90fe"
                        @click.stop="showMap()"
                        variant="elevated"
                      >
                        <MapPin class="me-2" :size="18" aria-hidden="true" />
                        {{
                          isService
                            ? $t("global.receiver_info.service_address")
                            : all_is_pickup
                              ? $t(
                                  "global.receiver_info.select_billing_address",
                                )
                              : $t("global.receiver_info.receiver_address")
                        }}

                        <u-price
                          v-if="pay_now > 0 && !intersect_location_btn"
                          :amount="pay_now"
                          :currency="basket.currency"
                          class="ms-3 ps-3 border-start"
                        ></u-price>
                      </v-btn>
                    </div>

                    <s-shop-customer-receiver-info-widget
                      v-else
                      class="receipt-inset"
                      :dark="!light_checkout"
                      :noMap="no_map"
                      :receiver-info="receiver_info"
                      @show:detail="
                        () => {
                          startup_mode_map_dialog = 'detail';
                          showMap();
                        }
                      "
                      @show:map="
                        startup_mode_map_dialog = 'default';
                        showMap();
                      "
                      @update:country="setBasketConfig"
                    ></s-shop-customer-receiver-info-widget>
                  </div>
                </div>

                <!-- ========== Alert Not Click On Location!========== -->

                <p
                  v-if="
                    has_delivery && !error_message_payment && !is_valid_location
                  "
                  class="receipt-notice"
                  role="status"
                >
                  <Info :size="17" aria-hidden="true" />
                  {{ $t("basket_page.select_location_error") }}
                </p>

                <!-- ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ Collect Email ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃  -->

                  <div
                    class="spacer-line mt-6 mb-3"
                    :caption="$t('global.commons.user')"
                    role="heading"
                    aria-level="3"
                    :aria-label="$t('global.commons.user')"
                  />
                  <template v-if="user">
                    <div class="d-flex align-center text-start">
                      <v-avatar
                        :size="42"
                        class="hover-scale m-2 avatar-gradient -thin"
                      >
                        <v-img :src="getUserAvatar(user.id)" />
                      </v-avatar>

                      <div class="receipt-contact">
                        <b class="single-line"
                          >{{ user.name }}
                          <BadgeCheck
                            v-if="user.verified"
                            class="ms-1 text-info"
                            :size="16"
                            :aria-label="$t('global.commons.verified_user')"
                            role="img"
                          />
                          <Ban
                            v-if="user.ban"
                            :title="`User banned for ${user.ban}`"
                            class="ms-1 text-error"
                            :size="16"
                            :aria-label="$t('global.commons.banned')"
                            role="img"
                          />
                          <ShieldAlert
                            v-if="user.block_at"
                            :title="`Blocked by system at ${getFromNowString(
                              user.block_at,
                            )} for ${user.block_hours} hours!`"
                            class="ms-1 text-error"
                            :size="16"
                            role="img"
                            :aria-label="$t('global.commons.banned')"
                          />
                        </b>

                        <v-row
                          v-if="user.email || user.phone"
                          class="small my-1"
                          no-gutters
                        >
                          <div class="flex-grow-1">
                            <span  class="py-1">{{
                              user.email
                            }}</span>
                          </div>
                          <div v-if="user.phone" class="flex-grow-1">
                            <span class="py-1" >{{
                              user.phone
                            }}</span>
                          </div>
                        </v-row>
                      </div>
                    </div>
                  </template>
                  <template v-else-if="has_guest_payment">
                    <p v-if="show_guest_service_contact" class="receipt-notice" role="note">
                      <Info :size="17" aria-hidden="true" />
                      {{ $t("basket_page.vendor_service_contact_notice") }}
                    </p>
                    <v-text-field
                      v-model="guest_email"
                      variant="solo"
                      class="mt-5 mx-auto"
                      placeholder="john@gmail.com"
                      :label="$t('global.commons.email')"
                      persistent-placeholder
                      max-width="500"
                      :rules="[GlobalRules.required(), GlobalRules.email()]"
                      rounded="lg"
                      @blur="setBasketConfig"
                      messages=" "
                    >
                      <template #prepend-inner>
                        <Mail :size="18" aria-hidden="true" />
                      </template>
                      <template v-slot:append-inner>
                        <TriangleAlert v-if="enter_guest_email_error" class="text-error" :size="17" aria-hidden="true" />
                      </template>

                      <template v-slot:message>
                        <div class="small d-flex align-center">
                          {{ $t("global.commons.or") }}
                          <v-btn
                            variant="text"
                            slim
                            color="primary"
                            class="tnt mx-1"
                            @click="NeedLogin"
                          >
                            <template #prepend><LogIn :size="16" aria-hidden="true" /></template>
                            <b>{{ $t("global.actions.login") }}</b>
                          </v-btn>
                        </div>
                      </template>
                    </v-text-field>
                    <template v-if="show_guest_service_contact">
                      <v-text-field
                        v-model="guest_name"
                        autocomplete="name"
                        :label="`${$t('global.commons.name')} (${$t('global.commons.optional')})`"
                        maxlength="100"
                        variant="solo"
                        rounded="lg"
                        class="mt-4 mx-auto"
                        max-width="500"
                        hide-details="auto"
                        @blur="saveGuestContact"
                      />
                      <v-text-field
                        v-model="guest_phone"
                        type="tel"
                        autocomplete="tel"
                        :label="`${$t('global.commons.phone')} (${$t('global.commons.optional')})`"
                        maxlength="32"
                        variant="solo"
                        rounded="lg"
                        class="mt-3 mx-auto"
                        max-width="500"
                        hide-details="auto"
                        @blur="saveGuestContact"
                      />
                    </template>
                    <v-btn
                      v-if="guest_service_save_failed && !business_vat_unsaved"
                      class="mt-2"
                      variant="text"
                      color="primary"
                      @click="setBasketConfig"
                    >
                      {{ $t("basket_page.business_vat.retry_save") }}
                    </v-btn>
                  </template>

                <div v-else class="widget-buttons">
                  <v-btn
                      variant="text"
                      color="primary"
                      size="x-large"
                      @click="NeedLogin"
                  >
                    <template #prepend><LogIn :size="17" aria-hidden="true" /></template>
                    <b>{{ $t("global.actions.login") }}</b>
                  </v-btn>
                </div>

                <!-- ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ Billing Info ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃  -->

                <div v-if="canPayAndComplete" class="mt-3">
                  <div
                    class="spacer-line my-3"
                    :caption="$t('global.commons.billing')"
                    role="heading"
                    aria-level="3"
                    :aria-label="$t('global.commons.billing')"
                  />

                  <s-shop-billing-address-form
                    class="receipt-billing"
                    :key="basket.id"
                    v-model="billing"
                    :dark="!light_checkout"
                    :receiver-info="receiver_info"
                    :business-vat-available="!!bill?.business_tax"
                    :business-vat-result="checkout_config_busy || config_save_error ? null : bill?.business_tax"
                    :business-vat-checking="checkout_config_busy"
                    :saved-billing="basket.billing"
                    :force-show-form="billing_required"
                    :require-address="billing_required"
                    @change="setBasketConfig"
                  ></s-shop-billing-address-form>
                  <div v-if="config_save_error && business_vat_unsaved" class="mt-3 text-start" role="alert">
                    <Info class="me-1" :size="17" aria-hidden="true" />
                    {{ $t('basket_page.business_vat.save_failed') }}
                    <v-btn class="ms-1" variant="text" @click="setBasketConfig">
                      {{ $t('basket_page.business_vat.retry_save') }}
                    </v-btn>
                  </div>
                </div>

                <!-- ============== Custom Checkout Form ============== -->

                <s-order-checkout-form
                  v-model="form"
                  :country="receiver_info?.country?receiver_info.country:billing?.country"
                  class="my-5"
                  @changed="setBasketConfig"
                  :key="'socf-' + basket?.id /*Force update*/"
                ></s-order-checkout-form>

                <!-- ============== User messages (by server) ============== -->

                <div
                  v-if="bill?.user_messages?.length"
                  class="receipt-messages border-between-vertical"
                  role="status"
                >
                  <div
                    v-for="(msg, i) in bill.user_messages"
                    :key="i"
                    class="py-2"
                  >
                    <TriangleAlert class="me-1 text-warning" :size="17" aria-hidden="true" />
                    <span v-html="msg"></span>
                  </div>
                </div>

                <!-- ********************************** Payment ********************************** -->

                <div
                  v-intersect="
                    (isIntersecting, entries, observer) => {
                      intersect_payment_btn = isIntersecting;
                    }
                  "
                  class="d-flex"
                  style="min-height: 78px"
                >
                  <div class="widget-buttons">
                    <!-- Payment button (Online & COD) -->
                    <v-btn
                      v-if="canPayAndComplete && !is_service_need_pricing"
                      :class="{
                        's--shop-basket-buy-button slideInUp':
                          !intersect_payment_btn,
                        'is-mobile': isMobile,
                        '-up': bottom_nav_show,
                      }"
                      class="select-address-button text-white"
                      color="var(--receipt-action)"
                      variant="elevated"
                      rounded
                      :disabled="!can_pay || busy_bill || refreshing_price || enter_guest_email_error || guest_service_save_failed || checkout_config_busy || business_vat_unsaved"
                      @click.stop="goToPaymentBasket(null)"
                    >
                      <span
                        v-if="!$vuetify.display.xs"
                        class="me-4"
                        style="min-width: 28px"
                      >
                      </span>
                      <CreditCard class="me-2" :size="18" aria-hidden="true" />
                      {{ $t("basket_page.pay_and_complete_action") }}

                      <u-price
                        v-if="pay_now > 0 && !intersect_payment_btn"
                        :amount="pay_now"
                        :currency="basket.currency"
                        class="ms-3 ps-3 border-start"
                      ></u-price>

                      <span
                        v-if="!$vuetify.display.xs || busy_save || busy_bill"
                        class="ms-4"
                        style="min-width: 28px"
                      >
                        <v-fab-transition>
                          <v-progress-circular
                            v-if="busy_save || busy_bill"
                            indeterminate
                            size="24"
                          ></v-progress-circular>
                        </v-fab-transition>
                      </span>
                      <small v-if="enter_guest_email_error" class="ms-1">
                        <TriangleAlert :size="15" aria-hidden="true" />
                        {{$t('global.commons.enter_email')}}!</small>
                    </v-btn>

                    <!-- Checkout without payment (Service) -->

                    <v-btn
                      v-if="canPayAndComplete && is_service_need_pricing"
                      :class="{
                        's--shop-basket-buy-button slideInUp':
                          !intersect_payment_btn,
                        'is-mobile': isMobile,
                        '-up': bottom_nav_show,
                      }"
                      :loading="busy_submit"
                      class="select-address-button text-white"
                      color="var(--receipt-action)"
                      variant="elevated"
                      rounded
                      :disabled="!can_pay || busy_bill || refreshing_price || enter_guest_email_error || guest_service_save_failed || checkout_config_busy || business_vat_unsaved"
                      @click.stop="submitServiceOrder()"
                    >
                      <CircleCheck class="me-2" :size="18" aria-hidden="true" />
                      {{ $t("basket_page.pre_confirm_service") }}

                      <u-price
                        v-if="final_price > 0 && !intersect_payment_btn"
                        :amount="final_price"
                        :currency="basket.currency"
                        class="ms-3 ps-3 border-start"
                      ></u-price>


                      <small v-if="enter_guest_email_error" class="ms-1">
                        <TriangleAlert :size="15" aria-hidden="true" />
                        {{$t('global.commons.enter_email')}}!</small>
                    </v-btn>
                  </div>
                </div>
                <span v-if="can_pay_cod" class="mx-1 small d-flex align-center"
                  ><CircleCheck class="me-1" :size="15" aria-hidden="true" />
                  {{ $t(bill?.cod_deposit?.amount > 0
                    ? "global.payment_form.cod_advance.title"
                    : "basket_page.can_pay_cod_message") }}</span
                >

                <!-- ******************************************************************************************** -->

                <template v-if="canPayAndComplete && !isService">
                  <u-payment-stripe-split
                    :basket="basket"
                    :country-code="receiver_info?.country"
                    :dark="!light_checkout"
                  ></u-payment-stripe-split>
                </template>
              </div>
            </v-sheet>
          </v-col>
        </v-row>
      </v-container>

      <div v-else-if="!busy_shop" class="cart-empty">
        <img
          width="72" height="72" alt=""
          src="@selldone/components-vue/assets/icons/baskets.svg"
        />
        <h2>{{ $t("basket_page.basket_empty") }}</h2>
        <v-btn :to="{ name: storefrontRoutes.SHOP_PAGE }" variant="tonal" rounded="lg" class="tnt">
          {{ $t("basket_page.browse_products") }}
        </v-btn>
      </div>

      <div v-if="busy_shop" class="busy-overlay">
        <div class="text-h4 font-weight-thin">
          <v-icon class="me-2" size="large">hourglass_empty</v-icon>

          {{ $t("global.commons.waiting") }}...
        </div>
      </div>
    </v-card>

    <!-- █████████████████████ Dialog > Map █████████████████████ -->

    <v-dialog
      v-if="has_delivery"
      v-model="map_dialog"
      :content-class="no_map ? 'bg-gray' : 'bg-map'"
      fullscreen
      :scrim="false"
      transition="dialog-bottom-transition"
    >
      <!-- Shop Configuration ➡ Map enabled / disabled -->
      <u-map-view
        v-if="dialog_pre"
        v-model="basket.receiver_info"
        v-model:center="center"
        :address-type="$t('global.receiver_info.map.address_type')"
        :availableCountries="
          $shop.countries?.length ? $shop.countries : undefined
        "
        :color="ThemeColorDark"
        :confirm-text="$t('global.receiver_info.map.confirm')"
        :delay-load="1000"
        :hide="!map_dialog"
        :noMap="no_map"
        :receptor-type="$t('global.receiver_info.map.receptor_type')"
        :startup-mode="startup_mode_map_dialog"
        :title="$t('global.receiver_info.map.title')"
        :zoom="17"
        can-select-address
        has-address-book
        has-bottom-bar
        has-top-bar
        style="width: 100%; height: 100%"
        @clickSetLocation="onClickSetLocation"
        @close="map_dialog = false"
      />
    </v-dialog>
  </div>
</template>

<script lang="ts">
import {
  BadgeCheck, Ban, ChevronDown, CircleCheck, CreditCard, Gift, Info, LogIn,
  Mail, MapPin, Package, Plus, ReceiptText, ShieldAlert, Ticket, TriangleAlert,
} from "@lucide/vue";
import NotificationService from "@selldone/components-vue/plugins/notification/NotificationService.ts";

import SShopBasketItems from "@selldone/components-vue/storefront/order/basket/SShopBasketItems.vue";
import { ShopTransportations } from "@selldone/core-js/enums/logistic/ShopTransportations";
import SDiscountCodeInput from "@selldone/components-vue/storefront/discount-code/input/SDiscountCodeInput.vue";
import { GtagEcommerce } from "@selldone/components-vue/plugins/gtag/GtagEcommerce";
import SStorefrontCouponsList from "@selldone/components-vue/storefront/coupon/list/SStorefrontCouponsList.vue";
import { ProductType } from "@selldone/core-js/enums/product/ProductType";
import SStorefrontLotteryPrizesList from "@selldone/components-vue/storefront/lottery/prizes-list/SStorefrontLotteryPrizesList.vue";
import VariantItemMini from "@selldone/components-vue/storefront/product/variant/VariantItemMini.vue";
import SShopCustomerReceiverInfoWidget from "@selldone/components-vue/storefront/order/delivery/SShopCustomerReceiverInfoWidget.vue";
import { ShopOptionsHelper } from "@selldone/core-js/helper/shop/ShopOptionsHelper";
import UTextValueDashed from "@selldone/components-vue/ui/text/value-dashed/UTextValueDashed.vue";
import { StorefrontLocalStorages } from "@selldone/core-js/helper/local-storage/StorefrontLocalStorages";
import SShopShareOrderButton from "@selldone/components-vue/storefront/order/share-order/SShopShareOrderButton.vue";
import SShopBillingAddressForm from "@selldone/components-vue/storefront/order/billing/SShopBillingAddressForm.vue";
import BillingPeriod from "@selldone/core-js/enums/subscription/BillingPeriod";
import SShopConnectShippingOptions from "@selldone/components-vue/storefront/order/shipping/connect/SShopConnectShippingOptions.vue";
import { ETA } from "@selldone/core-js/enums/logistic/ETA";
import { ShadeColor } from "@selldone/core-js/helper/color/ColorGenerator";
import { throttle } from "lodash-es";
import UPaymentStripeSplit from "@selldone/components-vue/ui/payment/stripe/split/UPaymentStripeSplit.vue";
import { BasketHelper } from "@selldone/core-js/helper/shop/BasketHelper";
import { MapHelper } from "@selldone/core-js/helper/map/MapHelper";
import SOrderShippingVendorsOptions from "@selldone/components-vue/storefront/order/shipping/vendor/SOrderShippingVendorsOptions.vue";
import SOrderShippingStoresOptions from "@selldone/components-vue/storefront/order/shipping/store/SOrderShippingStoresOptions.vue";
import SOrderShippingPackageItems from "@selldone/components-vue/storefront/order/shipping/SOrderShippingPackageItems.vue";
import ULoadingEllipsis from "@selldone/components-vue/ui/loading/ellipsis/ULoadingEllipsis.vue";
import { Basket, Order } from "@selldone/core-js/models";
import SServiceDepositPolicy from "@selldone/components-vue/storefront/payment/SServiceDepositPolicy.vue";
import TemplateMixin from "@selldone/components-vue/mixin/template/TemplateMixin.ts";
import UMapView from "@selldone/components-vue/ui/map/view/UMapView.vue";
import CurrencyMixin from "@selldone/components-vue/mixin/currency/CurrencyMixin.ts";
import ProductMixin from "@selldone/components-vue/mixin/product/ProductMixin.ts";
import MapMixin from "@selldone/components-vue/mixin/map/MapMixin.ts";
import AuthMixin from "@selldone/components-vue/mixin/auth/AuthMixin.ts";
import ClubMixin from "@selldone/components-vue/mixin/club/ClubMixin.ts";
import DateMixin from "@selldone/components-vue/mixin/date/DateMixin.ts";
import SOrderCheckoutForm from "@selldone/components-vue/storefront/order/checkout/SOrderCheckoutForm.vue";
import UButtonWhatsapp from "@selldone/components-vue/ui/button/whatsapp/UButtonWhatsapp.vue";
import SCartRemovedItems from "./SCartRemovedItems.vue";

export default {
  name: "StorefrontPageBasketCart",
  mixins: [
    TemplateMixin,
    CurrencyMixin,
    ProductMixin,
    MapMixin,
    AuthMixin,
    ClubMixin,
    DateMixin,
  ],

  components: {
    SServiceDepositPolicy,
    BadgeCheck, Ban, CircleCheck, CreditCard, Gift, Info, LogIn,
    Mail, MapPin, Package, Plus, ShieldAlert, TriangleAlert,
    ChevronDown,
    ReceiptText,
    Ticket,
    UButtonWhatsapp,
    SOrderCheckoutForm,
    UMapView,
    ULoadingEllipsis,
    SOrderShippingStoresOptions,
    SOrderShippingPackageItems,
    SOrderShippingVendorsOptions,
    UPaymentStripeSplit,

    SShopConnectShippingOptions,
    SShopBillingAddressForm,
    SShopShareOrderButton,

    UTextValueDashed,
    SShopCustomerReceiverInfoWidget,
    VariantItemMini,
    SStorefrontLotteryPrizesList,
    SStorefrontCouponsList,
    SDiscountCodeInput,
    SShopBasketItems,
    SCartRemovedItems,
  },

  inject: ["$shop"],
  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Props
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  props: {},
  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Data
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  data: () => ({
    ETA: ETA,

    types: ProductType,
    type: ProductType.PHYSICAL.code,

    center: null, //{ lat: 40.943397271692135, lng: -73.83711692458752 },

    map_dialog: false,
    dialog_pre: false,

    delivery_info: {} as Partial<Order.IDeliveryInfo>,

    startup_mode_map_dialog: "default",
    switch_store_to_delivery: false,

    //-------------- Lottery Prize ---------------
    lottery_win_selected_variant: null,

    show_package_info: false,

    //-------------- Billing Info -------------
    busy_bill: false,

    same_billing: true,

    billing: null,

    busy_save: false,
    pending_config_save: false,
    config_save_error: false,
    config_version: 0,
    setBasketConfigThrottle: null as ReturnType<typeof throttle<() => void>> | null,

    guest_email: null,
    guest_name: "",
    guest_phone: "",

    form: null,
    //-------------- Billing Info -------------

    refreshing_price: false,

    //-------------- Service -------------
    busy_submit: false,

    //-------------- Dynamic buttons -------------
    intersect_location_btn: false,
    intersect_payment_btn: false,
  }),
  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Computed
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  computed: {
    storefrontRoutes() {
      return window.$storefront.routes;
    },
    receiver_info() {
      return this.basket?.receiver_info;
    },
    theme() {
      return this.$shop.theme;
    },
    busy_shop() {
      return this.$store.getters.getBusyShop;
    },

    isSubscription() {
      return this.type === ProductType.SUBSCRIPTION.code;
    },

    checkout() {
      return ShopOptionsHelper.GetCheckout(this.$shop);
    },
    no_map() {
      return !ShopOptionsHelper.HasMap(this.$shop);
    },

    size_unit() {
      return ShopOptionsHelper.GetSizeUnit(this.$shop);
    },

    mass_unit() {
      return ShopOptionsHelper.GetMassUnit(this.$shop);
    },

    bottom_nav_show() {
      return this.$store.getters.getBottomNavShow;
    },

    light_checkout() {
      return this.$shop.theme?.light_checkout;
    },
    //-------------- Lottery Prize ---------------
    prize() {
      if (!this.basket) return null;
      return this.basket.lottery;
    },

    //-------------- Discount Code ---------------
    discount_code() {
      return this.basket.discount_code;
    },

    basket() {
      return this.getBasket(this.type) as Basket;
    },

    bill() {
      return this.basket
        ? (this.basket.bill as Basket.ICalculatedBill & {
            business_tax?: { status: string; reverse_charge: boolean } | null;
            vendor_service_guest_contact?: boolean;
            service_deposit?: {
              amount?: number; remaining?: number; currency?: string; gateways: string[]; separate?: boolean;
              deposit_amount?: number; cancel_refund?: number; no_show_refund?: number;
            };
          })
        : null;
    },
    billing_required() {
      return !!this.bill?.required_values?.includes("billing.address");
    },

    deposit_unavailable() {
      const quote = this.bill?.service_deposit;
      return !!quote && (quote.separate || !quote.gateways?.length || (quote.amount ?? 0) <= 0);
    },
    can_pay() {
      return this.bill?.can_pay && !this.deposit_unavailable;
    },
    checkout_config_busy() {
      return this.busy_save || this.pending_config_save;
    },
    business_vat_unsaved() {
      const saved = this.basket?.billing;
      if (!this.bill?.business_tax || !(this.billing?.verify_eu_vat || saved?.verify_eu_vat)) return false;

      return ["custom", "business", "country", "tax_id", "name", "address", "city", "postal", "verify_eu_vat"].some(
        (key) => (this.billing?.[key] ?? null) !== (saved?.[key] ?? null),
      );
    },

    isPhysical() {
      return this.type === ProductType.PHYSICAL.code;
    },
    isVirtual() {
      return this.type === ProductType.VIRTUAL.code;
    },
    isFile() {
      return this.type === ProductType.FILE.code;
    },
    isService() {
      return this.type === ProductType.SERVICE.code;
    },
    is_service_need_pricing() {
      /**
       * It needs pricing by the seller after checkout.
       */
      return BasketHelper.IsServiceAndNeedPricing(this.basket);
    },

    wallet() {
      return this.bill.wallet;
    },

    net_price() {
      return this.bill.price - (this.bill.tax_included ? this.bill.tax : 0);
    },

    final_price() {
      return this.bill && this.bill.sum;
    },
    pay_now() {
      return this.deposit_unavailable ? this.final_price : this.bill?.service_deposit?.amount ?? this.final_price;
    },
    payment_caption() {
      return this.bill?.service_deposit && !this.deposit_unavailable
        ? "global.payment_form.cod_advance.online_now"
        : "basket_page.final_price";
    },

    filtered_types() {
      return Object.values(ProductType).filter(
        (type) => type.enable && (type.code === this.type || this.getCount(type.code) > 0),
      );
    },

    raw_items_price() {
      return this.bill.items_price;
    },

    //-------------- Coupon ---------------
    coupon() {
      return this.basket.coupon;
    },
    discount_code_amount() {
      return this.bill ? this.bill.discount_code : 0;
    },

    customer_club_discount() {
      return this.bill ? this.bill.club : 0;
    },

    coupon_discount() {
      return this.bill ? this.bill.coupon : 0;
    },

    prize_discount() {
      return this.bill ? this.bill.lottery : 0;
    },

    /**
     * It determines delivery and product type support COD or not!
     */
    deliverySupportCOD() {
      return !this.bill?.service_deposit && this.bill?.can_cod;
    },

    can_pay_cod() {
      return (
        this.deliverySupportCOD &&
        this.bill?.cod_deposit?.available !== false &&
        this.$shop.gateways?.some(
          (gateway) => gateway.enable && gateway.currency === this.basket.currency && gateway.cod,
        )
      );
    },

    shipping_cost() {
      return this.bill ? this.bill.delivery_price : 0;
    },
    other_package_count() {
      return (this.store_shipping_options?.length ?? 0)
        + (this.vendor_shipping_options?.length ?? 0)
        + (this.connect_shipping_options?.length ?? 0);
    },
    extra_shipping_counts() {
      // Number of shops drop shop (Main sellers)
      return this.bill && this.bill.extra_shipping_counts;
    },

    items() {
      if (!this.basket || !this.basket.items) return [];
      return this.basket.items;
    },

    max_lead_time() {
      if (!this.basket) return 0;
      let max_lead = 0;
      this.basket.items.forEach((item) => {
        let lead = this.leadProduct(
          item.product,
          item.variant,
          item.vendor_product,
        );
        if (lead) max_lead = Math.max(max_lead, lead);
      });

      return max_lead;
    },

    total_price() {
      return this.bill ? this.bill.items_price : 0;
    },

    total_price_after_offer() {
      return this.total_price - this.total_offers_amount;
    },

    total_price_with_delivery() {
      let total = this.total_price_after_offer;
      if (this.shipping_cost > 0) total += this.shipping_cost;
      return total;
    },
    total_price_with_delivery_and_discount() {
      return this.total_price_with_delivery - this.discount_code_amount;
    },

    total_items_discount() {
      return this.bill ? this.bill.items_discount : 0;
    },

    cross_selling_discount() {
      return this.bill ? this.bill.cross_selling_discount : 0;
    },

    total_offers_amount() {
      return this.bill ? this.bill.offer : 0;
    },

    basketTypeCanCOD() {
      return this.type === ProductType.PHYSICAL.code;
    },

    canPayAndComplete() {
      if (this.isPhysical || this.isService || this.isSubscription) {
        if (!this.has_delivery) return true; // Seller select do not ask for shipping address.

        return (
          this.receiver_info &&
          this.receiver_info.address &&
          this.receiver_info.phone &&
          this.is_valid_location
        );
      } else if (this.isVirtual) {
        return true;
      } else if (this.isFile) {
        return true;
      }

      return false;
    },

    hasErrorInReceiverInfo() {
      if (this.isPhysical && this.has_delivery) {
        return (
          this.receiver_info &&
          this.receiver_info.address &&
          (!this.receiver_info.phone || !this.is_valid_location)
        );
      }
      return false;
    },

    has_delivery() {
      return ShopOptionsHelper.AskShippingAddress(this.$shop, this.type) ||
        (this.isPhysical && this.extra_shipping_counts > 0);
    },

    showCustomDeliveryTimeButton() {
      return (
        this.has_delivery &&
        this.receiver_info &&
        this.receiver_info.address &&
        this.is_valid_location
      );
    },

    error_message_payment() {
      if (this.isPhysical && this.has_delivery) {
        if (this.receiver_info) {
          if (!this.receiver_info.address)
            return this.$t("basket_page.errors.no_address");
          if (!this.receiver_info.phone)
            return this.$t("basket_page.errors.no_phone");
        }
      }

      return null;
    },

    is_valid_location() {
      if (this.no_map) return !!this.receiver_info?.address;
      const location = this.receiver_info?.location;
      return MapHelper.HasCoordinates(location?.lng, location?.lat);
    },

    // ---------- Lottery --------
    prize_available_variants() {
      if (!this.prize || !this.prize || !this.prize.product) return [];
      return this.prize.variant
        ? [this.prize.variant]
        : this.prize.product.product_variants;
    },

    club() {
      return this.getClub();
    },

    // ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅ Address Button (SHipping or Billing) ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅

    vendor_shipping_options() {
      return this.bill?.vendor_shipping_options;
    },
    store_shipping_options() {
      return this.bill?.store_shipping_options;
    },
    connect_shipping_options() {
      return this.bill?.connect_shipping_options;
    },
    /**
     * Check here all shipping methods are pickup!?
     */
    all_is_pickup() {
      if (this.connect_shipping_options?.length || this.extra_shipping_counts) return false;
      const hasStore = !!this.store_shipping_options?.length;
      const vendors = this.vendor_shipping_options ?? [];
      const pickup = ShopTransportations.Pickup.code;
      if (hasStore && this.delivery_info?.type !== pickup) return false;
      const selections = Object.values(this.delivery_info?.vendor_shippings ?? {});
      return (hasStore || vendors.length > 0) && vendors.every((option) =>
        selections.some((selection) => selection?.vendor_id === option.vendor_id && selection?.type === pickup),
      );
    },

    // ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅ 🎗️ Subscription ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅
    subscription_prices() {
      return this.items.map((item) => item.subscription_price);
    },
    subscription_period() {
      return (
        this.subscription_prices.length && this.subscription_prices[0].period
      );
    },
    subscription_period_obj() {
      return (
        this.subscription_period && BillingPeriod[this.subscription_period]
      );
    },

    // ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅ Checkout Flow ▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅
    user() {
      return this.USER();
    },
    has_guest_payment() {
      return ShopOptionsHelper.HasGuestPayment(this.$shop);
    },
    show_guest_service_contact() {
      return !this.user && this.has_guest_payment && this.isService && !this.has_delivery
        && !this.receiver_info?.address && this.bill?.vendor_service_guest_contact === true;
    },
    guest_service_save_failed() {
      return this.isService && !this.user && this.has_guest_payment && this.config_save_error;
    },
    enter_guest_email_error() {
      return !this.user && this.has_guest_payment && !this.guest_email?.trim();
    }
  },

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Watch
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */

  watch: {
    map_dialog(val) {
      this.$store.commit("setForceHideNavigation", val);
    },

    prize(prize) {
      this.lottery_win_selected_variant =
        prize &&
        this.prize_available_variants &&
        this.prize_available_variants.length
          ? this.prize_available_variants[0]
          : null;
    },

    "$route.params"(params) {
      const { busy_save, setBasketConfigThrottle } = this;
      const version = this.config_version + 1;
      setBasketConfigThrottle?.cancel();
      this.resetToDefault(); // 🞇 Reset to default
      this.busy_save = busy_save;
      this.setBasketConfigThrottle = setBasketConfigThrottle;
      this.config_version = version;
      this.type = params.type;
    },

    //------------- Customer previous auto save -----------

    basket(basket) {
      //  console.log("Debug basket",'Change basket!',basket)
      this.loadFromBasket();
    },
  },
  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Component Lifecycle Section
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  created() {
    //  console.log("Debug basket",'Create basket page.')
    this.setBasketConfigThrottle = throttle(this.saveBasketConfig, 3000);
    this.center = this.$store.getters.getInitialLocation;

    this.type = this.$route.params.type;

    this.setPageTitle("Open cart"); // Set Page Title!

    GtagEcommerce.MeasuringCheckoutSteps(this.basket, 0, "");

    this.loadFromBasket();
  },
  mounted() {
    if (
      ShopOptionsHelper.HasMap(this.$shop) &&
      (!this.basket ||
        !this.basket.receiver_info ||
        !this.basket.receiver_info.location)
    )
      try {
        navigator.geolocation.getCurrentPosition((position, error) => {
          if (error) {
            console.error("Get current location", error);
            return;
          }

          if (this.basket?.receiver_info?.location) return; // Prevent lagged update location bug!
          //const userCoordinates = [position.coords.longitude, position.coords.latitude];
          this.center = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
        });
      } catch (e) {
        console.error(e);
      }
  },
  beforeUnmount() {
    this.setBasketConfigThrottle?.cancel();
    this.pending_config_save = false;
    this.config_version++;
  },

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   *  🔷 Methods Section
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  methods: {
    ShadeColor,
    selectLottery(lottery) {
      // console.log("---selectLottery---", lottery);
      this.basket.lottery = lottery;
      this.$store.dispatch("setBasket", this.basket);
    },

    selectCoupon(coupon) {
      // console.log("---selectCoupon---", coupon);
      this.basket.coupon = coupon;
      this.$store.dispatch("setBasket", this.basket);
    },
    selectDiscountCode(discount_code) {
      // console.log("---selectDiscountCode---", discount_code);
      this.basket.discount_code = discount_code;
      this.$store.dispatch("setBasket", this.basket);
    },

    loadFromBasket() {
      if (!this.basket) return;

      //  console.log("watch ===> basket : Load saved values");

      // Prevent critical values be null:
      if (
        !this.basket.delivery_info ||
        Array.isArray(this.basket.delivery_info)
      )
        this.basket.delivery_info = {};
      if (
        !this.basket.receiver_info ||
        Array.isArray(this.basket.receiver_info)
      )
        this.basket.receiver_info = {};
      if (!this.basket.billing || Array.isArray(this.basket.billing))
        this.basket.billing = {};

      // this.receiver_info = Object.assign({}, this.basket.receiver_info); // Local Clone

      this.delivery_info = Object.assign({}, this.basket.delivery_info); // Local Clone

      this.billing = this.basket.billing;

      // Set map center:
      if (this.basket.delivery_info && this.basket.receiver_info.location) {
        //console.log("load-center-map", this.basket.receiver_info.location);
        this.center = {
          lat: this.basket.receiver_info.location.lat,
          lng: this.basket.receiver_info.location.lng,
        };
      }

      this.form = Object.assign({}, this.basket.form);

      this.guest_email=this.basket.guest_email;
      this.guest_name = this.receiver_info?.name ?? "";
      this.guest_phone = this.receiver_info?.phone ?? "";


      if (!this.bill) {
        // Fetch if not loaded!
        this.fetchBill();
      }
    },
    //---------------------------- Get Calculated Bill --------------------
    fetchBill() {
      // console.log("watch ===> basket : fetchBill");

      this.busy_bill = true;
      const configVersion = this.config_version;
      const basketId = this.basket.id;
      const shopName = this.$shop.name;
      const current = () => configVersion === this.config_version && basketId === this.basket?.id && shopName === this.$shop.name;

      axios
        .get(window.XAPI.GET_BASKET_BILL(shopName, this.type))
        .then(({ data }) => {
          if (!current() || this.checkout_config_busy) return;
          if (!data.error) {
            if (data.items) this.basket.items = data.items; // The address set items aside or brought them back.
            this.setBasketBill(this.basket, data.bill);
          } else {
            NotificationService.showErrorAlert(null, data.error_msg);
          }
        })
        .catch((error) => {
          if (current()) NotificationService.showLaravelError(error);
        })
        .finally(() => {
          if (basketId === this.basket?.id && shopName === this.$shop.name) this.busy_bill = false;
        });
    },
    //---------------------------- Update customer info set --------------------

    saveGuestContact() {
      if (!this.show_guest_service_contact) return;
      const name = this.guest_name.trim();
      const phone = this.guest_phone.trim();
      if (name === (this.receiver_info?.name ?? "") && phone === (this.receiver_info?.phone ?? "")) return;
      this.basket.receiver_info = { ...this.receiver_info, name: name || null, phone: phone || null };
      this.setBasketConfig();
    },

    setBasketConfig() {
      this.config_version++;
      this.pending_config_save = true;
      this.setBasketConfigThrottle?.();
    },

    async saveBasketConfig() {
      if (this.busy_save || !this.pending_config_save || !this.basket) return;

      this.pending_config_save = false;
      this.config_save_error = false;
      this.busy_save = true;
      const version = this.config_version;
      const basketId = this.basket.id;
      const shopName = this.$shop.name;
      const current = () => version === this.config_version && basketId === this.basket?.id && shopName === this.$shop.name;

      try {
        const { data } = await axios.put(
          window.XAPI.PUT_SET_BASKET_CONFIG(shopName, basketId),
          {
            receiver_info: this.receiver_info,
            delivery_info: this.delivery_info,
            billing: this.billing,
            form: this.form,
            guest_email: this.guest_email,
          },
        );
        if (!current()) return;

        if (data.error) {
          this.config_save_error = true;
          NotificationService.showErrorAlert(null, data.error_msg);
          return;
        }

        this.basket.receiver_info = data.receiver_info;
        this.basket.delivery_info = data.delivery_info;
        this.delivery_info = { ...data.delivery_info };
        this.basket.billing = this.isObject(data.billing) ? data.billing : {};
        this.basket.form = data.form;
        this.basket.guest_email = data.guest_email;
        if (data.items) this.basket.items = data.items; // The address set items aside or brought them back.
        this.setBasketBill(this.basket, data.bill);
      } catch (error) {
        if (!current()) return;
        this.config_save_error = true;
        NotificationService.showLaravelError(error);
      } finally {
        this.busy_save = false;
        if (this.pending_config_save) this.setBasketConfigThrottle?.();
      }
    },

    getCount(type) {
      let basket = this.getBasket(type);
      return basket && basket.items ? basket.items.length : 0;
    },

    getShopTransportationObject(type) {
      return ShopTransportations[type];
    },

    onClickSetLocation(info) {
      if (!info.phone) info.phone = this.USER() ? this.USER().phone : null; // Autofill phone!

      if (this.switch_store_to_delivery) {
        this.delivery_info.type = null;
        delete this.delivery_info.pickup_address;
      }
      this.basket.receiver_info = info;
      this.map_dialog = false;

      this.setBasketConfig();

      GtagEcommerce.MeasuringCheckoutSteps(this.basket, 1, "");
    },

    openShippingAddress(switchStoreToDelivery = false) {
      this.startup_mode_map_dialog = "default";
      this.showMap(switchStoreToDelivery === true);
    },
    showMap(switchStoreToDelivery = false) {
      this.switch_store_to_delivery = switchStoreToDelivery;
      this.dialog_pre = false;
      this.$nextTick(() => {
        this.dialog_pre = true;
        this.$nextTick(() => {
          this.map_dialog = true;
        });
      });
    },

    //―――――――――――――――――――――― Final Step > Go to payment (Physical, Virtual, File) ――――――――――――――――――――

    goToPaymentBasket(gateway) {
      if (this.deposit_unavailable || this.checkout_config_busy || this.business_vat_unsaved || this.guest_service_save_failed) return;
      //―――――― 🎗️ Subscription ――――――
      // The payment process for subscription is different! We send permitted gateways from the backend.
      if (this.isSubscription) {
        if (!this.USER()) {
          // Force to log in for subscription.
          this.NeedLogin();
          return;
        }

        // Get list of gateways from subscription_price:
        const gateway_codes = this.items
          .map((item) => item.subscription_price?.gateway_code)
          .filter((g) => !!g)
          .unique();

        //  console.log('gateway_codes,',gateway_codes)

        this.ShowPaymentDialogSubscription(
          this.basket.currency,
          this.basket,
          this.bill,
          gateway_codes,
          /*Used for in site payment flow & free orders!*/
          (data) => {
            if (!this._isDestroyed)
              this.goToOrderInfo(this.type, data.target_id);
          },
        );
        return;
      }

      if (
        !this.USER() &&
        !ShopOptionsHelper.HasGuestPayment(this.getShop()) /*🥶 Guest*/
      ) {
        this.NeedLogin();
        return;
      }

      console.log(
        "🧨 goToPaymentBasket | Selected Gayteway: ",
        gateway,
        "Can COD: ",
        this.deliverySupportCOD,
      );
      this.ShowPaymentDialogBasket(
        this.basket.code /*🥶 Guest*/,
        this.basket,
        this.type,
        this.bill,
        this.lottery_win_selected_variant
          ? this.lottery_win_selected_variant.id
          : null,
        gateway,
        this.deliverySupportCOD,
        /*Used for in site payment flow & free orders!*/
        (data) => {
          if (!this._isDestroyed) this.goToOrderInfo(this.type, data.target_id);
        },
      );

      GtagEcommerce.MeasuringCheckoutSteps(this.basket, 2, gateway);
    },
    //―――――――――――――――――――――― Final Step > Submit service order (No payment here) (Service) ――――――――――――――――――――

    submitServiceOrder() {
      if (this.bill?.service_deposit || this.busy_submit || this.checkout_config_busy || this.business_vat_unsaved || this.guest_service_save_failed) return;
      if (!this.user && !this.has_guest_payment) {
        this.NeedLogin();
        return;
      }
      if (this.enter_guest_email_error) return;
      // The reservation reads the saved basket. A pending email edit is not part of the submit request.
      if (!this.user && this.guest_email.trim() !== this.basket.guest_email) {
        this.setBasketConfig();
        return;
      }
      this.busy_submit = true;

      axios
        .post(
          window.XAPI.POST_SUBMIT_SERVICE_BASKET(this.$shop.name, this.type),
          {
            currency: this.GetUserSelectedCurrency().code,
            selected_variant_id: this.lottery_win_selected_variant
              ? this.lottery_win_selected_variant.id
              : null,

            code: this.basket.code /*🥶 Guest*/,
          },
        )
        .then(({ data }) => {
          if (!data.error) {
            // ▀▀▀▀▀▀▀▀▀ 🥶 Guest ▀▀▀▀▀▀▀▀▀
            if (!this.USER()) {
              // Save array of guest codes in local storage:
              StorefrontLocalStorages.AddCurrentGuestCodeToHistory(
                this.type,
                data.basket_id,
                data.code,
              );
            }

            this.fetchBasketAndShop();
            NotificationService.showSuccessAlert(
              this.$t("global.commons.success"),
              this.$t("order_page.hero.review.title"),
            );
            this.$router.push({
              name: "MyServiceOrderInfoPage",
              params: { basket_id: data.basket_id },
            });
          } else {
            NotificationService.showErrorAlert(null, data.error_msg);
          }
        })
        .catch((error) => {
          NotificationService.showLaravelError(error);
        })
        .finally(() => {
          this.busy_submit = false;
        });
    },
  },
};
</script>

<style lang="scss" scoped>
.cart-page {
  min-height: 80vh;
  padding: clamp(12px, 2.4vw, 32px);
  color: rgb(var(--v-theme-on-surface));
  --cart-coupon-ink: #167762;
  --cart-coupon-tint: #e9f4ee;
  --cart-coupon-wash: #f5f6f7;
  &.v-theme--dark {
    --cart-coupon-ink: #79cbb8;
    --cart-coupon-tint: #29413a;
    --cart-coupon-wash: #2a2d31;
  }
}

.cart-header {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  h1 {
    margin: 0;
    font-size: clamp(1.45rem, 2.4vw, 1.875rem);
    font-weight: 680;
    line-height: 1.2;
    &:lang(en) { letter-spacing: -.035em; }
  }
}

.cart-types {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
  border-block-end: 1px solid rgba(var(--v-theme-on-surface), .14);
}
.cart-type {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  min-height: 44px;
  border-block-end: 2px solid transparent;
  color: rgba(var(--v-theme-on-surface), .75);
  font-size: .8125rem;
  font-weight: 550;
  text-decoration: none;
  &[aria-current="page"] { color: rgb(var(--v-theme-on-surface)); border-color: currentColor; font-weight: 650; }
  &:hover { background: rgba(var(--v-theme-on-surface), .05); }
}
.cart-type-count {
  padding-inline: 5px;
  border-radius: 5px;
  background: rgba(var(--v-theme-on-surface), .08);
  font-size: .75rem;
  font-variant-numeric: tabular-nums;
}
.cart-content { padding: clamp(16px, 2vw, 24px) 0 0; }
.cart-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.cart-coupons {
  min-inline-size: 0;
  max-inline-size: 100%;
  overflow: clip;
  border-radius: 12px;
  background: var(--cart-coupon-wash);
  summary {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 15px;
    min-height: 60px;
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker { display: none; }
  &[open] .cart-disclosure { transform: rotate(180deg); }
}
.cart-coupon-list {
  --background: var(--cart-coupon-wash);
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  max-inline-size: 100%;
  padding: 0 15px 12px;

  :deep(.-arrows) {
    inset-inline: 0;
    width: auto;
    padding-inline: 4px;
    z-index: 11;
  }
}
.cart-coupon-icon {
  flex: 0 0 36px;
  block-size: 36px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  background: var(--cart-coupon-tint);
  color: var(--cart-coupon-ink);
}
.cart-coupon-name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: .875rem;
  line-height: 1.4;
  font-weight: 650;
  small { display: block; font-size: .75rem; font-weight: 400; color: rgba(var(--v-theme-on-surface), .74); }
}
.cart-coupon-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 9px;
  border: 1px solid rgba(var(--v-theme-on-surface), .17);
  border-radius: 7px;
  background: rgb(var(--v-theme-surface));
  font-size: .75rem;
  font-weight: 600;
  line-height: 1.35;

  svg { flex: none; }
}
.cart-type:focus-visible, .cart-coupons summary:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.cart-share { align-self: flex-start; }
.cart-empty {
  display: grid;
  justify-items: center;
  align-content: center;
  min-height: 48vh;
  gap: 16px;
  text-align: center;
  h2 { margin: 0; font-size: 1.25rem; font-weight: 600; }
}

.receipt {
  min-inline-size: 0;
  position: relative;

  .receipt-bg {
    --receipt-paper: #fcfcfc;
    --receipt-ink: #222525;
    --receipt-muted: #566163;
    --receipt-line: #d4dad7;
    --receipt-border: #b7c8bf;
    --receipt-inset: #eff3f0;
    --receipt-mint: #1d6f59;
    --receipt-action: #117d67;
    --receiver-map-height: clamp(110px, 13vw, 156px);
    border: 1px solid var(--receipt-border);
    border-radius: 16px;
    inline-size: 100%;

    &.success { border-color: color-mix(in srgb, var(--receipt-mint) 25%, var(--receipt-border)); }
    &.error { border-color: rgb(var(--v-theme-error)); }
  }

  &.dark .receipt-bg {
    --receipt-paper: var(--color-bg-1);
    --receipt-ink: #fffafd;
    --receipt-muted: #d1c6d1;
    --receipt-line: color-mix(in srgb, var(--receipt-paper), #fff 26%);
    --receipt-border: color-mix(in srgb, var(--receipt-paper), #a4baa8 64%);
    --receipt-inset: color-mix(in srgb, var(--receipt-paper), #fff 9%);
    --receipt-mint: #8bd5bc;
  }

  .receipt-container {
    padding: 18px clamp(13px, 1.5vw, 17px);
    text-align: start;
    overflow-wrap: anywhere;
    border-radius: inherit;
    background: var(--receipt-paper);
    color: var(--receipt-ink);
    font-size: 13px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
    .lucide { flex-shrink: 0; stroke-width: 1.75; vertical-align: middle; }
  }

  &.dark .receipt-container {
    background: linear-gradient(160deg, var(--color-bg-1), var(--color-bg-2));
  }

  .receipt-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-block-end: 13px;

    h2 {
      margin: 0;
      font-size: 19px;
      font-weight: 620;
      line-height: 1.3;
      &:lang(en) { letter-spacing: -.03em; }
    }

    svg { flex: 0 0 auto; color: var(--receipt-muted); }
  }

  :deep(.spacer-line) {
    display: block;
    margin-inline: auto;
    inline-size: 88%;
    text-align: center;
    line-height: 1.3;
    background: linear-gradient(var(--receipt-line), var(--receipt-line)) center calc(50% - 2px) / 100% 1px no-repeat,
                linear-gradient(var(--receipt-line), var(--receipt-line)) center calc(50% + 2px) / 100% 1px no-repeat;

    &::before {
      content: attr(caption);
      display: inline-block;
      max-inline-size: 90%;
      padding: 1px 9px;
      border-radius: 4px;
      background: var(--receipt-muted);
      color: var(--receipt-paper);
      font-size: 12px;
      font-weight: 600;
    }
  }

  .data-row {
    min-inline-size: 0;
    margin-block: 5px;
    color: var(--receipt-muted);
    font-size: 12.5px;
    line-height: 1.45;

    p { margin: 0; }
    :deep(.s--value-dashed) { align-items: baseline; padding-block: 0; }
    :deep(.dashed-flex-space) {
      align-self: baseline;
      min-inline-size: 6px;
      height: 0;
      margin: 0 7px;
      border-block-end: 1px dotted var(--receipt-line);
      transform: translateY(-3px);
      opacity: 1;
    }
    :deep(.dashed-flex-space ~ *) {
      color: var(--receipt-ink);
      font-weight: 600;
      font-size: 13px;
    }
  }

  .text-success {
    color: var(--receipt-mint) !important;
  }

  .receipt-discount {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-block: 4px;
  }

  .receipt-reward {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 2px 9px;
    align-items: center;
    background: var(--receipt-inset);
    padding: 8px 10px;
    margin-block: 8px;
    border-radius: 9px;

    img, &__icon { grid-row: span 2; align-self: center; }
    &__icon { color: var(--receipt-muted); }
    &--club {
      display: flex;
      flex-wrap: wrap;
      column-gap: 8px;
      padding: 2px 0;
      background: transparent;
      .small { flex-basis: 100%; padding-inline-start: 32px; }
    }
    p { margin: 0; }
    .text-subtitle-2 { font-size: 13px !important; }
    .small { color: var(--receipt-muted); font-size: 12px; }
  }

  .total-price-after-discount {
    margin-block: 13px;
    text-align: center;

    .value { margin: 0; font-size: 13px; }
    :deep(.u--price) {
      font-size: clamp(24px, 2.2vw, 28px);
      line-height: 1.25;
      font-weight: 500;
      &:lang(en) { letter-spacing: -.035em; }
    }
  }

  // Keep the native currency placement while giving the fractional part the same reading size.
  .data-row, .total-price-after-discount {
    :deep(.u--price__value > .small) {
      font-size: 1em !important;
      font-weight: inherit;
    }
  }

  .receipt-inset {
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--receipt-inset);
  }

  .receipt-contact {
    flex: 1;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    .small { color: var(--receipt-muted); font-size: 12px; }
  }

  .receipt-messages { margin-block: 14px; font-size: 13px; }

  .receipt-notice {
    display: flex;
    align-items: baseline;
    gap: 7px;
    margin-block: 10px;
    padding: 10px 12px;
    border-radius: 9px;
    background: var(--receipt-inset);
    font-size: .875rem;
  }

  .select-address-button {
    min-height: 48px;
    margin: 10px 0;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: normal;
    text-transform: none;

    &:not(.s--shop-basket-buy-button) {
      width: 100%;
      height: auto;
      padding-block: 8px;
      border-radius: 10px;
      white-space: normal;
    }
  }
}

.busy-overlay {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background-color: rgba(var(--v-theme-surface), 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.s--shop-basket-buy-button {
  display: flex;
  align-items: center;
  justify-content: center;

  cursor: pointer;
  user-select: none;
  position: fixed !important;
  border-radius: 0 !important;
  margin: 0 !important;
  left: 0;
  bottom: 0;
  width: 100%;
  z-index: 80;
  color: white !important;
  font-size: 1rem;
  transition: all 0.35s linear;
  background: #2ab27b;
  min-height: 48px;

  p {
    padding: 10px;
  }

  &.is-mobile {
    p {
      font-size: 0.9rem;
      max-width: calc(100% - 80px);
    }
  }

  &:hover {
    opacity: 0.8;
  }

  &.-up {
    bottom: 92px;
    left: 8px;
    right: 8px;
    width: calc(100% - 16px);
    border-radius: 8px !important;
    border: 1px solid #249567;
    transition: all 0.35s;
  }
}
</style>

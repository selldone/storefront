const titles = {
  CheckQueue: "order_page.hero.review.title",
  OrderConfirm: "order_page.hero.confirmed.title",
  PreparingOrder: "order_page.hero.preparing.title",
  ToCustomer: "global.commons.completed",
  CustomerNoShow: "order_page.service.no_show",
  Canceled: "global.status.canceled",
  Rejected: "global.status.rejected",
};

/** A vendor step represents the entire order only when every service agrees. */
export function vendorServiceProgress(order) {
  if (order.reject || order.status === "Canceled") return null;
  const state = order.items?.find(item => item.vendor_service_state)?.vendor_service_state;
  if (!state || !titles[state]) return null;
  // The marketplace can finish the order before a vendor updates its own queue.
  if (order.delivery_state === "ToCustomer" || order.delivery_at) {
    return { state: "ToCustomer", title: titles.ToCustomer };
  }
  if (!order.items.every(item => item.vendor_service_state === state)) {
    return { state: "mixed", title: "order_page.service.title" };
  }
  return { state, title: titles[state] };
}

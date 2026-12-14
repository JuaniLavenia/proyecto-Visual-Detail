import PropTypes from "prop-types";

/**
 * The web order and delivery calls a component receives (see storeOrdersApi
 * and adminOrdersApi in lib/pos-api): the same screens serve the sales mode
 * and the admin, and only who acts changes.
 */
export const ordersApiShape = PropTypes.shape({
  listWebOrders: PropTypes.func.isRequired,
  closeWebOrder: PropTypes.func.isRequired,
  listDeliveries: PropTypes.func.isRequired,
  markDelivered: PropTypes.func.isRequired,
});

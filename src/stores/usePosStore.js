import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Active seller of the sales mode on this device. The seller token is bound
 * to the store account and expires after a working day; the backend answers
 * 403 SELLER_REQUIRED when it is no longer valid, and the screen then clears
 * it and asks for the PIN again.
 */
const usePosStore = create(
  persist(
    (set) => ({
      sellerToken: null,
      vendedor: null,

      setSeller: (sellerToken, vendedor) => set({ sellerToken, vendedor }),
      clearSeller: () => set({ sellerToken: null, vendedor: null }),
    }),
    { name: "pos-seller" },
  ),
);

export default usePosStore;

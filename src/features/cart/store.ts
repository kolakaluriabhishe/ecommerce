"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface GuestCartItem {
  listingId: string;
  qty: number;
}

interface GuestCartState {
  items: GuestCartItem[];
  addItem: (listingId: string, qty?: number) => void;
  setQty: (listingId: string, qty: number) => void;
  removeItem: (listingId: string) => void;
  clear: () => void;
}

export const useGuestCartStore = create<GuestCartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (listingId, qty = 1) =>
        set((state) => {
          const existing = state.items.find((i) => i.listingId === listingId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.listingId === listingId
                  ? { ...i, qty: Math.min(20, i.qty + qty) }
                  : i,
              ),
            };
          }
          return {
            items: [
              ...state.items,
              { listingId, qty: Math.min(20, Math.max(1, qty)) },
            ],
          };
        }),
      setQty: (listingId, qty) =>
        set((state) => ({
          items:
            qty <= 0
              ? state.items.filter((i) => i.listingId !== listingId)
              : state.items.map((i) =>
                  i.listingId === listingId
                    ? { ...i, qty: Math.min(20, qty) }
                    : i,
                ),
        })),
      removeItem: (listingId) =>
        set((state) => ({
          items: state.items.filter((i) => i.listingId !== listingId),
        })),
      clear: () => set({ items: [] }),
    }),
    { name: "desicart-guest-cart" },
  ),
);

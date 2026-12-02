import type { OrderStatus } from '../types/store.ts';

export const FREE_SHIPPING_THRESHOLD_CENTS = 25000;
export const FLAT_SHIPPING_CENTS = 1800;

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getOrderStatusMeta(status: OrderStatus): {
  label: string;
  textColor: string;
  dotColor: string;
  stepIndex: number;
} {
  switch (status) {
    case 'confirmed':
      return {
        label: 'Confirmed',
        textColor: 'text-blue-700',
        dotColor: 'bg-blue-600',
        stepIndex: 0,
      };
    case 'processing':
      return {
        label: 'Preparing Shipment',
        textColor: 'text-amber-700',
        dotColor: 'bg-amber-600',
        stepIndex: 1,
      };
    case 'shipped':
      return {
        label: 'In Transit',
        textColor: 'text-indigo-700',
        dotColor: 'bg-indigo-600',
        stepIndex: 2,
      };
    case 'delivered':
      return {
        label: 'Delivered',
        textColor: 'text-emerald-700',
        dotColor: 'bg-emerald-600',
        stepIndex: 3,
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        textColor: 'text-red-700',
        dotColor: 'bg-red-600',
        stepIndex: -1,
      };
  }
}

export const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Brass Task Lamp',
    url: '/src/assets/images/product_brass_desk_lamp_1796184567748.jpg',
  },
  {
    label: 'Stoneware Carafe Set',
    url: '/src/assets/images/product_ceramic_carafe_1796184567586.jpg',
  },
  {
    label: 'Milled Desk Clock',
    url: '/src/assets/images/product_mechanical_clock_1796184568020.jpg',
  },
  {
    label: 'Bridle Leather Folio',
    url: '/src/assets/images/product_leather_folio_1796184568211.jpg',
  },
  {
    label: 'Walnut Desk Riser',
    url: '/src/assets/images/product_walnut_stand_1796184568570.jpg',
  },
  {
    label: 'Atelier Pendant Light',
    url: '/src/assets/images/hero_architectural_lighting_1796184566824.jpg',
  },
];

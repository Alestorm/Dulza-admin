export type CategoryId =
  | 'salados'
  | 'dulces'
  | 'calientes'
  | 'frios'
  | 'pasteleria';

export type PaymentMethod = 'efectivo' | 'qr';
export type PaymentStatus = 'pending' | 'partial' | 'paid';
export type FulfillmentStatus = 'preparing' | 'ready' | 'delivered';

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  priceBs: number;
  description?: string;
  modifiers?: string[];
  requiresNote?: boolean;
  enabled: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  nameSnapshot: string;
  unitPriceSnapshot: number;
  quantity: number;
  selectedModifier?: string;
  note?: string;
}

export interface PaymentEntry {
  id: string;
  amountBs: number;
  method: PaymentMethod;
  paidAt: string;
}

export interface Order {
  id: string;
  code: string;
  customerName?: string;
  customerPhone?: string;
  dueDate?: string;
  items: OrderItem[];
  totalBs: number;
  payments: PaymentEntry[];
  paidBs: number;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  concept: string;
  amountBs: number;
  method: PaymentMethod;
  date: string;
  createdAt: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: 'dulza-ops';
  products: Product[];
  orders: Order[];
  expenses: Expense[];
}

export type AppView = 'caja' | 'ordenes' | 'menu' | 'contabilidad' | 'estadisticas';
export type OrderFilter = 'activas' | 'hoy' | 'pagadas' | 'entregadas';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  menuTitle: string;
  subtitle?: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'salados', label: 'Salados', menuTitle: 'Croissants Salados' },
  { id: 'dulces', label: 'Dulces', menuTitle: 'Croissants Dulces' },
  { id: 'calientes', label: 'Calientes', menuTitle: 'Bebidas Calientes' },
  { id: 'frios', label: 'Fríos', menuTitle: 'Bebidas Frías' },
  {
    id: 'pasteleria',
    label: 'Pastelería',
    menuTitle: 'Pastelería',
    subtitle: 'Consultar disponibilidad',
  },
];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  salados: 'Salados',
  dulces: 'Dulces',
  calientes: 'Calientes',
  frios: 'Fríos',
  pasteleria: 'Pastelería',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  partial: 'Seña',
  paid: 'Pagado',
};

export const FULFILLMENT_STATUS_LABELS: Record<FulfillmentStatus, string> = {
  preparing: 'En preparación',
  ready: 'Listo',
  delivered: 'Entregado',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  qr: 'QR Simple',
};

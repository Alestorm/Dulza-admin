export type CategoryId =
  | 'salados'
  | 'dulces'
  | 'calientes'
  | 'frios'
  | 'pasteleria';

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

type SeedProductInput = Pick<Product, 'id' | 'name' | 'category' | 'priceBs'> &
  Partial<Pick<Product, 'description' | 'modifiers' | 'requiresNote'>>;

const RAW_MENU: SeedProductInput[] = [
  // Salados (6)
  {
    id: 'sal-tradicional',
    name: 'Tradicional',
    category: 'salados',
    priceBs: 12,
    description: 'Croissant tradicional.',
  },
  {
    id: 'sal-clasico',
    name: 'Clásico',
    category: 'salados',
    priceBs: 20,
    description:
      'Croissant con jamón y queso mozarela derretido sobre una cama de lechuga.',
    modifiers: ['Con mostaza dijon', 'Sin mostaza dijon'],
  },
  {
    id: 'sal-avocada',
    name: 'La Avocada',
    category: 'salados',
    priceBs: 20,
    description:
      'Croissant con tiras de palta, tomate cherry y semillas de chía sobre una cama de lechuga.',
  },
  {
    id: 'sal-chick',
    name: 'Chick',
    category: 'salados',
    priceBs: 25,
    description:
      'Croissant con pollo asado cubierto con tomates cherry sobre una cama de lechuga.',
  },
  {
    id: 'sal-bbq-crush',
    name: 'BBQ Crush',
    category: 'salados',
    priceBs: 25,
    description:
      'Croissant con cerdo desmechado a la BBQ cubierto con escabeche sobre una cama de lechuga.',
  },
  {
    id: 'sal-beefy',
    name: 'Beefy',
    category: 'salados',
    priceBs: 28,
    description:
      'Croissant con tiras de carne de res salteada, con jamón y queso derretido sobre una cama de espinaca.',
  },

  // Dulces (4)
  {
    id: 'dul-choco-berry',
    name: 'Choco Berry',
    category: 'dulces',
    priceBs: 22,
    description:
      'Croissant untado con ganache de chocolate, con pedazos de frutillas y crema batida.',
  },
  {
    id: 'dul-monkey-chips',
    name: 'Monkey Chips',
    category: 'dulces',
    priceBs: 22,
    description:
      'Croissant untado con mantequilla de maní, canela, pedazos de banana y chips de chocolate.',
  },
  {
    id: 'dul-royal-berry',
    name: 'Royal Berry',
    category: 'dulces',
    priceBs: 22,
    description:
      'Croissant con requesón, cubierto por una reducción de frutos rojos, con arándanos, miel y almendras.',
  },
  {
    id: 'dul-mango-tropical',
    name: 'Mango Tropical',
    category: 'dulces',
    priceBs: 22,
    description:
      'Croissant untado con queso crema, con tiras de mango y unas gotas de lima.',
    modifiers: ['Con crema batida', 'Sin crema batida'],
  },

  // Calientes (6)
  { id: 'cal-te', name: 'Té', category: 'calientes', priceBs: 10 },
  { id: 'cal-americano', name: 'Americano', category: 'calientes', priceBs: 12 },
  { id: 'cal-capuchino', name: 'Capuchino', category: 'calientes', priceBs: 20 },
  { id: 'cal-latte', name: 'Latte', category: 'calientes', priceBs: 22 },
  { id: 'cal-latte-moca', name: 'Latte Moca', category: 'calientes', priceBs: 22 },
  { id: 'cal-latte-dulce', name: 'Latte Dulce', category: 'calientes', priceBs: 22 },

  // Fríos (7)
  {
    id: 'fri-cafe-frio',
    name: 'Café Frío',
    category: 'frios',
    priceBs: 12,
    description: 'Shot de espresso con agua y hielo.',
  },
  {
    id: 'fri-jugo-agua',
    name: 'Jugo de Fruta (Agua)',
    category: 'frios',
    priceBs: 15,
    description: 'Consultar sabores disponibles.',
    requiresNote: true,
  },
  {
    id: 'fri-jugo-leche',
    name: 'Jugo de Fruta (Leche)',
    category: 'frios',
    priceBs: 18,
    description: 'Consultar sabores disponibles.',
    requiresNote: true,
  },
  {
    id: 'fri-smoothie-durazno',
    name: 'Smoothie Durazno',
    category: 'frios',
    priceBs: 22,
    description:
      'Batido de durazno con avena, banana, yogurt griego, miel y hielo.',
  },
  {
    id: 'fri-smoothie-frutilla',
    name: 'Smoothie Frutilla',
    category: 'frios',
    priceBs: 22,
    description:
      'Batido de frutilla con avena, banana, queso crema, yogurt griego y hielo.',
  },
  {
    id: 'fri-smoothie-manzana',
    name: 'Smoothie Manzana',
    category: 'frios',
    priceBs: 22,
    description:
      'Batido de manzana con avena, banana, canela, miel, yogurt griego y hielo.',
  },
  {
    id: 'fri-smoothie-arandanos',
    name: 'Smoothie Arándanos',
    category: 'frios',
    priceBs: 22,
    description:
      'Batido de arándanos con avena, banana, chía, dulce de leche y hielo.',
  },

  // Pastelería (5)
  {
    id: 'pas-pan-chocolate',
    name: 'Pan de Chocolate',
    category: 'pasteleria',
    priceBs: 14,
  },
  {
    id: 'pas-cupcakes',
    name: 'Cupcakes',
    category: 'pasteleria',
    priceBs: 8,
  },
  {
    id: 'pas-hojarasca',
    name: 'Hojarasca',
    category: 'pasteleria',
    priceBs: 18,
  },
  {
    id: 'pas-queque-choclo',
    name: 'Queque de Choclo',
    category: 'pasteleria',
    priceBs: 15,
  },
  {
    id: 'pas-tres-leches',
    name: 'Torta Tres Leches',
    category: 'pasteleria',
    priceBs: 15,
  },
];

export function createSeedMenu(timestamp = new Date().toISOString()): Product[] {
  return RAW_MENU.map((item) => ({
    ...item,
    enabled: true,
    isArchived: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
}
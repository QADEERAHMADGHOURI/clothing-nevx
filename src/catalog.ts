export const ASSET_BASE = 'https://reel-ref-try-the-look.vercel.app/assets/';
export const ALLOWED_SHOP_HOST = 'nike-makknzjs.myshopify.com';

export interface CatalogVariant {
  id: number;
  a: boolean;
  o: string[];
}

export interface CatalogItem {
  id: string;
  name: string;
  type: string;
  price: number;
  image: string;
  sizes: string[];
  variants: CatalogVariant[];
  url: string;
}

export interface CatalogLook {
  name: string;
  description: string;
  image: string;
  products: string[];
}

export interface NativeCatalog {
  source: string;
  looks: CatalogLook[];
  items: CatalogItem[];
}

export const NATIVE_CATALOG: NativeCatalog = {
  source: 'https://nike-makknzjs.myshopify.com/pages/runway',
  looks: [
    {
      name: 'The City Edit',
      description: 'A charcoal knit and easy denim.',
      image: `${ASSET_BASE}original-look-1.webp`,
      products: ['tatum-5-orbit-copy', 'tshirt', 'sweatshirt'],
    },
    {
      name: 'Gallery Opening',
      description: 'A clean white tee and relaxed denim.',
      image: `${ASSET_BASE}original-look-5.webp`,
      products: ['tatum-5-orbit', 'hoodie-black', 'tshirt'],
    },
    {
      name: 'Gallery Opening',
      description: 'Olive knitwear. A grounded palette.',
      image: `${ASSET_BASE}original-look-4.webp`,
      products: ['sweatshirt-plus', 'tatum-5-orbit', 'tshirt'],
    },
    {
      name: 'Studio Day',
      description: 'Black, white and laid-back denim.',
      image: `${ASSET_BASE}original-look-6.webp`,
      products: ['hoodie-black', 'tatum-5-orbit-copy', 'tshirt'],
    },
    {
      name: 'Studio Day',
      description: 'Burgundy layers. A tailored perspective.',
      image: `${ASSET_BASE}original-look-3.webp`,
      products: ['sweatshirt', 'tatum-5-orbit', 'tshirt'],
    },
    {
      name: 'Studio Day',
      description: 'A grey crew and your favourite denim.',
      image: `${ASSET_BASE}original-look-2.webp`,
      products: ['hoodie', 'air-jordan-12-retro-copy', 'tshirt'],
    },
  ],
  items: [
    {
      id: 'tatum-5-orbit-copy',
      name: 'Air Jordan 12 Retro',
      type: 'From the original lookbook',
      price: 149.0,
      image: `${ASSET_BASE}source-tatum-5-orbit-copy.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015167025457, a: true, o: ['40'] },
        { id: 57015167058225, a: true, o: ['41'] },
        { id: 57015167090993, a: true, o: ['42'] },
        { id: 57015167123761, a: true, o: ['43'] },
        { id: 57015167156529, a: true, o: ['44'] },
        { id: 57015167189297, a: true, o: ['45'] },
        { id: 57015167222065, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit-copy',
    },
    {
      id: 'tshirt',
      name: 'Tshirt',
      type: 'From the original lookbook',
      price: 199.0,
      image: `${ASSET_BASE}source-tshirt.webp`,
      sizes: ['S', 'L', 'M', 'XL'],
      variants: [
        { id: 56835911582001, a: true, o: ['S'] },
        { id: 56835911614769, a: true, o: ['L'] },
        { id: 56835911647537, a: true, o: ['M'] },
        { id: 56835911680305, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tshirt',
    },
    {
      id: 'sweatshirt',
      name: 'Sweatshirt',
      type: 'From the original lookbook',
      price: 199.0,
      image: `${ASSET_BASE}source-sweatshirt.webp`,
      sizes: ['S', 'L', 'M', 'XL'],
      variants: [
        { id: 56835806396721, a: true, o: ['S'] },
        { id: 56835806429489, a: true, o: ['L'] },
        { id: 56835806462257, a: true, o: ['M'] },
        { id: 56835806495025, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt',
    },
    {
      id: 'tatum-5-orbit',
      name: 'Tatum 5 Orbit',
      type: 'From the original lookbook',
      price: 149.0,
      image: `${ASSET_BASE}source-tatum-5-orbit.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015166730545, a: true, o: ['40'] },
        { id: 57015166763313, a: true, o: ['41'] },
        { id: 57015166796081, a: true, o: ['42'] },
        { id: 57015166828849, a: true, o: ['43'] },
        { id: 57015166861617, a: true, o: ['44'] },
        { id: 57015166894385, a: true, o: ['45'] },
        { id: 57015166927153, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit',
    },
    {
      id: 'hoodie-black',
      name: 'Hoodie Black',
      type: 'From the original lookbook',
      price: 199.0,
      image: `${ASSET_BASE}source-hoodie-black.webp`,
      sizes: ['S', 'L', 'M', 'XL'],
      variants: [
        { id: 56836251681073, a: true, o: ['S'] },
        { id: 56836251713841, a: true, o: ['L'] },
        { id: 56836251746609, a: true, o: ['M'] },
        { id: 56836251779377, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/hoodie-black',
    },
    {
      id: 'sweatshirt-plus',
      name: 'Sweatshirt Plus',
      type: 'From the original lookbook',
      price: 199.0,
      image: `${ASSET_BASE}source-sweatshirt-plus.webp`,
      sizes: ['S', 'L', 'M', 'XL'],
      variants: [
        { id: 56836143743281, a: true, o: ['S'] },
        { id: 56836143776049, a: true, o: ['L'] },
        { id: 56836143808817, a: true, o: ['M'] },
        { id: 56836143841585, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt-plus',
    },
    {
      id: 'hoodie',
      name: 'Hoodie',
      type: 'From the original lookbook',
      price: 199.0,
      image: `${ASSET_BASE}source-hoodie.webp`,
      sizes: ['S', 'L', 'M', 'XL'],
      variants: [
        { id: 56836002185521, a: true, o: ['S'] },
        { id: 56836002218289, a: true, o: ['L'] },
        { id: 56836002251057, a: true, o: ['M'] },
        { id: 56836002283825, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/hoodie',
    },
    {
      id: 'air-jordan-12-retro-copy',
      name: 'Luka 5',
      type: 'From the original lookbook',
      price: 149.0,
      image: `${ASSET_BASE}source-air-jordan-12-retro-copy.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015176364337, a: true, o: ['40'] },
        { id: 57015176397105, a: true, o: ['41'] },
        { id: 57015176429873, a: true, o: ['42'] },
        { id: 57015176462641, a: true, o: ['43'] },
        { id: 57015176495409, a: true, o: ['44'] },
        { id: 57015176528177, a: true, o: ['45'] },
        { id: 57015176560945, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/air-jordan-12-retro-copy',
    },
  ],
};

export interface ProductDisplayMeta {
  vendor: string;
  legend: string;
  thumbW: number;
  thumbH: number;
  sheetW: number;
  sheetH: number;
}

export const PRODUCT_DISPLAY: Record<string, ProductDisplayMeta> = {
  'tatum-5-orbit-copy': {
    vendor: 'Nikey | Password: 1',
    legend: 'Shoe size',
    thumbW: 400,
    thumbH: 400,
    sheetW: 160,
    sheetH: 160,
  },
  'tatum-5-orbit': {
    vendor: 'Nikey | Password: 1',
    legend: 'Shoe size',
    thumbW: 400,
    thumbH: 400,
    sheetW: 160,
    sheetH: 160,
  },
  'air-jordan-12-retro-copy': {
    vendor: 'Nikey | Password: 1',
    legend: 'Shoe size',
    thumbW: 400,
    thumbH: 400,
    sheetW: 160,
    sheetH: 160,
  },
  tshirt: {
    vendor: 'Nike',
    legend: 'Size',
    thumbW: 400,
    thumbH: 563,
    sheetW: 160,
    sheetH: 225,
  },
  sweatshirt: {
    vendor: 'Nike',
    legend: 'Size',
    thumbW: 400,
    thumbH: 581,
    sheetW: 160,
    sheetH: 232,
  },
  'sweatshirt-plus': {
    vendor: 'Nike',
    legend: 'Size',
    thumbW: 400,
    thumbH: 610,
    sheetW: 160,
    sheetH: 244,
  },
  hoodie: {
    vendor: 'Nike',
    legend: 'Size',
    thumbW: 400,
    thumbH: 555,
    sheetW: 160,
    sheetH: 222,
  },
  'hoodie-black': {
    vendor: 'Nike',
    legend: 'Size',
    thumbW: 400,
    thumbH: 536,
    sheetW: 160,
    sheetH: 214,
  },
};

export interface LookRenderConfig {
  index: number;
  num: string;
  key: string;
  name: string;
  model640: string;
  model1080: string;
  pins: Array<{
    n: number;
    productId: string;
    left: string;
    top: string;
    isNew?: boolean;
  }>;
}

export const LOOK_CONFIGS: LookRenderConfig[] = [
  {
    index: 0,
    num: '01',
    key: 'bndthK',
    name: 'The City Edit',
    model640: `${ASSET_BASE}model-1-640.webp`,
    model1080: `${ASSET_BASE}original-look-1.webp`,
    pins: [
      { n: 1, productId: 'tatum-5-orbit-copy', left: '47%', top: '27%' },
      { n: 2, productId: 'tshirt', left: '48%', top: '58%' },
      { n: 3, productId: 'sweatshirt', left: '45%', top: '96%' },
    ],
  },
  {
    index: 1,
    num: '02',
    key: 'XckgG6',
    name: 'Gallery Opening',
    model640: `${ASSET_BASE}model-5-640.webp`,
    model1080: `${ASSET_BASE}original-look-5.webp`,
    pins: [
      { n: 1, productId: 'tatum-5-orbit', left: '50%', top: '28%' },
      { n: 2, productId: 'hoodie-black', left: '48%', top: '58%', isNew: true },
      { n: 3, productId: 'tshirt', left: '45%', top: '88%' },
    ],
  },
  {
    index: 2,
    num: '03',
    key: 'rLfAhC',
    name: 'Gallery Opening',
    model640: `${ASSET_BASE}model-4-640.webp`,
    model1080: `${ASSET_BASE}original-look-4.webp`,
    pins: [
      { n: 1, productId: 'sweatshirt-plus', left: '50%', top: '28%' },
      { n: 2, productId: 'tatum-5-orbit', left: '48%', top: '58%', isNew: true },
      { n: 3, productId: 'tshirt', left: '45%', top: '88%' },
    ],
  },
  {
    index: 3,
    num: '04',
    key: 'FKg67q',
    name: 'Studio Day',
    model640: `${ASSET_BASE}model-6-640.webp`,
    model1080: `${ASSET_BASE}original-look-6.webp`,
    pins: [
      { n: 1, productId: 'hoodie-black', left: '50%', top: '28%' },
      { n: 2, productId: 'tatum-5-orbit-copy', left: '48%', top: '58%' },
      { n: 3, productId: 'tshirt', left: '45%', top: '88%' },
    ],
  },
  {
    index: 4,
    num: '05',
    key: '8KREEE',
    name: 'Studio Day',
    model640: `${ASSET_BASE}model-3-640.webp`,
    model1080: `${ASSET_BASE}original-look-3.webp`,
    pins: [
      { n: 1, productId: 'sweatshirt', left: '50%', top: '28%' },
      { n: 2, productId: 'tatum-5-orbit', left: '48%', top: '58%' },
      { n: 3, productId: 'tshirt', left: '45%', top: '88%' },
    ],
  },
  {
    index: 5,
    num: '06',
    key: 'N3bfm9',
    name: 'Studio Day',
    model640: `${ASSET_BASE}model-2-640.webp`,
    model1080: `${ASSET_BASE}original-look-2.webp`,
    pins: [
      { n: 1, productId: 'hoodie', left: '50%', top: '28%' },
      { n: 2, productId: 'air-jordan-12-retro-copy', left: '48%', top: '58%' },
      { n: 3, productId: 'tshirt', left: '45%', top: '88%' },
    ],
  },
];

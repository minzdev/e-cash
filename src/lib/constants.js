export const APP_NAME = 'E-Cash'

export const DEFAULT_SETTINGS = {
  storeName: 'Toko Saya',
  tagline: 'Sistem Kasir & Keuangan',
  address: '',
  phone: '',
  logo: '🏪',
  receiptFooter: 'Terima kasih atas kunjungan Anda 🙏',
  taxEnabled: false,
  taxRate: 11,
  lowStockDefault: 5,
  initialCash: 0,
  initialStockPcs: 0,
  // Tiering Harga Jual
  retailPrice: 50000,
  wholesalePrice: 45000,
  internalWholesalePrice: 40000,
  internalCostPrice: 35000,
  wholesaleMinQty: 20,
  // Fee Magati
  magatiFeeRetail: 5000,
  magatiFeeWholesale: 2000,
  magatiFeeInternal: 5000,
  magatiFeePerPcs: 2000, // fallback
  // Fee Sales / Pembawa
  salesFeeRetail: 5000,
  salesFeeWholesale: 3000,
  salesFeeInternal: 0,
  salesFeePerPcs: 3000, // fallback
  defaultSalesName: '',
  reportProductTitle: '',
  reportPeriod: '',
  cashCalculationMode: 'magati', // 'magati' | 'omzet'
  currency: 'IDR',
}

export const PAYMENT_METHODS = [
  { id: 'cash', label: 'Tunai (Diterima Kasir)', accent: 'emerald', desc: 'Uang fisik diterima admin · Uang modal masuk buku kas' },
  { id: 'transfer', label: 'Transfer (Rekening Owner)', accent: 'sky', desc: 'Langsung transfer ke owner · Uang modal tidak masuk kasir' },
  { id: 'rumah', label: 'Ambilan Rumah (Owner)', accent: 'rose', desc: 'Ambilan pribadi pemilik / tanpa pembayaran' },
]

export function paymentLabel(id) {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label || 'Lainnya'
}

export const CATEGORIES = ['Kopi', 'Non-Kopi', 'Makanan', 'Snack', 'Dessert']

export const PRODUCT_EMOJIS = [
  '☕', '🥤', '🍵', '🧋', '🍫', '🍋', '💧', '🥐', '🍞', '🍟',
  '🍚', '🍜', '🍗', '🍰', '🍩', '🍪', '🥔', '🍕', '🍔', '🥗',
  '🍦', '🧁', '🍿', '🥛', '🧃',
]

export function slugSku(name) {
  return (
    String(name || '')
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .toUpperCase()
      .replace(/[\s_-]+/g, '-')
      .slice(0, 14) || 'PRD'
  )
}

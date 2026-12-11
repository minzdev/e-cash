import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { DEFAULT_SETTINGS } from './constants'
import { dateKey, toDate } from './format'

const SALES_LIMIT = 1000

function resolveUid(explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan. Silakan masuk kembali.')
  return uid
}

function userCollection(name, explicitUid) {
  return collection(db, 'users', resolveUid(explicitUid), name)
}

function userDoc(name, id, explicitUid) {
  return doc(db, 'users', resolveUid(explicitUid), name, id)
}

function mapDocs(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

function sortProducts(list) {
  return [...list].sort((a, b) => String(a.name).localeCompare(String(b.name), 'id'))
}

function sortSales(list) {
  return [...list].sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
}

export function subscribeProducts(callback, explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!db || !uid) {
    callback([])
    return () => {}
  }
  const q = query(userCollection('products', uid), orderBy('name', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => callback(sortProducts(mapDocs(snapshot))),
    (error) => {
      console.error('[e-cash] subscribeProducts', error)
      callback([])
    },
  )
}

export function subscribeSales(callback, explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!db || !uid) {
    callback([])
    return () => {}
  }
  const q = query(userCollection('sales', uid), orderBy('createdAt', 'desc'), limit(SALES_LIMIT))
  return onSnapshot(
    q,
    (snapshot) => callback(sortSales(mapDocs(snapshot))),
    (error) => {
      console.error('[e-cash] subscribeSales', error)
      callback([])
    },
  )
}

export function subscribeSettings(callback, explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!db || !uid) {
    callback(DEFAULT_SETTINGS)
    return () => {}
  }
  return onSnapshot(
    userDoc('settings', 'store', uid),
    (snapshot) => callback({ ...DEFAULT_SETTINGS, ...(snapshot.exists() ? snapshot.data() : {}) }),
    (error) => {
      console.error('[e-cash] subscribeSettings', error)
      callback(DEFAULT_SETTINGS)
    },
  )
}

export function subscribeFinanceRecords(callback, explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!db || !uid) {
    callback([])
    return () => {}
  }
  const q = query(userCollection('financeRecords', uid), orderBy('createdAt', 'desc'), limit(SALES_LIMIT))
  return onSnapshot(
    q,
    (snapshot) => {
      const records = mapDocs(snapshot).sort((a, b) => {
        const timeA = toDate(a.date || a.createdAt)?.getTime() || 0
        const timeB = toDate(b.date || b.createdAt)?.getTime() || 0
        return timeA - timeB
      })
      callback(records)
    },
    (error) => {
      console.error('[e-cash] subscribeFinanceRecords', error)
      callback([])
    },
  )
}

// ── Sales Persons (Daftar Sales / Pembawa) ───────────────────────────────────
export function subscribeSalesPersons(callback, explicitUid) {
  const uid = explicitUid || auth?.currentUser?.uid
  if (!db || !uid) {
    callback([])
    return () => {}
  }
  const q = query(userCollection('salesPersons', uid), orderBy('name', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => callback(mapDocs(snapshot)),
    (error) => {
      console.error('[e-cash] subscribeSalesPersons', error)
      callback([])
    },
  )
}

export async function createSalesPerson(input) {
  const feeRetail = Math.max(0, Number(input.feeRetail ?? input.feePerPcs ?? 5000))
  const feeWholesale = Math.max(0, Number(input.feeWholesale ?? input.feePerPcs ?? 3000))
  const ref = await addDoc(userCollection('salesPersons'), {
    name: String(input.name || '').trim(),
    feeRetail,
    feeWholesale,
    feePerPcs: feeWholesale,
    active: input.active !== false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateSalesPerson(id, input) {
  const feeRetail = Math.max(0, Number(input.feeRetail ?? input.feePerPcs ?? 5000))
  const feeWholesale = Math.max(0, Number(input.feeWholesale ?? input.feePerPcs ?? 3000))
  await updateDoc(userDoc('salesPersons', id), {
    name: String(input.name || '').trim(),
    feeRetail,
    feeWholesale,
    feePerPcs: feeWholesale,
    active: input.active !== false,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteSalesPerson(id) {
  await deleteDoc(userDoc('salesPersons', id))
}

export async function createFinanceRecord(input) {
  const ref = await addDoc(userCollection('financeRecords'), {
    ...input,
    inDus: Number(input.inDus) || 0,
    outDus: Number(input.outDus) || 0,
    outBnsDus: 0,
    omzet: Number(input.omzet) || 0,
    magatiFee: Number(input.magatiFee) || 0,
    salesFee: Number(input.salesFee) || 0,
    uangModal: Number(input.uangModal) || 0,
    tfSaldo: Number(input.tfSaldo) || 0,
    ongkirIn: Number(input.ongkirIn) || 0,
    ongkir: Number(input.ongkir) || 0,
    cashOut: Number(input.cashOut) || 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateFinanceRecord(id, input) {
  await updateDoc(userDoc('financeRecords', id), {
    ...input,
    inDus: Number(input.inDus) || 0,
    outDus: Number(input.outDus) || 0,
    outBnsDus: 0,
    omzet: Number(input.omzet) || 0,
    magatiFee: Number(input.magatiFee) || 0,
    salesFee: Number(input.salesFee) || 0,
    uangModal: Number(input.uangModal) || 0,
    tfSaldo: Number(input.tfSaldo) || 0,
    ongkirIn: Number(input.ongkirIn) || 0,
    ongkir: Number(input.ongkir) || 0,
    cashOut: Number(input.cashOut) || 0,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteFinanceRecord(id) {
  await deleteDoc(userDoc('financeRecords', id))
}

export async function createProduct(input) {
  const ref = await addDoc(userCollection('products'), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateProduct(id, input) {
  await updateDoc(userDoc('products', id), { ...input, updatedAt: serverTimestamp() })
}

export async function deleteProduct(id) {
  await deleteDoc(userDoc('products', id))
}

export async function adjustStock(productId, delta, options = {}) {
  const uid = resolveUid(options.userId)
  const quantity = Number(delta)
  if (!Number.isFinite(quantity) || quantity === 0) throw new Error('Jumlah stok tidak valid.')
  const productRef = userDoc('products', productId, uid)
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(productRef)
    if (!snapshot.exists()) throw new Error('Produk tidak ditemukan.')
    const product = snapshot.data()
    const before = Number(product.stock) || 0
    const after = before + quantity
    if (after < 0) throw new Error('Stok tidak boleh negatif.')
    tx.update(productRef, { stock: after, updatedAt: serverTimestamp() })
    tx.set(doc(userCollection('stockMoves', uid)), {
      productId,
      productName: product.name,
      type: options.type || 'restock',
      qty: quantity,
      before,
      after,
      ref: options.ref || '',
      note: options.note || '',
      userId: uid,
      createdAt: serverTimestamp(),
    })
  })
}

export async function createSale(input) {
  const items = Array.isArray(input.items) ? input.items : []
  if (!items.length) throw new Error('Keranjang masih kosong.')

  const cashier = input.cashier || {}
  const uid = resolveUid(cashier.uid)
  const saleRef = doc(userCollection('sales', uid))
  const counterRef = userDoc('counters', 'sales', uid)
  const settingsRef = userDoc('settings', 'store', uid)
  const publicReceiptRef = doc(db, 'receipts', saleRef.id)
  let created = null

  await runTransaction(db, async (tx) => {
    const counterSnap = await tx.get(counterRef)
    const settingsSnap = await tx.get(settingsRef)
    const storeSettings = settingsSnap.exists() ? settingsSnap.data() : {}
    const seq = (counterSnap.exists() ? Number(counterSnap.data().seq) || 0 : 0) + 1

    const entries = []
    for (const line of items) {
      const productRef = userDoc('products', String(line.productId), uid)
      const snapshot = await tx.get(productRef)
      if (!snapshot.exists()) throw new Error('Ada produk yang sudah tidak tersedia.')
      entries.push({ productRef, snapshot, qty: Number(line.qty) })
    }

    const wholesaleThreshold = Number(input.wholesaleMinQty) || 20
    const rawTotalQty = items.reduce((sum, line) => sum + (Number(line.qty) || 0), 0)
    const method = ['cash', 'qris', 'transfer', 'card', 'rumah'].includes(input.paymentMethod)
      ? input.paymentMethod
      : 'cash'
    const isRumahTier = input.priceTier === 'rumah'
    const isRumah = method === 'rumah' || isRumahTier
    const rumahPricing = input.rumahPricing || 'owner'
    const isInternal = !isRumahTier && input.priceTier === 'internal'
    const isGrosir = !isRumahTier && !isInternal && (input.priceTier === 'wholesale' || (input.priceTier !== 'retail' && rawTotalQty >= wholesaleThreshold))
    const defaultModalCost = Number(input.internalCostPrice ?? input.defaultCostPrice ?? 35000)

    const saleItems = entries.map(({ snapshot, qty }) => {
      const product = snapshot.data()
      if (!(qty > 0)) throw new Error('Jumlah item tidak valid.')
      if (Number(product.stock) < qty) {
        throw new Error(`Stok ${product.name} tersisa ${product.stock}.`)
      }

      const basePrice = Number(product.price) || 50000
      const wholesalePrice = Number(product.wholesalePrice) || (basePrice >= 50000 ? 45000 : basePrice)
      const internalPrice = Number(product.internalPrice) || Number(input.internalWholesalePrice ?? 40000)
      const rawCost = Number(product.cost) || 0
      const rumahCost = rawCost > 0 ? rawCost : defaultModalCost
      const effectivePrice = isRumahTier || (isRumah && rumahPricing !== 'normal')
        ? rumahCost
        : isInternal
          ? internalPrice
          : isGrosir
            ? wholesalePrice
            : basePrice
      const effectiveCost = isInternal
        ? Number(input.internalCostPrice ?? (rawCost || 35000))
        : isRumah
          ? rumahCost
          : rawCost

      return {
        productId: snapshot.id,
        name: product.name,
        sku: product.sku || '',
        emoji: product.emoji || '📦',
        category: product.category || 'Lainnya',
        price: effectivePrice,
        cost: effectiveCost,
        qty,
        subtotal: effectivePrice * qty,
      }
    })

    const subtotal = saleItems.reduce((sum, item) => sum + item.subtotal, 0)
    const diskon = Math.max(0, Number(input.discount) || 0)
    if (diskon > subtotal) throw new Error('Diskon melebihi subtotal.')
    const taxRate = Math.min(100, Math.max(0, Number(input.taxRate) || 0))
    const tax = Math.round(((subtotal - diskon) * taxRate) / 100)
    const shipping = Math.max(0, Number(input.shipping) || 0)
    const totalCost = saleItems.reduce((sum, item) => sum + (Number(item.cost) || 0) * item.qty, 0)

    const total = isRumah
      ? rumahPricing === 'free'
        ? 0
        : rumahPricing === 'normal'
          ? Math.max(0, subtotal - diskon + tax + shipping)
          : totalCost
      : Math.max(0, subtotal - diskon + tax + shipping)

    const paid = isRumah
      ? (rumahPricing === 'owner' || rumahPricing === 'free'
          ? 0
          : method === 'cash'
            ? Number(input.paid) || 0
            : Number(input.paid) >= 0
              ? Number(input.paid)
              : total)
      : method === 'cash'
        ? Number(input.paid) || 0
        : total

    if (!isRumah && paid < total) throw new Error('Nominal pembayaran kurang dari total.')
    const now = new Date()
    const invoiceNo = `INV-${dateKey(now).replaceAll('-', '')}-${String(seq).padStart(4, '0')}`

    const salesPersonId = isRumah ? '' : String(input.salesPersonId || '')
    const salesPersonName = isRumah ? '' : String(input.salesPersonName || '')
    const totalQty = saleItems.reduce((sum, item) => sum + item.qty, 0)

    const magatiRate = isRumah
      ? 0
      : isInternal
        ? Number(input.magatiFeeInternal ?? 5000)
        : isGrosir
          ? Number(input.magatiFeeWholesale ?? 2000)
          : Number(input.magatiFeeRetail ?? 5000)
    const magatiFee = totalQty * magatiRate

    const hasSalesPerson = Boolean(salesPersonId || salesPersonName)
    const salesRate = isRumah || !hasSalesPerson
      ? 0
      : isInternal
        ? Number(input.salesFeeInternal ?? 0)
        : isGrosir
          ? Number(input.salesFeeWholesale ?? input.salesFeePerPcs ?? 3000)
          : Number(input.salesFeeRetail ?? input.salesFeePerPcs ?? 5000)
    const salesFee = totalQty * salesRate

    const isTunai = method === 'cash'
    const isTransfer = method === 'transfer'
    const uangModal = isTunai && !(isRumah && (rumahPricing === 'owner' || rumahPricing === 'free')) ? totalCost : 0

    const customerName = String(input.customerName || (isRumah ? 'Owner (Rumah)' : isInternal ? 'Pelanggan Internal' : '')).trim()
    let displayCustomerNote = customerName
    if (isTransfer && !displayCustomerNote.toLowerCase().includes('transfer')) {
      displayCustomerNote = displayCustomerNote ? `${displayCustomerNote} (Transfer Owner)` : 'Transfer Owner'
    }

    const activeTierLabel = isRumah ? 'rumah' : isInternal ? 'internal' : isGrosir ? 'grosir' : 'eceran'

    const payload = {
      invoiceNo,
      items: saleItems,
      subtotal,
      discount: diskon,
      taxRate,
      tax,
      shipping,
      total,
      paid,
      change: Math.max(0, paid - total),
      paymentMethod: isRumah && method !== 'cash' && method !== 'transfer' ? 'rumah' : method,
      priceTier: activeTierLabel,
      rumahPricing: isRumah ? rumahPricing : null,
      customerName,
      note: String(input.note || (isRumah ? 'Ambilan Rumah / Owner' : '')).trim(),
      cashierId: uid,
      cashierName: cashier.name || 'Kasir',
      salesPersonId,
      salesPersonName,
      magatiFee,
      salesFee,
      uangModal,
      status: 'paid',
      createdAt: serverTimestamp(),
      dateKey: dateKey(now),
      voidedAt: null,
      voidReason: '',
    }

    tx.set(counterRef, { seq }, { merge: true })
    tx.set(saleRef, payload)
    tx.set(publicReceiptRef, {
      ...payload,
      ownerUid: uid,
      storeSnapshot: {
        storeName: storeSettings.storeName || DEFAULT_SETTINGS.storeName,
        tagline: storeSettings.tagline || '',
        address: storeSettings.address || '',
        phone: storeSettings.phone || '',
        logo: storeSettings.logo || DEFAULT_SETTINGS.logo,
        receiptFooter: storeSettings.receiptFooter || DEFAULT_SETTINGS.receiptFooter,
      },
    })

    const financeRef = doc(userCollection('financeRecords', uid))
    const keterangan = isRumah
      ? 'Rumah (Owner)'
      : (salesPersonName || input.defaultSalesName || cashier.name || 'Kasir')
    const recordOmzet = isRumah ? totalCost : total
    tx.set(financeRef, {
      sourceType: isRumah ? 'rumah' : 'sale',
      sourceId: saleRef.id,
      date: dateKey(now),
      keterangan,
      salesPersonId,
      salesPersonName,
      type: isRumah ? 'rumah' : 'sale',
      paymentMethod: method,
      priceTier: activeTierLabel,
      inDus: 0,
      outDus: totalQty,
      outBnsDus: 0,
      omzet: recordOmzet,
      magatiFee,
      salesFee,
      uangModal,
      tfSaldo: 0,
      ongkirIn: shipping,
      ongkir: shipping,
      cashOut: 0,
      customerNote: displayCustomerNote,
      invoiceRef: invoiceNo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })

    entries.forEach(({ productRef, snapshot }, index) => {
      const product = snapshot.data()
      const item = saleItems[index]
      const before = Number(product.stock) || 0
      const after = before - item.qty
      tx.update(productRef, { stock: after, updatedAt: serverTimestamp() })
      tx.set(doc(userCollection('stockMoves', uid)), {
        productId: item.productId,
        productName: item.name,
        type: isRumah ? 'rumah' : 'sale',
        qty: -item.qty,
        before,
        after,
        ref: invoiceNo,
        note: isRumah ? 'Ambilan Rumah' : '',
        userId: uid,
        createdAt: serverTimestamp(),
      })
    })

    created = { id: saleRef.id, ...payload, createdAt: now }
  })

  return created
}

export async function voidSale(saleId, options = {}) {
  const uid = resolveUid(options.userId)
  const saleRef = userDoc('sales', saleId, uid)
  const publicReceiptRef = doc(db, 'receipts', saleId)

  await runTransaction(db, async (tx) => {
    const saleSnap = await tx.get(saleRef)
    if (!saleSnap.exists()) throw new Error('Transaksi tidak ditemukan.')
    const sale = saleSnap.data()
    if (sale.status === 'void') throw new Error('Transaksi sudah dibatalkan.')

    const restores = []
    for (const item of sale.items || []) {
      const productRef = userDoc('products', String(item.productId), uid)
      const snapshot = await tx.get(productRef)
      if (snapshot.exists()) restores.push({ productRef, snapshot, item })
    }

    const voidPatch = {
      status: 'void',
      voidedAt: serverTimestamp(),
      voidReason: String(options.reason || '').trim(),
    }

    tx.update(saleRef, voidPatch)
    tx.set(publicReceiptRef, voidPatch, { merge: true })

    restores.forEach(({ productRef, snapshot, item }) => {
      const before = Number(snapshot.data().stock) || 0
      const qty = Number(item.qty) || 0
      const after = before + qty
      tx.update(productRef, { stock: after, updatedAt: serverTimestamp() })
      tx.set(doc(userCollection('stockMoves', uid)), {
        productId: item.productId,
        productName: item.name,
        type: 'void',
        qty,
        before,
        after,
        ref: sale.invoiceNo || '',
        note: options.reason || '',
        userId: uid,
        createdAt: serverTimestamp(),
      })
    })
  })
}

export async function deleteSale(saleId, options = {}) {
  const uid = resolveUid(options.userId)
  const saleRef = userDoc('sales', saleId, uid)
  const saleSnap = await getDoc(saleRef)
  if (!saleSnap.exists()) throw new Error('Transaksi tidak ditemukan.')
  const sale = saleSnap.data()
  if (sale.status !== 'void') {
    throw new Error('Hanya transaksi yang sudah dibatalkan (void) yang dapat dihapus.')
  }

  const finSnap = await getDocs(
    query(userCollection('financeRecords', uid), where('sourceId', '==', saleId)),
  )

  const batch = writeBatch(db)
  batch.delete(saleRef)
  batch.delete(doc(db, 'receipts', saleId))
  finSnap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}

export async function deleteVoidSales(saleIds = [], options = {}) {
  const uid = resolveUid(options.userId)
  const ids = [...new Set((saleIds || []).filter(Boolean))]
  if (!ids.length) return 0

  const refsToDelete = []
  for (const saleId of ids) {
    const saleRef = userDoc('sales', saleId, uid)
    const saleSnap = await getDoc(saleRef)
    if (!saleSnap.exists()) continue
    if (saleSnap.data()?.status !== 'void') continue

    refsToDelete.push(saleRef, doc(db, 'receipts', saleId))
    const finSnap = await getDocs(
      query(userCollection('financeRecords', uid), where('sourceId', '==', saleId)),
    )
    finSnap.docs.forEach((d) => refsToDelete.push(d.ref))
  }

  for (let i = 0; i < refsToDelete.length; i += 400) {
    const batch = writeBatch(db)
    refsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }

  return ids.length
}

export async function getSale(saleId) {
  if (!db || !saleId) return null
  const publicSnap = await getDoc(doc(db, 'receipts', saleId))
  if (publicSnap.exists()) return { id: publicSnap.id, ...publicSnap.data() }
  const uid = auth?.currentUser?.uid
  if (!uid) return null
  const snapshot = await getDoc(userDoc('sales', saleId, uid))
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
}

export async function saveSettings(next) {
  await setDoc(userDoc('settings', 'store'), { ...next, updatedAt: serverTimestamp() }, { merge: true })
}

export async function clearAllData() {
  const uid = resolveUid()
  const subcollections = ['products', 'sales', 'financeRecords', 'salesPersons', 'stockMoves']
  const allRefs = []

  for (const colName of subcollections) {
    const snap = await getDocs(userCollection(colName, uid))
    snap.docs.forEach((d) => allRefs.push(d.ref))
  }

  for (let i = 0; i < allRefs.length; i += 400) {
    const batch = writeBatch(db)
    allRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }

  await setDoc(userDoc('counters', 'sales', uid), { seq: 0 }, { merge: true })
  await setDoc(
    userDoc('settings', 'store', uid),
    { initialCash: 0, initialStockPcs: 0, updatedAt: serverTimestamp() },
    { merge: true },
  )
}

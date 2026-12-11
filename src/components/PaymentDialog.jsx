import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Home,
  Printer,
  QrCode,
  Share2,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { buildReceiptText, whatsappLink } from '../lib/receipt'
import { cn } from '../lib/cn'
import { Button, Modal, RupiahInput } from './ui'
import ReceiptView from './ReceiptView'

const METHODS = [
  {
    id: 'cash',
    label: 'Tunai (Kasir)',
    subtitle: 'Diterima fisik oleh Admin/Kasir',
    icon: Banknote,
    active: 'border-emerald-500 bg-emerald-50 text-emerald-800',
  },
  {
    id: 'transfer',
    label: 'Transfer (Owner)',
    subtitle: 'Langsung masuk rekening Owner',
    icon: ArrowRightLeft,
    active: 'border-sky-500 bg-sky-50 text-sky-800',
  },
  {
    id: 'rumah',
    label: 'Rumah (Owner)',
    subtitle: 'Ambilan pribadi / rumah',
    icon: Home,
    active: 'border-rose-500 bg-rose-50 text-rose-800',
  },
]

export default function PaymentDialog({
  open,
  onClose,
  total,
  lines,
  discount,
  taxRate,
  shipping = 0,
  customerName,
  note,
  cashier,
  settings,
  onSuccess,
  itemCount,
  salesPersonId = '',
  salesPersonName = '',
  salesFeeRetail = 5000,
  salesFeeWholesale = 3000,
  isGrosir = false,
  priceTier = 'retail',
}) {
  const [method, setMethod] = useState('cash')
  const [paidInput, setPaidInput] = useState('')
  const [processing, setProcessing] = useState(false)
  const [completed, setCompleted] = useState(null)
  const [rumahPricing, setRumahPricing] = useState('owner') // 'owner' | 'cost' | 'normal' | 'free'
  const [rumahNote, setRumahNote] = useState('Keperluan Rumah / Pemilik')

  useEffect(() => {
    if (open) {
      setMethod(priceTier === 'rumah' ? 'rumah' : 'cash')
      setPaidInput('')
      setProcessing(false)
      setCompleted(null)
      setRumahPricing('owner')
      setRumahNote('Keperluan Rumah / Pemilik')
    }
  }, [open, priceTier])

  const totalCost = useMemo(() => {
    const fallbackCost = Number(settings?.internalCostPrice ?? settings?.defaultCostPrice ?? 35000)
    return (lines || []).reduce((sum, line) => {
      const rawCost = Number(line.product?.cost ?? line.cost) || 0
      const cost = priceTier === 'internal'
        ? fallbackCost
        : priceTier === 'rumah' || method === 'rumah'
          ? (rawCost > 0 ? rawCost : fallbackCost)
          : rawCost
      return sum + cost * (Number(line.qty) || 0)
    }, 0)
  }, [lines, priceTier, method, settings])

  const effectiveTotal =
    method === 'rumah'
      ? rumahPricing === 'free'
        ? 0
        : rumahPricing === 'normal'
          ? total
          : totalCost
      : total

  const paid =
    method === 'rumah'
      ? (rumahPricing === 'owner' || rumahPricing === 'free' ? 0 : effectiveTotal)
      : method === 'cash'
        ? Number(paidInput) || 0
        : effectiveTotal

  const change = Math.max(0, paid - effectiveTotal)
  const shortfall = Math.max(0, effectiveTotal - paid)

  const quickAmounts = useMemo(() => {
    const raw = [effectiveTotal, Math.ceil(effectiveTotal / 5000) * 5000, 50000, 100000, 150000, 200000]
    return [...new Set(raw.filter((value) => value >= effectiveTotal && value > 0))].sort((a, b) => a - b).slice(0, 5)
  }, [effectiveTotal])

  function handleClose() {
    if (processing) return
    onClose?.()
  }

  async function handlePay() {
    if (processing || completed) return
    if (method !== 'rumah' && method === 'cash' && paid < effectiveTotal) {
      toast.error('Nominal pembayaran kurang dari total.')
      return
    }
    setProcessing(true)
    try {
      const sale = await api.createSale({
        items: (lines || []).map((line) => ({ productId: line.productId, qty: line.qty })),
        discount: method === 'rumah' && rumahPricing !== 'normal' ? 0 : discount,
        taxRate: method === 'rumah' && rumahPricing !== 'normal' ? 0 : taxRate,
        shipping: method === 'rumah' ? 0 : shipping,
        paymentMethod: method,
        priceTier,
        wholesaleMinQty: Number(settings?.wholesaleMinQty) || 20,
        internalWholesalePrice: Number(settings?.internalWholesalePrice ?? 40000),
        internalCostPrice: Number(settings?.internalCostPrice ?? 35000),
        defaultCostPrice: Number(settings?.defaultCostPrice ?? 35000),
        rumahPricing: method === 'rumah' ? rumahPricing : null,
        paid,
        customerName: method === 'rumah' ? (customerName || 'Owner (Rumah)') : customerName,
        note: method === 'rumah' ? (note ? `${note} · [Ambilan Rumah]` : rumahNote) : note,
        cashier,
        salesPersonId: method === 'rumah' || priceTier === 'rumah' ? '' : salesPersonId,
        salesPersonName: method === 'rumah' || priceTier === 'rumah' ? '' : salesPersonName,
        salesFeeRetail,
        salesFeeWholesale,
        salesFeeInternal: Number(settings?.salesFeeInternal ?? 0),
        magatiFeeRetail: Number(settings?.magatiFeeRetail ?? 5000),
        magatiFeeWholesale: Number(settings?.magatiFeeWholesale ?? 2000),
        magatiFeeInternal: Number(settings?.magatiFeeInternal ?? 5000),
        defaultSalesName: settings?.defaultSalesName || '',
      })
      setCompleted(sale)
      onSuccess?.(sale)
      toast.success(method === 'rumah' ? 'Ambilan rumah berhasil dicatat' : 'Pembayaran berhasil disimpan')
    } catch (error) {
      console.error('[PaymentDialog] Error saat membuat transaksi:', error)
      toast.error(error?.message || 'Gagal menyimpan transaksi')
    } finally {
      setProcessing(false)
    }
  }

  const receiptText = completed ? buildReceiptText(completed, settings) : ''

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={completed ? 'Transaksi berhasil' : 'Pembayaran'}
      description={
        completed
          ? `${completed.invoiceNo} · ${formatRupiah(completed.total)}`
          : `${itemCount} item · ${formatRupiah(effectiveTotal)}`
      }
      size="md"
      hideClose={processing}
      footer={
        completed ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="md" onClick={() => window.print()} icon={Printer}>
              Cetak struk
            </Button>
            <Button
              as="a"
              href={whatsappLink(receiptText)}
              target="_blank"
              rel="noreferrer"
              size="md"
              icon={Share2}
            >
              WhatsApp
            </Button>
            <Button size="md" className="col-span-2" onClick={handleClose}>
              Transaksi baru
            </Button>
          </div>
        ) : (
          <Button
            size="lg"
            className={cn('w-full', method === 'rumah' ? 'bg-rose-600 hover:bg-rose-700 text-white' : '')}
            onClick={handlePay}
            loading={processing}
            icon={CheckCircle2}
            disabled={method !== 'rumah' && method === 'cash' && paid < effectiveTotal}
          >
            {method === 'rumah'
              ? rumahPricing === 'free'
                ? 'Catat ambilan rumah (Rp 0)'
                : rumahPricing === 'owner'
                  ? `Catat transaksi rumah · ${formatRupiah(totalCost)}`
                  : rumahPricing === 'cost'
                    ? `Catat bayar modal · ${formatRupiah(totalCost)}`
                    : `Catat bayar normal · ${formatRupiah(total)}`
              : `Selesaikan pembayaran · ${formatRupiah(effectiveTotal)}`}
          </Button>
        )
      }
    >
      {completed ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
              <CheckCircle2 size={32} />
            </span>
            <p className="mt-4 text-lg font-extrabold text-slate-900">
              {formatRupiah(completed.total)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {completed.paymentMethod === 'rumah' && Number(completed.paid) === 0 ? (
                <span>Ambilan Rumah (Owner) · Hanya dicatat (Rp 0 masuk kas)</span>
              ) : (
                <>
                  Dibayar {formatRupiah(completed.paid)} · Kembali{' '}
                  <span className="font-bold text-emerald-600">{formatRupiah(completed.change)}</span>
                </>
              )}
            </p>
            {completed.customerName ? (
              <p className="mt-1 text-[11px] text-slate-400">Pelanggan: {completed.customerName}</p>
            ) : null}
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl bg-slate-100/80 p-3">
            <ReceiptView sale={completed} settings={settings} />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-ink-900 to-ink-800 p-4 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Total tagihan
                </p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight">{formatRupiah(total)}</p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-brand-300">
                <Wallet size={21} />
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
              <span>{itemCount} item</span>
              {discount > 0 ? <span>Diskon {formatRupiah(discount)}</span> : null}
              {taxRate > 0 ? <span>PPN {taxRate}%</span> : null}
              {shipping > 0 ? <span>Ongkir {formatRupiah(shipping)}</span> : null}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Metode pembayaran</p>
              <span className="text-[10px] text-slate-400">Pilih Tunai (Kasir) atau Transfer (Owner)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {METHODS.map((item) => {
                const active = method === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMethod(item.id)
                      if (item.id !== 'cash') setPaidInput('')
                    }}
                    className={cn(
                      'flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition',
                      active
                        ? item.active
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                    )}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      <item.icon size={15} />
                      {item.label}
                    </div>
                    <span className="mt-1 text-[10px] leading-tight text-slate-500">
                      {item.subtitle}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Helper penjelasan arus kas modal admin vs transfer owner */}
            <div className="mt-2.5">
              {method === 'cash' ? (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900">
                  <Banknote size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-bold">Uang Fisik Diterima Kasir / Admin</p>
                    <p className="text-[11px] text-emerald-800">
                      Uang modal fisik tercatat terisi di buku kas karena uang dipegang oleh admin.
                    </p>
                  </div>
                </div>
              ) : method === 'transfer' ? (
                <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs text-sky-900">
                  <ArrowRightLeft size={15} className="mt-0.5 shrink-0 text-sky-600" />
                  <div>
                    <p className="font-bold">Uang Langsung Masuk Rekening Owner</p>
                    <p className="text-[11px] text-sky-800">
                      Admin hanya mencatat transaksi. Uang modal <span className="font-bold underline">tidak masuk ke buku kas admin</span> karena diterima langsung oleh owner.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {method === 'rumah' ? (
            <div className="space-y-3 rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-4">
              <div className="flex items-center gap-2 text-rose-800">
                <Home size={18} className="shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">Opsi Ambilan Pemilik / Rumah</span>
              </div>
              <p className="text-[11px] leading-relaxed text-rose-700">
                Harga disamakan dengan <span className="font-bold">modal</span>, <span className="font-bold">tanpa fee Magati &amp; Sales</span>, serta{' '}
                <span className="font-bold underline">langsung memotong stok fisik</span>. Karena Rumah = Owner, default hanya ditulis transaksinya (tidak menambah kas admin).
              </p>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Skema Pembukuan Rumah</p>
                <div className={cn('grid gap-2', total > totalCost ? 'grid-cols-3' : 'grid-cols-2')}>
                  <button
                    type="button"
                    onClick={() => setRumahPricing('owner')}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition',
                      rumahPricing === 'owner'
                        ? 'border-rose-500 bg-white shadow-sm ring-2 ring-rose-500/20 text-rose-700 font-bold'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white',
                    )}
                  >
                    <span className="text-xs">Catat Saja (Owner)</span>
                    <span className="mt-0.5 text-[11px] font-extrabold text-rose-600">
                      {formatRupiah(totalCost)} · Non-Kas
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRumahPricing('cost')}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition',
                      rumahPricing === 'cost'
                        ? 'border-rose-500 bg-white shadow-sm ring-2 ring-rose-500/20 text-rose-700 font-bold'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white',
                    )}
                  >
                    <span className="text-xs">Bayar Modal ke Kasir</span>
                    <span className="mt-0.5 text-[11px] font-extrabold text-slate-800">{formatRupiah(totalCost)}</span>
                  </button>

                  {total > totalCost ? (
                    <button
                      type="button"
                      onClick={() => setRumahPricing('normal')}
                      className={cn(
                        'flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition',
                        rumahPricing === 'normal'
                          ? 'border-rose-500 bg-white shadow-sm ring-2 ring-rose-500/20 text-rose-700 font-bold'
                          : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white',
                      )}
                    >
                      <span className="text-xs">Bayar Normal</span>
                      <span className="mt-0.5 text-[11px] font-extrabold text-slate-800">{formatRupiah(total)}</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="rumah-note" className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan Ambilan Rumah
                </label>
                <input
                  id="rumah-note"
                  type="text"
                  value={rumahNote}
                  onChange={(e) => setRumahNote(e.target.value)}
                  placeholder="Contoh: Keperluan dapur rumah, konsumsi keluarga..."
                  className="h-10 w-full rounded-xl border border-rose-200 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-4 focus:ring-rose-500/10"
                />
              </div>

              <div className="space-y-1 rounded-xl bg-white p-2.5 text-xs ring-1 ring-rose-200">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Nilai Transaksi (Modal):</span>
                  <span className="font-extrabold text-slate-800">{formatRupiah(effectiveTotal)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Masuk Kas Admin:</span>
                  <span className="font-bold text-rose-600">
                    {rumahPricing === 'owner' || rumahPricing === 'free' ? 'Rp 0 (Hanya Dicatat)' : formatRupiah(paid)}
                  </span>
                </div>
              </div>
            </div>
          ) : method === 'cash' ? (
            <div className="space-y-2.5">
              <RupiahInput
                id="paid-amount"
                label="Uang diterima"
                inputSize="lg"
                value={paidInput}
                onValueChange={setPaidInput}
                placeholder="0"
                autoFocus
                className="text-right"
              />
              <div className="flex flex-wrap gap-1.5">
                {quickAmounts.map((amount, index) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setPaidInput(String(amount))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {index === 0 ? 'Uang pas' : formatRupiah(amount)}
                  </button>
                ))}
              </div>
              <div
                className={
                  shortfall > 0 && paidInput
                    ? 'flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-xs ring-1 ring-inset ring-amber-200'
                    : 'flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5 text-xs ring-1 ring-inset ring-emerald-200'
                }
              >
                <span className={shortfall > 0 && paidInput ? 'font-medium text-amber-700' : 'font-medium text-emerald-700'}>
                  {shortfall > 0 && paidInput ? 'Kurang bayar' : 'Kembalian'}
                </span>
                <span
                  className={
                    shortfall > 0 && paidInput
                      ? 'font-extrabold text-amber-800'
                      : 'font-extrabold text-emerald-700'
                  }
                >
                  {formatRupiah(shortfall > 0 && paidInput ? shortfall : change)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-600" />
              <p className="text-[11px] leading-relaxed text-slate-600">
                Pastikan pembayaran via {METHODS.find((item) => item.id === method)?.label} sudah
                diterima sebelum menyelesaikan transaksi. Nominal dibayar otomatis sama dengan total.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

import { useMemo, useState } from 'react'
import { endOfMonth, startOfMonth, subDays } from 'date-fns'
import {
  Boxes,
  Download,
  FileSpreadsheet,
  Home,
  Landmark,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '../context/StoreContext'
import {
  categoryBreakdown,
  dailySeries,
  paymentBreakdown,
  summarize,
  topProducts,
} from '../lib/analytics'
import { PAYMENT_METHODS, paymentLabel } from '../lib/constants'
import { dateKey, formatCompact, formatDate, formatNumber, formatRupiah } from '../lib/format'
import { exportFinancialReportExcel, exportFinanceTemplateExcel, exportSalesReportExcel } from '../lib/excel'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeading,
  StatCard,
} from '../components/ui'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const PRESETS = [
  { id: 'today', label: 'Hari ini' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: 'month', label: 'Bulan ini' },
  { id: 'custom', label: 'Kustom' },
]

const METHOD_COLORS = {
  cash: '#10b981',
  qris: '#8b5cf6',
  transfer: '#0ea5e9',
  card: '#f59e0b',
  rumah: '#f43f5e',
}

const CATEGORY_COLORS = ['#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#f43f5e', '#64748b']

function ReportTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
      <p className="text-xs font-bold text-slate-900">{label}</p>
      <div className="mt-1.5 space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-500">Omzet</span>
          <span className="font-bold text-brand-700">{formatRupiah(point.omzet)}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-500">Laba</span>
          <span className="font-semibold text-violet-600">{formatRupiah(point.laba)}</span>
        </div>
        {point.ongkir > 0 ? (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500">Ongkir</span>
            <span className="font-semibold text-emerald-600">{formatRupiah(point.ongkir)}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-500">Transaksi</span>
          <span className="font-semibold text-slate-700">{point.transaksi}</span>
        </div>
      </div>
    </div>
  )
}

function rangeForPreset(preset) {
  const now = new Date()
  if (preset === 'today') return { from: dateKey(now), to: dateKey(now) }
  if (preset === '7d') return { from: dateKey(subDays(now, 6)), to: dateKey(now) }
  if (preset === 'month') return { from: dateKey(startOfMonth(now)), to: dateKey(endOfMonth(now)) }
  return { from: dateKey(subDays(now, 29)), to: dateKey(now) }
}

export default function Reports() {
  const { sales, products, financeRecords, settings, loadingSales, loadingProducts } = useStore()
  const [preset, setPreset] = useState('30d')
  const [range, setRange] = useState(() => rangeForPreset('30d'))

  const filtered = useMemo(
    () =>
      sales.filter((sale) => {
        const key = sale.dateKey || dateKey(sale.createdAt)
        return key >= range.from && key <= range.to
      }),
    [sales, range],
  )

  const summary = useMemo(() => summarize(filtered), [filtered])
  const series = useMemo(
    () =>
      dailySeries(
        filtered,
        new Date(`${range.from}T00:00:00`),
        new Date(`${range.to}T23:59:59`),
      ),
    [filtered, range],
  )
  const payments = useMemo(() => paymentBreakdown(filtered), [filtered])
  const categories = useMemo(() => categoryBreakdown(filtered).slice(0, 6), [filtered])
  const bestSellers = useMemo(() => topProducts(filtered, 8), [filtered])
  const paymentTotal = payments.reduce((sum, entry) => sum + entry.value, 0)
  const categoryTotal = categories.reduce((sum, entry) => sum + entry.value, 0)
  const margin = summary.revenue > 0 ? (summary.profit / summary.revenue) * 100 : 0

  // Perhitungan Saldo Kas (Magati), Uang Modal & Persediaan Stok Real-Time
  const initialCash = Number(settings?.initialCash) || 0
  const validSales = useMemo(() => filtered.filter((s) => s.status !== 'void'), [filtered])

  const rumahSales = useMemo(() => validSales.filter((s) => s.paymentMethod === 'rumah'), [validSales])
  const totalRumahCashIn = useMemo(() => rumahSales.reduce((sum, s) => sum + (Number(s.paid) || 0), 0), [rumahSales])
  const totalRumahCogs = useMemo(
    () =>
      rumahSales.reduce(
        (sum, s) =>
          sum +
          (s.items || []).reduce(
            (acc, item) => acc + (Number(item.cost) || 0) * (Number(item.qty) || 0),
            0,
          ),
        0,
      ),
    [rumahSales],
  )

  const { endingCash, endingModal } = useMemo(() => {
    const salesShippingMap = {}
    ;(sales || []).forEach((s) => {
      if (s?.id && Number(s.shipping) > 0) salesShippingMap[s.id] = Number(s.shipping)
    })

    const sorted = [...(financeRecords || [])].sort((a, b) => {
      const timeA = new Date(a.date || a.createdAt || 0).getTime()
      const timeB = new Date(b.date || b.createdAt || 0).getTime()
      return timeA - timeB
    })

    let currentCash = initialCash
    let currentModal = 0

    sorted.forEach((rec) => {
      const outD = Number(rec.outDus) || 0
      const isRumah =
        rec.type === 'rumah' ||
        rec.sourceType === 'rumah' ||
        rec.priceTier === 'rumah' ||
        rec.paymentMethod === 'rumah' ||
        rec.customerNote?.toLowerCase() === 'rumah' ||
        rec.customerNote?.toLowerCase().includes('rumah')
      const estimatedCost = outD * Number(settings?.internalCostPrice ?? settings?.defaultCostPrice ?? 35000)
      const omz = isRumah
        ? Number(rec.omzet) > 0
          ? Number(rec.omzet)
          : Number(rec.uangModal) > 0
            ? Number(rec.uangModal)
            : estimatedCost
        : Number(rec.omzet) || 0
      const mag = Number(rec.magatiFee) || 0
      const mod = Number(rec.uangModal) || 0
      const tf = Number(rec.tfSaldo) || 0
      const ongk =
        rec.ongkir !== undefined
          ? Number(rec.ongkir) || 0
          : rec.sourceId
            ? salesShippingMap[rec.sourceId] || 0
            : 0
      const ongkIn =
        rec.ongkirIn !== undefined
          ? Number(rec.ongkirIn) || 0
          : rec.sourceId && salesShippingMap[rec.sourceId]
            ? salesShippingMap[rec.sourceId]
            : rec.type === 'sale' || rec.sourceType === 'sale'
              ? ongk
              : 0
      const outK = Number(rec.cashOut) || 0

      if (mag > 0) {
        currentCash += mag + tf + ongkIn - outK - ongk
      } else if (omz > 0 && !isRumah) {
        currentCash += omz + tf + ongkIn - outK - ongk
      } else {
        currentCash += tf + ongkIn - outK - ongk
      }

      const isTransferTx =
        rec.paymentMethod === 'transfer' ||
        (!rec.paymentMethod && String(rec.customerNote || '').toLowerCase().includes('transfer'))
      const isTunaiTx =
        !isRumah && !isTransferTx && (rec.paymentMethod === 'cash' || mod > 0 || (rec.type === 'sale' && omz > 0))
      const transferModalCut = isTransferTx && mag > 0 ? mag : 0
      const modalIn = isTunaiTx ? (mod > 0 ? mod : Math.max(0, omz - ongk - mag)) : 0
      currentModal += isTransferTx ? -transferModalCut : modalIn
    })

    return { endingCash: currentCash, endingModal: currentModal }
  }, [financeRecords, sales, initialCash, settings])

  const currentTotalStockQty = useMemo(
    () => (products || []).reduce((sum, p) => sum + (Number(p.stock) || 0), 0),
    [products],
  )
  const currentStockValuation = useMemo(
    () => (products || []).reduce((sum, p) => sum + (Number(p.stock) || 0) * (Number(p.cost) || 0), 0),
    [products],
  )

  const totalQtySoldInPeriod = useMemo(
    () =>
      validSales.reduce(
        (sum, s) => sum + (s.items || []).reduce((acc, item) => acc + (Number(item.qty) || 0), 0),
        0,
      ),
    [validSales],
  )
  const totalCogsSoldInPeriod = useMemo(
    () =>
      validSales.reduce(
        (sum, s) =>
          sum +
          (s.items || []).reduce(
            (acc, item) => acc + (Number(item.cost) || 0) * (Number(item.qty) || 0),
            0,
          ),
        0,
      ),
    [validSales],
  )

  const initialStockQty = currentTotalStockQty + totalQtySoldInPeriod
  const initialStockValuation = currentStockValuation + totalCogsSoldInPeriod

  function applyPreset(next) {
    setPreset(next)
    if (next !== 'custom') setRange(rangeForPreset(next))
  }

  async function handleExportSales() {
    if (!filtered.length) {
      toast.info('Tidak ada transaksi pada periode ini.')
      return
    }
    try {
      await exportSalesReportExcel(filtered, range.from, range.to, settings)
      toast.success('Laporan Penjualan (.xlsx) berhasil diunduh')
    } catch (err) {
      toast.error('Gagal membuat laporan penjualan Excel')
    }
  }

  async function handleExportFinancial() {
    try {
      await exportFinancialReportExcel({
        sales: filtered,
        products,
        fromLabel: range.from,
        toLabel: range.to,
        settings,
      })
      toast.success('Laporan Keuangan & Stok (.xlsx) berhasil diunduh')
    } catch (err) {
      toast.error('Gagal membuat laporan keuangan Excel')
    }
  }

  async function handleExportTemplate() {
    try {
      await exportFinanceTemplateExcel({
        records: financeRecords,
        sales,
        settings,
        period: settings?.reportPeriod || `BULAN ${formatDate(`${range.from}T00:00:00`, 'MMMM yyyy').toUpperCase()}`,
        productTitle: settings?.reportProductTitle || settings?.storeName || 'LAPORAN KEUANGAN',
      })
      toast.success('Laporan Saldo & Keluar Masuk (.xlsx) berhasil diunduh')
    } catch (err) {
      toast.error('Gagal membuat laporan Excel')
    }
  }

  return (
    <div className="space-y-4">
      <PageHeading
        title="Laporan & Keuangan"
        description={`Periode ${formatDate(`${range.from}T00:00:00`, 'dd MMM yyyy')} – ${formatDate(`${range.to}T00:00:00`, 'dd MMM yyyy')}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="md" icon={FileSpreadsheet} onClick={handleExportSales}>
              Laporan Penjualan (.xlsx)
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={Download}
              className="border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              onClick={handleExportTemplate}
            >
              Laporan Saldo & Keluar Masuk (.xlsx)
            </Button>
          </div>
        }
      />

      {/* Box Posisi Kas & Persediaan Stok Real-time */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-3.5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 text-emerald-800">
              <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Saldo Kas Magati</span>
              <Wallet size={16} className="shrink-0 text-emerald-600" />
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
              {formatRupiah(endingCash)}
            </p>
          </div>
          <div className="mt-2.5 space-y-1 border-t border-emerald-200/60 pt-2 text-[11px] text-slate-600">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">Saldo Awal</span>
              <span className="shrink-0 whitespace-nowrap font-bold text-slate-800">{formatRupiah(initialCash)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">Uang Modal Bersih</span>
              <span className="shrink-0 whitespace-nowrap font-bold text-sky-700">{formatRupiah(endingModal)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-500/10 to-indigo-500/5 p-3.5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 text-sky-800">
              <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Saldo Awal Stok</span>
              <Boxes size={16} className="shrink-0 text-sky-600" />
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
              {formatRupiah(initialStockValuation)}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-sky-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">Volume Awal</span>
            <span className="shrink-0 whitespace-nowrap font-bold text-sky-700">{formatNumber(initialStockQty)} Pcs</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-500/10 to-purple-500/5 p-3.5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 text-violet-800">
              <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Sisa Nilai Stok</span>
              <ShoppingBag size={16} className="shrink-0 text-violet-600" />
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
              {formatRupiah(currentStockValuation)}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-violet-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">Sisa Fisik</span>
            <span className="shrink-0 whitespace-nowrap font-bold text-violet-700">{formatNumber(currentTotalStockQty)} Pcs</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-500/10 to-pink-500/5 p-3.5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 text-rose-800">
              <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Ambilan Rumah</span>
              <Home size={16} className="shrink-0 text-rose-600" />
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
              {formatRupiah(totalRumahCogs)}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-rose-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">{rumahSales.length} transaksi</span>
            <span className="shrink-0 whitespace-nowrap font-bold text-rose-700">Kas: {formatRupiah(totalRumahCashIn)}</span>
          </div>
        </div>
      </div>

      <Card className="p-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                className={
                  preset === item.id
                    ? 'shrink-0 rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-slate-900 shadow-sm'
                    : 'shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-slate-500 transition hover:text-slate-800'
                }
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={range.from}
              onChange={(event) => {
                setPreset('custom')
                setRange((prev) => ({ ...prev, from: event.target.value }))
              }}
              className="h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/10 sm:w-36"
              aria-label="Dari tanggal"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              type="date"
              value={range.to}
              onChange={(event) => {
                setPreset('custom')
                setRange((prev) => ({ ...prev, to: event.target.value }))
              }}
              className="h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/10 sm:w-36"
              aria-label="Sampai tanggal"
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Omzet bersih"
          value={formatRupiah(summary.revenue)}
          icon={Wallet}
          loading={loadingSales}
          hint="Tidak termasuk pajak & ongkir"
        />
        <StatCard
          label="Laba kotor"
          value={formatRupiah(summary.profit)}
          icon={TrendingUp}
          tone="violet"
          loading={loadingSales}
          hint={`Margin ${margin.toFixed(1)}%`}
        />
        <StatCard
          label="Total ongkir"
          value={formatRupiah(summary.shipping || 0)}
          icon={Truck}
          tone="emerald"
          loading={loadingSales}
          hint={summary.shipping > 0 ? 'Biaya kirim terkumpul' : 'Belum ada ongkir'}
        />
        <StatCard
          label="Transaksi lunas"
          value={formatNumber(summary.count)}
          icon={ReceiptText}
          tone="sky"
          loading={loadingSales}
          hint={`${summary.voidCount} void`}
        />
        <StatCard
          label="Item terjual"
          value={formatNumber(summary.items)}
          icon={ShoppingBag}
          tone="amber"
          loading={loadingSales}
          hint={`Rata-rata ${formatRupiah(summary.average)}`}
        />
        <StatCard
          label="Pajak terkumpul"
          value={formatRupiah(summary.tax)}
          icon={Landmark}
          tone="slate"
          loading={loadingSales}
          hint={`Diskon ${formatRupiah(summary.discount)}`}
        />
      </div>

      <Card>
        <CardHeader
          title="Omzet & laba harian"
          description="Perbandingan pendapatan bersih dan laba kotor per hari"
          icon={TrendingUp}
          action={<Badge tone="slate">{series.length} hari</Badge>}
        />
        <div className="px-2 pb-4 pt-5 sm:px-4">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={series} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="reportOmzet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="reportLaba" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={formatCompact}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickLine={false}
                axisLine={false}
                width={46}
              />
              <Tooltip content={<ReportTooltip />} cursor={{ stroke: '#cbd5e1', strokeDasharray: '4 4' }} />
              <Area type="monotone" dataKey="omzet" stroke="#059669" strokeWidth={2.5} fill="url(#reportOmzet)" />
              <Area type="monotone" dataKey="laba" stroke="#8b5cf6" strokeWidth={2} fill="url(#reportLaba)" />
            </AreaChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand-600" /> Omzet
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet-500" /> Laba kotor
            </span>
            {summary.count === 0 ? (
              <span className="text-amber-600">Belum ada transaksi pada periode ini</span>
            ) : null}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader
            title="Produk terlaris"
            description="Kontribusi omzet dan laba per produk"
            icon={Boxes}
          />
          <div className="mt-3 overflow-x-auto">
            {bestSellers.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="Belum ada data penjualan"
                description="Produk terlaris muncul setelah ada transaksi pada periode ini."
                className="py-10"
              />
            ) : (
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="border-y border-slate-100 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Produk</th>
                    <th className="px-3 py-2.5 text-right">Terjual</th>
                    <th className="px-3 py-2.5 text-right">Omzet</th>
                    <th className="px-3 py-2.5 text-right">Laba</th>
                    <th className="px-4 py-2.5 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bestSellers.map((product, index) => (
                    <tr key={product.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm">
                            {product.emoji}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">
                              <span className="mr-1 text-slate-400">#{index + 1}</span>
                              {product.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums font-semibold text-slate-700">
                        {formatNumber(product.qty)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-600">
                        {formatRupiah(product.revenue)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums font-semibold text-emerald-700">
                        {formatRupiah(product.profit)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap tabular-nums text-[10px] font-semibold text-slate-500">
                        {product.revenue > 0
                          ? `${((product.profit / product.revenue) * 100).toFixed(0)}%`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Metode pembayaran" description="Distribusi nilai transaksi" icon={Wallet} />
            <div className="space-y-3 p-5">
              {payments.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-slate-400">Belum ada transaksi.</p>
              ) : (
                payments.map((entry) => {
                  const percent = paymentTotal > 0 ? (entry.value / paymentTotal) * 100 : 0
                  return (
                    <div key={entry.id}>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-semibold text-slate-600">{paymentLabel(entry.id)}</span>
                        <span className="shrink-0 whitespace-nowrap tabular-nums text-slate-500">
                          {formatRupiah(entry.value)} · {percent.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(3, percent)}%`,
                            background: METHOD_COLORS[entry.id] || '#94a3b8',
                          }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
              {payments.length > 0 ? (
                <p className="border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                  Total {formatRupiah(paymentTotal)} dari {summary.count} transaksi
                </p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Kategori produk" description="Kontribusi omzet per kategori" icon={Boxes} />
            <div className="space-y-3 p-5">
              {categories.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-slate-400">Belum ada transaksi.</p>
              ) : (
                categories.map((entry, index) => {
                  const percent = categoryTotal > 0 ? (entry.value / categoryTotal) * 100 : 0
                  return (
                    <div key={entry.name}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-600">{entry.name}</span>
                        <span className="text-slate-500">{percent.toFixed(0)}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(3, percent)}%`,
                            background: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                          }}
                        />
                      </div>
                      <p className="mt-0.5 whitespace-nowrap text-[10px] text-slate-400">
                        {entry.qty} item · {formatRupiah(entry.value)}
                      </p>
                    </div>
                  )
                })
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <Badge tone="green" className="whitespace-nowrap">Omzet {formatRupiah(summary.gross)}</Badge>
          <span className="whitespace-nowrap">Pajak {formatRupiah(summary.tax)}</span>
          <span className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">Ongkir {formatRupiah(summary.shipping || 0)}</span>
          <span className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">HPP {formatRupiah(summary.cogs)}</span>
          <span className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">Diskon {formatRupiah(summary.discount)}</span>
          <span className="ml-auto whitespace-nowrap text-[10px] text-slate-400">
            {filtered.length} transaksi · {PAYMENT_METHODS.length} metode pembayaran
          </span>
        </div>
      </Card>
    </div>
  )
}

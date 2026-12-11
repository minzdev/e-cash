import { useMemo, useState } from 'react'
import {
  Banknote,
  Boxes,
  Calendar,
  CheckCircle2,
  DollarSign,
  Download,
  Edit2,
  FileSpreadsheet,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '../context/StoreContext'
import { api } from '../lib/api'
import { formatNumber, formatRupiah, dateKey, toDate } from '../lib/format'
import { exportFinanceTemplateExcel } from '../lib/excel'
import MonthYearFilter from '../components/MonthYearFilter'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Modal,
  PageHeading,
  RupiahInput,
  Select,
} from '../components/ui'

export default function Finance() {
  const { settings, financeRecords, sales, loadingFinanceRecords } = useStore()

  // State Dialog Form CRUD Mutasi
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [savingRecord, setSavingRecord] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // State Dialog Pengaturan Parameter Keuangan
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState({
    initialCash: settings?.initialCash ?? 0,
    initialStockPcs: settings?.initialStockPcs ?? 0,
    magatiFeePerPcs: settings?.magatiFeePerPcs ?? 2000,
    salesFeePerPcs: settings?.salesFeePerPcs ?? 0,
    defaultSalesName: settings?.defaultSalesName || '',
    reportProductTitle: settings?.reportProductTitle || '',
    reportPeriod: settings?.reportPeriod || '',
  })

  // State Filter & Pencarian
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [bucketFilter, setBucketFilter] = useState('all') // 'all' | 'magati' | 'modal'

  // Filter rentang Bulan dan Tahun
  const [selectedMonth, setSelectedMonth] = useState('all')
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()))

  // Daftar tahun unik dari financeRecords
  const availableYears = useMemo(() => {
    return Array.from(
      new Set(
        (financeRecords || []).map((r) => {
          const d = toDate(r.date || r.createdAt)
          return d ? d.getFullYear() : new Date().getFullYear()
        })
      )
    )
  }, [financeRecords])

  // Form Record Mutasi Kas/Stok
  const [recordForm, setRecordForm] = useState({
    date: dateKey(new Date()),
    keterangan: settings?.defaultSalesName || '',
    type: 'sale', // 'sale' | 'rumah' | 'tf_saldo' | 'cash_out' | 'in_dus'
    inDus: 0,
    outDus: 0,
    outBnsDus: 0,
    omzet: 0,
    magatiFee: 0,
    salesFee: 0,
    uangModal: 0,
    tfSaldo: 0,
    ongkirIn: 0,
    ongkir: 0,
    cashOut: 0,
    customerNote: '',
  })

  // Sinkronisasi form pengaturan ketika modal dibuka
  function openSettingsModal() {
    setSettingsForm({
      initialCash: settings?.initialCash ?? 0,
      initialStockPcs: settings?.initialStockPcs ?? 0,
      retailPrice: settings?.retailPrice ?? 50000,
      wholesalePrice: settings?.wholesalePrice ?? 45000,
      internalWholesalePrice: settings?.internalWholesalePrice ?? 40000,
      internalCostPrice: settings?.internalCostPrice ?? 35000,
      wholesaleMinQty: settings?.wholesaleMinQty ?? 20,
      magatiFeeRetail: settings?.magatiFeeRetail ?? 5000,
      magatiFeeWholesale: settings?.magatiFeeWholesale ?? 2000,
      magatiFeeInternal: settings?.magatiFeeInternal ?? 5000,
      magatiFeePerPcs: settings?.magatiFeeWholesale ?? 2000,
      salesFeeRetail: settings?.salesFeeRetail ?? 5000,
      salesFeeWholesale: settings?.salesFeeWholesale ?? 3000,
      salesFeeInternal: settings?.salesFeeInternal ?? 0,
      salesFeePerPcs: settings?.salesFeeWholesale ?? 3000,
      defaultSalesName: settings?.defaultSalesName || '',
      reportProductTitle: settings?.reportProductTitle || '',
      reportPeriod: settings?.reportPeriod || '',
    })
    setSettingsOpen(true)
  }

  // Simpan Pengaturan Parameter
  async function handleSaveSettings() {
    setSavingSettings(true)
    try {
      await api.saveSettings({
        ...settings,
        initialCash: Number(settingsForm.initialCash) || 0,
        initialStockPcs: Number(settingsForm.initialStockPcs) || 0,
        retailPrice: Number(settingsForm.retailPrice) || 50000,
        wholesalePrice: Number(settingsForm.wholesalePrice) || 45000,
        internalWholesalePrice: Number(settingsForm.internalWholesalePrice ?? 40000),
        internalCostPrice: Number(settingsForm.internalCostPrice ?? 35000),
        wholesaleMinQty: Number(settingsForm.wholesaleMinQty) || 20,
        magatiFeeRetail: Number(settingsForm.magatiFeeRetail) || 5000,
        magatiFeeWholesale: Number(settingsForm.magatiFeeWholesale) || 2000,
        magatiFeeInternal: Number(settingsForm.magatiFeeInternal ?? 5000),
        magatiFeePerPcs: Number(settingsForm.magatiFeeWholesale) || 2000,
        salesFeeRetail: Number(settingsForm.salesFeeRetail) || 5000,
        salesFeeWholesale: Number(settingsForm.salesFeeWholesale) || 3000,
        salesFeeInternal: Number(settingsForm.salesFeeInternal ?? 0),
        salesFeePerPcs: Number(settingsForm.salesFeeWholesale) || 3000,
        defaultSalesName: settingsForm.defaultSalesName.trim(),
        reportProductTitle: settingsForm.reportProductTitle.trim(),
        reportPeriod: settingsForm.reportPeriod.trim(),
      })
      toast.success('Pengaturan parameter keuangan berhasil disimpan')
      setSettingsOpen(false)
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan pengaturan')
    } finally {
      setSavingSettings(false)
    }
  }

  // Buka Modal Tambah Record
  function handleOpenCreate() {
    setEditingRecord(null)
    setRecordForm({
      date: dateKey(new Date()),
      keterangan: settings?.defaultSalesName || '',
      type: 'sale',
      inDus: 0,
      outDus: 0,
      outBnsDus: 0,
      omzet: 0,
      magatiFee: 0,
      salesFee: 0,
      uangModal: 0,
      tfSaldo: 0,
      ongkirIn: 0,
      ongkir: 0,
      cashOut: 0,
      customerNote: '',
    })
    setModalOpen(true)
  }

  // Buka Modal Edit Record
  function handleOpenEdit(rec) {
    const resolvedOngkir = rec.ongkir !== undefined
      ? (Number(rec.ongkir) || 0)
      : (rec.sourceId ? (salesShippingMap[rec.sourceId] || 0) : 0)
    const resolvedOngkirIn = rec.ongkirIn !== undefined
      ? (Number(rec.ongkirIn) || 0)
      : (rec.sourceId && salesShippingMap[rec.sourceId]
          ? salesShippingMap[rec.sourceId]
          : (rec.type === 'sale' || rec.sourceType === 'sale' ? resolvedOngkir : 0))
    setEditingRecord(rec)
    setRecordForm({
      date: rec.date || dateKey(new Date()),
      keterangan: rec.keterangan || '',
      type: rec.type || 'sale',
      inDus: rec.inDus || 0,
      outDus: rec.outDus || 0,
      outBnsDus: rec.outBnsDus || 0,
      omzet: rec.omzet || 0,
      magatiFee: rec.magatiFee || 0,
      salesFee: rec.salesFee || 0,
      uangModal: rec.uangModal || 0,
      tfSaldo: rec.tfSaldo || 0,
      ongkirIn: resolvedOngkirIn,
      ongkir: resolvedOngkir,
      cashOut: rec.cashOut || 0,
      customerNote: rec.customerNote || '',
    })
    setModalOpen(true)
  }

  // Auto hitung fee Magati & Sales saat outDus berubah
  function handleOutDusChange(val) {
    const qty = Number(val) || 0
    const magatiPerPcs = Number(settings?.magatiFeePerPcs) || 2000
    const salesPerPcs = Number(settings?.salesFeePerPcs) || 0
    setRecordForm((prev) => ({
      ...prev,
      outDus: qty,
      magatiFee: qty * magatiPerPcs,
      salesFee: qty * salesPerPcs,
    }))
  }

  // Simpan / Update Record Mutasi
  async function handleSaveRecord() {
    if (!recordForm.keterangan?.trim()) {
      toast.error('Keterangan / nama pembawa wajib diisi.')
      return
    }

    setSavingRecord(true)
    try {
      const payload = {
        date: recordForm.date,
        keterangan: recordForm.keterangan.trim(),
        type: recordForm.type,
        inDus: Number(recordForm.inDus) || 0,
        outDus: Number(recordForm.outDus) || 0,
        outBnsDus: 0,
        omzet: Number(recordForm.omzet) || 0,
        magatiFee: Number(recordForm.magatiFee) || 0,
        salesFee: Number(recordForm.salesFee) || 0,
        uangModal: Number(recordForm.uangModal) || 0,
        tfSaldo: Number(recordForm.tfSaldo) || 0,
        ongkirIn: Number(recordForm.ongkirIn) || 0,
        ongkir: Number(recordForm.ongkir) || 0,
        cashOut: Number(recordForm.cashOut) || 0,
        customerNote: recordForm.customerNote?.trim() || '',
      }

      if (editingRecord?.id) {
        await api.updateFinanceRecord(editingRecord.id, payload)
        toast.success('Entri mutasi keuangan berhasil diperbarui')
      } else {
        await api.createFinanceRecord(payload)
        toast.success('Entri mutasi keuangan berhasil ditambahkan')
      }

      setModalOpen(false)
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan data')
    } finally {
      setSavingRecord(false)
    }
  }

  // Hapus Record Mutasi
  async function handleDeleteRecord() {
    if (!deleteConfirm?.id) return
    setDeleting(true)
    try {
      await api.deleteFinanceRecord(deleteConfirm.id)
      toast.success('Entri mutasi berhasil dihapus')
      setDeleteConfirm(null)
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus data')
    } finally {
      setDeleting(false)
    }
  }

  // Ekspor Excel Template Khusus Sesuai Gambar User
  async function handleExportExcel() {
    try {
      await exportFinanceTemplateExcel({
        records: financeRecords,
        sales,
        settings,
        period: settings?.reportPeriod,
        productTitle: settings?.reportProductTitle,
      })
      toast.success('Laporan Excel Saldo & Keluar Masuk berhasil diunduh')
    } catch (err) {
      toast.error('Gagal mengekspor file Excel')
    }
  }

  const salesShippingMap = useMemo(() => {
    const map = {}
    ;(sales || []).forEach((s) => {
      if (s?.id && Number(s.shipping) > 0) map[s.id] = Number(s.shipping)
    })
    return map
  }, [sales])

  // Urutkan dan Filter Records
  const sortedRecords = useMemo(() => {
    return [...financeRecords].sort((a, b) => {
      const timeA = new Date(a.date || a.createdAt || 0).getTime()
      const timeB = new Date(b.date || b.createdAt || 0).getTime()
      return timeA - timeB
    })
  }, [financeRecords])

  // Hitung running balances kas (Saldo Magati) & Uang Modal secara real-time
  const { tableRows, totals, endingCash, endingModal, endingStock } = useMemo(() => {
    const initialCash = Number(settings?.initialCash ?? 0)
    const initialStockPcs = Number(settings?.initialStockPcs ?? 0)

    let currentStock = initialStockPcs
    let currentCash = initialCash
    let currentModal = 0

    let sumInDus = 0
    let sumOutDus = 0
    let sumOmzet = 0
    let sumMagati = 0
    let sumTunaiMagati = 0
    let sumTransferMagatiCut = 0
    let sumSalesFee = 0
    let sumModal = 0
    let sumCashOmzetSelisih = 0
    let sumTfSaldo = 0
    let sumOngkirIn = 0
    let sumOngkir = 0
    let sumCashOut = 0

    const rows = sortedRecords.map((rec, index) => {
      const inD = Number(rec.inDus) || 0
      const outD = Number(rec.outDus) || 0
      const isRumah = rec.type === 'rumah' || rec.sourceType === 'rumah' || rec.priceTier === 'rumah' || rec.paymentMethod === 'rumah' || rec.customerNote?.toLowerCase() === 'rumah' || rec.customerNote?.toLowerCase().includes('rumah')
      
      // Jika transaksi rumah, nilai omzet yang dicatat dan ditampilkan adalah modal (cost), atau rec.omzet jika sudah terisi modal
      // Default modal per pcs jika tidak tercatat adalah 35000 (atau harga modal internal/produk)
      const estimatedCost = outD * (Number(settings?.internalCostPrice ?? settings?.defaultCostPrice ?? 35000))
      const omz = isRumah
        ? (Number(rec.omzet) > 0 ? Number(rec.omzet) : (Number(rec.uangModal) > 0 ? Number(rec.uangModal) : estimatedCost))
        : (Number(rec.omzet) || 0)
      const mag = Number(rec.magatiFee) || 0
      const sFee = Number(rec.salesFee) || 0
      const mod = Number(rec.uangModal) || 0
      const tf = Number(rec.tfSaldo) || 0
      const ongk = rec.ongkir !== undefined
        ? (Number(rec.ongkir) || 0)
        : (rec.sourceId ? (salesShippingMap[rec.sourceId] || 0) : 0)
      const ongkIn = rec.ongkirIn !== undefined
        ? (Number(rec.ongkirIn) || 0)
        : (rec.sourceId && salesShippingMap[rec.sourceId]
            ? salesShippingMap[rec.sourceId]
            : (rec.type === 'sale' || rec.sourceType === 'sale' ? ongk : 0))
      const outK = Number(rec.cashOut) || 0

      currentStock = currentStock + inD - outD

      // Akumulasi kas (Saldo Magati) sesuai template buku kas:
      // ongkirIn masuk dahulu sebelum ongkir keluar agar fee Magati tidak terpotong oleh ongkir transaksi
      const prevCash = currentCash
      if (mag > 0) {
        currentCash += mag + tf + ongkIn - outK - ongk
      } else if (omz > 0 && !isRumah) {
        currentCash += omz + tf + ongkIn - outK - ongk
      } else {
        currentCash += tf + ongkIn - outK - ongk
      }
      const magatiDelta = currentCash - prevCash

      // Rekonsiliasi Uang Modal di tangan admin:
      // - Tunai ke admin: menambah uang modal (mod, atau selisih omz - ongk - mag jika manual tanpa modal)
      // - Transfer ke owner: uang tidak ke admin, sehingga fee Magati langsung mengurangi Uang Modal (-mag)
      const isTransferTx =
        rec.paymentMethod === 'transfer' ||
        (!rec.paymentMethod && String(rec.customerNote || '').toLowerCase().includes('transfer'))
      const isTunaiTx = !isRumah && !isTransferTx && (rec.paymentMethod === 'cash' || mod > 0 || (rec.type === 'sale' && omz > 0))

      const transferModalCut = isTransferTx && mag > 0 ? mag : 0
      const modalIn = isTunaiTx ? (mod > 0 ? mod : Math.max(0, omz - ongk - mag)) : 0
      const modalDelta = isTransferTx ? -transferModalCut : modalIn
      currentModal += modalDelta

      if (isTransferTx && mag > 0) {
        sumTransferMagatiCut += mag
      } else if (mag > 0) {
        sumTunaiMagati += mag
      }
      if (isTunaiTx) {
        sumCashOmzetSelisih += Math.max(0, omz - ongk - mag)
      }

      sumInDus += inD
      sumOutDus += outD
      sumOmzet += omz
      sumMagati += mag
      sumSalesFee += sFee
      sumModal += modalIn
      sumTfSaldo += tf
      sumOngkirIn += ongkIn
      sumOngkir += ongk
      sumCashOut += outK

      return {
        ...rec,
        rowNumber: index + 1,
        omzet: omz,
        ongkirIn: ongkIn,
        ongkir: ongk,
        isRumah,
        isTransferTx,
        isTunaiTx,
        magatiDelta,
        modalDelta,
        transferModalCut,
        modalIn,
        runningStock: currentStock,
        runningCash: currentCash,
        runningModal: currentModal,
      }
    })

    return {
      tableRows: rows,
      totals: {
        inDus: sumInDus,
        outDus: sumOutDus,
        omzet: sumOmzet,
        magati: sumMagati,
        tunaiMagati: sumTunaiMagati,
        transferMagatiCut: sumTransferMagatiCut,
        salesFee: sumSalesFee,
        modal: sumModal,
        cashOmzetSelisih: sumCashOmzetSelisih,
        tfSaldo: sumTfSaldo,
        ongkirIn: sumOngkirIn,
        ongkir: sumOngkir,
        cashOut: sumCashOut,
      },
      endingCash: currentCash,
      endingModal: currentModal,
      endingStock: currentStock,
    }
  }, [sortedRecords, settings, salesShippingMap])

  // Filter baris untuk tampilan tabel UI (berdasarkan pencarian, tipe, dan periode bulan/tahun)
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tableRows.filter((row) => {
      const d = toDate(row.date || row.createdAt)
      if (d) {
        if (selectedYear !== 'all' && d.getFullYear() !== Number(selectedYear)) return false
        if (selectedMonth !== 'all' && d.getMonth() !== Number(selectedMonth)) return false
      }
      if (typeFilter === 'cash' && row.paymentMethod !== 'cash') return false
      if (typeFilter === 'transfer' && row.paymentMethod !== 'transfer') return false
      if (typeFilter === 'internal' && row.priceTier !== 'internal') return false
      if (typeFilter === 'sale' && row.type !== 'sale') return false
      if (typeFilter === 'rumah' && row.type !== 'rumah') return false
      if (typeFilter === 'tf_saldo' && (row.tfSaldo || 0) <= 0) return false
      if (typeFilter === 'sales_fee' && (row.salesFee || 0) <= 0) return false
      if (typeFilter === 'ongkir' && (row.ongkir || 0) <= 0 && (row.ongkirIn || 0) <= 0) return false
      if (typeFilter === 'cash_out' && (row.cashOut || 0) <= 0) return false
      if (typeFilter === 'in_dus' && (row.inDus || 0) <= 0) return false
      if (!q) return true
      return (
        String(row.keterangan || '').toLowerCase().includes(q) ||
        String(row.customerNote || '').toLowerCase().includes(q) ||
        String(row.date || '').toLowerCase().includes(q) ||
        String(row.paymentMethod || '').toLowerCase().includes(q)
      )
    })
  }, [tableRows, search, typeFilter, selectedMonth, selectedYear])

  const bucketRows = useMemo(() => {
    return filteredRows.filter((row) => {
      if (bucketFilter === 'magati') return row.magatiDelta !== 0
      if (bucketFilter === 'sales') return (row.salesFee || 0) > 0
      if (bucketFilter === 'modal') return row.modalDelta !== 0
      return true
    })
  }, [filteredRows, bucketFilter])

  return (
    <div className="space-y-4">
      {/* Header Halaman & Aksi Cepat */}
      <PageHeading
        title="Buku Kas & Keuangan"
        description={`${settings?.reportProductTitle || settings?.storeName || 'Laporan Keuangan'} · ${settings?.reportPeriod || 'Catatan Kas & Stok Realtime'}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={Settings}
              onClick={openSettingsModal}
            >
              Pengaturan Parameter
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={FileSpreadsheet}
              className="border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              onClick={handleExportExcel}
            >
              Unduh Excel (.xlsx)
            </Button>
            <Button size="md" icon={Plus} onClick={handleOpenCreate}>
              Catat Mutasi Baru
            </Button>
          </div>
        }
      />

      {/* Kartu Ringkasan Indikator Keuangan Sesuai Template User */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {/* Saldo Kas */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-emerald-800">
            <span className="text-[11px] font-bold uppercase tracking-wide leading-tight">Saldo Kas Realtime</span>
            <Wallet size={16} className="shrink-0 text-emerald-600" />
          </div>
          <p className="mt-2 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
            {formatRupiah(endingCash)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-emerald-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">Saldo Awal</span>
            <span className="whitespace-nowrap font-bold text-slate-800">{formatRupiah(settings?.initialCash ?? 0)}</span>
          </div>
        </div>

        {/* Saldo Fisik Barang */}
        <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-500/10 to-indigo-500/5 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-sky-800">
            <span className="text-[11px] font-bold uppercase tracking-wide leading-tight">Saldo Stok (Pcs)</span>
            <Boxes size={16} className="shrink-0 text-sky-600" />
          </div>
          <p className="mt-2 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
            {formatNumber(endingStock)} Pcs
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-sky-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">Saldo Awal</span>
            <span className="whitespace-nowrap font-bold text-slate-800">{formatNumber(settings?.initialStockPcs ?? 0)} Pcs</span>
          </div>
        </div>

        {/* Pendapatan Fee Magati */}
        <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-amber-800">
            <span className="text-[11px] font-bold uppercase tracking-wide leading-tight">Pendapatan Magati</span>
            <TrendingUp size={16} className="shrink-0 text-amber-600" />
          </div>
          <p className="mt-2 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
            {formatRupiah(totals.magati)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-amber-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">Tarif {formatRupiah(settings?.magatiFeePerPcs ?? 2000)}</span>
            <span className="whitespace-nowrap font-bold text-amber-700">{totals.outDus} pcs keluar</span>
          </div>
        </div>

        {/* Total Kas Keluar / Operasional & Ongkir */}
        <div className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-500/10 to-red-500/5 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-rose-800">
            <span className="text-[11px] font-bold uppercase tracking-wide leading-tight">Total Kas Keluar</span>
            <TrendingDown size={16} className="shrink-0 text-rose-600" />
          </div>
          <p className="mt-2 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-rose-700 2xl:text-xl">
            {formatRupiah(totals.cashOut + totals.ongkir)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-rose-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">
              {totals.ongkir > 0 ? `Ongkir ${formatRupiah(totals.ongkir)}` : 'Operasional'}
            </span>
            <span className="whitespace-nowrap font-bold text-rose-600">Kas Keluar</span>
          </div>
        </div>

        {/* Total Omzet Penjualan */}
        <div className="flex flex-col justify-between rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-500/10 to-pink-500/5 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-purple-800">
            <span className="text-[11px] font-bold uppercase tracking-wide leading-tight">Total Omzet</span>
            <Banknote size={16} className="shrink-0 text-purple-600" />
          </div>
          <p className="mt-2 whitespace-nowrap text-lg font-extrabold tracking-tight tabular-nums text-slate-900 2xl:text-xl">
            {formatRupiah(totals.omzet)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-purple-200/60 pt-2 text-[11px] text-slate-600">
            <span className="truncate">{tableRows.length} mutasi</span>
            <span className="whitespace-nowrap font-bold text-purple-700">Realtime</span>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian Baris */}
      <Card className="p-3">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan pembawa, pelanggan, tanggal..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap shrink-0">
            <MonthYearFilter
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              selectedYear={selectedYear}
              onYearChange={setSelectedYear}
              availableYears={availableYears}
            />
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              wrapperClassName="w-full sm:w-52"
              className="h-10"
              aria-label="Filter Tipe Transaksi"
            >
              <option value="all">Semua Transaksi</option>
              <option value="cash">Tunai (Diterima Kasir)</option>
              <option value="transfer">Transfer (Langsung Owner)</option>
              <option value="internal">Grosir Internal (40rb)</option>
              <option value="sale">Semua Penjualan</option>
              <option value="rumah">Ambilan Rumah</option>
              <option value="tf_saldo">Transfer Saldo (Kas IN)</option>
              <option value="sales_fee">Fee Pembawa / Sales</option>
              <option value="ongkir">Ongkir (Masuk / Keluar)</option>
              <option value="cash_out">Pengeluaran (Kas OUT)</option>
              <option value="in_dus">Stok Masuk (IN Dus)</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Tabel Mutasi Keuangan Lengkap Sesuai Template Gambar */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1320px] border-collapse text-xs">
            {/* Header Bertingkat dengan Background Biru Muda Sesuai Template */}
            <thead>
              <tr className="border-b border-slate-300 bg-[#D9E1F2] text-slate-900 font-bold">
                <th rowSpan={2} className="border border-slate-300 px-2 py-2.5 text-center w-12">NO</th>
                <th rowSpan={2} className="border border-slate-300 px-3 py-2.5 text-center w-28">TGL</th>
                <th rowSpan={2} className="border border-slate-300 px-3 py-2.5 text-left min-w-[140px]">KETERANGAN</th>
                <th className="border border-slate-300 px-2 py-1 text-center w-16">IN</th>
                <th className="border border-slate-300 px-2 py-1 text-center w-16">Out</th>
                <th className="border border-slate-300 px-2 py-1 text-center w-20">Saldo</th>
                <th colSpan={8} className="border border-slate-300 px-2 py-1 text-center">Transaksi</th>
                <th rowSpan={2} className="border border-slate-300 px-3 py-2.5 text-right whitespace-nowrap w-28">SALDO</th>
                <th rowSpan={2} className="border border-slate-300 px-3 py-2.5 text-left min-w-[140px]">Pelanggan</th>
                <th rowSpan={2} className="border border-slate-300 px-2 py-2.5 text-center w-20">Aksi</th>
              </tr>
              <tr className="border-b border-slate-300 bg-[#D9E1F2] text-slate-900 font-bold">
                <th className="border border-slate-300 px-2 py-1 text-center">Dus</th>
                <th className="border border-slate-300 px-2 py-1 text-center">Dus</th>
                <th className="border border-slate-300 px-2 py-1 text-center">Pcs</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-24">OMZET</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-24">Fee Magati</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-28 text-emerald-800">Fee Sales</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-24">Uang Modal</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-20">TF Saldo</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-24 text-emerald-800">Ongkir Masuk</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-24 text-rose-700">Ongkir Keluar</th>
                <th className="border border-slate-300 px-3 py-1 text-right whitespace-nowrap w-28 text-rose-700">Kas Keluar / Ops</th>
              </tr>
            </thead>

            <tbody>
              {/* Baris Saldo Awal */}
              <tr className="border-b border-slate-300 bg-slate-100/90 font-bold text-slate-900">
                <td colSpan={3} className="border border-slate-300 px-3 py-2 text-center tracking-wider">
                  SALDO AWAL
                </td>
                <td className="border border-slate-300 px-2 py-2 text-center text-slate-400">-</td>
                <td className="border border-slate-300 px-2 py-2 text-center text-slate-400">-</td>
                <td className="border border-slate-300 px-2 py-2 text-center font-extrabold text-sky-800">
                  {settings?.initialStockPcs ?? 0}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-slate-400">-</td>
                <td className="border border-slate-300 px-3 py-2 text-right font-extrabold text-emerald-800">
                  {formatNumber(settings?.initialCash ?? 0)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-slate-500 italic">Saldo awal acuan</td>
                <td className="border border-slate-300 px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={openSettingsModal}
                    className="rounded p-1 text-slate-500 hover:bg-slate-200"
                    title="Edit Saldo Awal"
                  >
                    <Settings size={13} />
                  </button>
                </td>
              </tr>

              {/* Baris Data Transaksi Realtime */}
              {filteredRows.length > 0 ? (
                filteredRows.map((row) => {
                  const isRumah = row.customerNote?.toLowerCase() === 'rumah' || row.type === 'rumah' || row.priceTier === 'rumah' || row.paymentMethod === 'rumah'
                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-slate-200 transition hover:bg-slate-50 ${
                        isRumah ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      <td className="border border-slate-200 px-2 py-2 text-center text-slate-600 font-medium">
                        {row.rowNumber}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-center text-slate-700 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-medium text-slate-800">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{row.keterangan}</span>
                          {isRumah ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-700 ring-1 ring-rose-200">
                              Rumah (Owner)
                            </span>
                          ) : row.paymentMethod === 'cash' ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                              Tunai (Kasir)
                            </span>
                          ) : row.paymentMethod === 'transfer' ? (
                            <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-700 ring-1 ring-sky-200">
                              Transfer (Owner)
                            </span>
                          ) : row.sourceType === 'sale' ? (
                            <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-bold text-brand-700 ring-1 ring-brand-200/60">
                              POS
                            </span>
                          ) : null}
                          {!isRumah && row.priceTier === 'internal' ? (
                            <span className="rounded bg-violet-50 px-1 py-0.5 text-[9px] font-bold text-violet-700">
                              Grosir Internal
                            </span>
                          ) : !isRumah && row.priceTier === 'grosir' ? (
                            <span className="rounded bg-amber-50 px-1 py-0.5 text-[9px] font-bold text-amber-700">
                              Grosir
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center text-slate-700">
                        {row.inDus > 0 ? row.inDus : ''}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center font-bold text-slate-800">
                        {row.outDus > 0 ? row.outDus : ''}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center font-extrabold text-sky-700">
                        {row.runningStock}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-medium whitespace-nowrap tabular-nums text-slate-800">
                        {row.omzet > 0 ? formatNumber(row.omzet) : '-'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-bold whitespace-nowrap tabular-nums text-amber-700">
                        {row.magatiFee > 0 ? formatNumber(row.magatiFee) : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {row.salesFee > 0 ? (
                          <div>
                            <span className="font-bold text-emerald-700">{formatNumber(row.salesFee)}</span>
                            {row.salesPersonName ? (
                              <span className="block text-[9px] font-medium text-slate-500">
                                {row.salesPersonName}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="font-normal text-slate-400">-</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {row.uangModal > 0 ? (
                          <span className="font-semibold text-slate-800">{formatNumber(row.uangModal)}</span>
                        ) : (
                          <span className="font-normal text-slate-400">-</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-bold whitespace-nowrap tabular-nums text-emerald-700">
                        {row.tfSaldo > 0 ? formatNumber(row.tfSaldo) : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-bold whitespace-nowrap tabular-nums text-emerald-700">
                        {row.ongkirIn > 0 ? (
                          <span>+{formatNumber(row.ongkirIn)}</span>
                        ) : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-bold whitespace-nowrap tabular-nums text-rose-600">
                        {row.ongkir > 0 ? (
                          <span>-{formatNumber(row.ongkir)}</span>
                        ) : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-bold text-rose-600">
                        {row.cashOut > 0 ? (
                          <span>-{formatNumber(row.cashOut)}</span>
                        ) : ''}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-extrabold text-emerald-700">
                        {formatNumber(row.runningCash)}
                      </td>
                      <td className="border border-slate-200 px-3 py-2">
                        {isRumah ? (
                          <div>
                            <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Rumah
                            </span>
                            {row.invoiceRef ? (
                              <span className="block text-[9px] text-slate-400 font-mono mt-0.5">{row.invoiceRef}</span>
                            ) : null}
                          </div>
                        ) : (
                          <div>
                            <span className="text-slate-800 font-medium">{row.customerNote || '-'}</span>
                            {row.invoiceRef ? (
                              <span className="block text-[9px] text-slate-400 font-mono mt-0.5">{row.invoiceRef}</span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(row)}
                            className="rounded p-1 text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirm(row)}
                            className="rounded p-1 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={17} className="py-8 text-center text-slate-500">
                    Belum ada data mutasi keuangan pada periode ini.
                  </td>
                </tr>
              )}

              {/* Baris Footer JUMLAH / SALDO AKHIR Sesuai Format Excel */}
              <tr className="border-t-2 border-b-4 border-double border-slate-800 bg-slate-100 font-extrabold text-slate-900">
                <td colSpan={3} className="border border-slate-300 px-3 py-2.5 text-center tracking-wider">
                  JUMLAH/SALDO AKHIR
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center">
                  {totals.inDus > 0 ? totals.inDus : ''}
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center font-black">
                  {totals.outDus}
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center text-sky-800 font-black">
                  {endingStock}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right font-black">
                  {formatNumber(totals.omzet)}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-amber-800 font-black">
                  {formatNumber(totals.magati)}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-emerald-800 font-black">
                  {totals.salesFee > 0 ? formatNumber(totals.salesFee) : '-'}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-slate-600">
                  {totals.modal > 0 ? formatNumber(totals.modal) : '-'}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-emerald-800">
                  {totals.tfSaldo > 0 ? formatNumber(totals.tfSaldo) : ''}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-emerald-800 font-bold">
                  {totals.ongkirIn > 0 ? `+${formatNumber(totals.ongkirIn)}` : ''}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-rose-700 font-bold">
                  {totals.ongkir > 0 ? `-${formatNumber(totals.ongkir)}` : ''}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-rose-700 font-bold">
                  {totals.cashOut > 0 ? `-${formatNumber(totals.cashOut)}` : ''}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-right text-emerald-800 font-black">
                  {formatNumber(endingCash)}
                </td>
                <td colSpan={2} className="border border-slate-300 px-3 py-2.5 text-center text-[11px] text-slate-500">
                  Tersinkronisasi
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* REKONSILIASI & FILTER: UANG SALDO MAGATI, FEE SALES & UANG MODAL */}
      <Card className="p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Rincian Saldo Magati, Fee Sales &amp; Uang Modal
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tunai mengisi Saldo Magati &amp; Modal; Transfer Owner memotong Uang Modal sebesar Fee Magati.
            </p>
          </div>
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setBucketFilter('all')}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-bold transition ${
                bucketFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setBucketFilter('magati')}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-bold transition ${
                bucketFilter === 'magati'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saldo Magati
            </button>
            <button
              type="button"
              onClick={() => setBucketFilter('sales')}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-bold transition ${
                bucketFilter === 'sales'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fee Sales
            </button>
            <button
              type="button"
              onClick={() => setBucketFilter('modal')}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-bold transition ${
                bucketFilter === 'modal'
                  ? 'bg-sky-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Uang Modal
            </button>
          </div>
        </div>

        {/* 4 Kartu Ringkasan Aliran Dana */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-amber-900">
                <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Uang Saldo Magati</span>
                <TrendingUp size={15} className="shrink-0 text-amber-600" />
              </div>
              <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tabular-nums text-slate-900 2xl:text-xl">
                {formatRupiah(endingCash)}
              </p>
            </div>
            <div className="mt-2.5 space-y-1 border-t border-amber-200/70 pt-2 text-[11px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Saldo Awal + TF</span>
                <span className="shrink-0 whitespace-nowrap font-semibold text-slate-800">
                  {formatRupiah((Number(settings?.initialCash) || 0) + totals.tfSaldo)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Fee Magati</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-amber-700">+{formatRupiah(totals.magati)}</span>
              </div>
              {totals.ongkirIn > 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">Ongkir Masuk</span>
                  <span className="shrink-0 whitespace-nowrap font-bold text-emerald-700">+{formatRupiah(totals.ongkirIn)}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Keluar (Ongkir &amp; Ops)</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-rose-600">
                  -{formatRupiah(totals.ongkir + totals.cashOut)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-500/10 to-green-500/5 p-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-emerald-900">
                <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Fee Pembawa / Sales</span>
                <User size={15} className="shrink-0 text-emerald-600" />
              </div>
              <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tabular-nums text-emerald-800 2xl:text-xl">
                {formatRupiah(totals.salesFee)}
              </p>
            </div>
            <div className="mt-2.5 space-y-1 border-t border-emerald-200/70 pt-2 text-[11px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Komisi Sales</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-emerald-700">{formatRupiah(totals.salesFee)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Ongkir Keluar</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-rose-600">{formatRupiah(totals.ongkir)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-500/10 to-indigo-500/5 p-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-sky-900">
                <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Uang Modal Bersih</span>
                <Banknote size={15} className="shrink-0 text-sky-600" />
              </div>
              <p className={`mt-1.5 whitespace-nowrap text-lg font-extrabold tabular-nums 2xl:text-xl ${endingModal < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                {formatRupiah(endingModal)}
              </p>
            </div>
            <div className="mt-2.5 space-y-1 border-t border-sky-200/70 pt-2 text-[11px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Modal Tunai</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-emerald-700">+{formatRupiah(totals.modal)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Potong Magati (TF)</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-rose-600">-{formatRupiah(totals.transferMagatiCut)}</span>
              </div>
              {totals.cashOmzetSelisih > totals.modal ? (
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span className="truncate">Selisih Omzet Tunai</span>
                  <span className="shrink-0 whitespace-nowrap font-semibold text-slate-700">
                    {formatRupiah(totals.cashOmzetSelisih - totals.transferMagatiCut)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 to-slate-50 p-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-slate-900">
                <span className="text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">Total Kas + Modal</span>
                <Wallet size={15} className="shrink-0 text-slate-700" />
              </div>
              <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold tabular-nums text-slate-900 2xl:text-xl">
                {formatRupiah(endingCash + endingModal)}
              </p>
            </div>
            <div className="mt-2.5 space-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Saldo Magati</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-amber-700">{formatRupiah(endingCash)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Uang Modal Bersih</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-sky-700">{formatRupiah(endingModal)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                <span className="truncate">Total Omzet</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-slate-800">{formatRupiah(totals.omzet)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabel Rincian Arus Dana Saldo Magati, Fee Sales & Uang Modal */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-slate-800 font-bold">
                <th className="border border-slate-200 px-2.5 py-2 text-center w-10">NO</th>
                <th className="border border-slate-200 px-3 py-2 text-center whitespace-nowrap w-24">TGL</th>
                <th className="border border-slate-200 px-3 py-2 text-left whitespace-nowrap">KETERANGAN</th>
                <th className="border border-slate-200 px-3 py-2 text-left whitespace-nowrap">ARUS DANA</th>
                {bucketFilter === 'sales' ? (
                  <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-slate-700">OMZET</th>
                ) : null}
                {bucketFilter !== 'modal' && bucketFilter !== 'sales' ? (
                  <>
                    <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-amber-800">Mutasi Magati</th>
                    <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-amber-900 bg-amber-50/70">Saldo Magati</th>
                  </>
                ) : null}
                {bucketFilter === 'all' || bucketFilter === 'sales' ? (
                  <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-emerald-800 bg-emerald-50/60">Fee Sales</th>
                ) : null}
                {bucketFilter !== 'magati' && bucketFilter !== 'sales' ? (
                  <>
                    <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-sky-800">Mutasi Modal</th>
                    <th className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-sky-900 bg-sky-50/70">Saldo Modal</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-bold text-slate-700">
                <td colSpan={4} className="border border-slate-200 px-3 py-2 text-center">SALDO AWAL</td>
                {bucketFilter === 'sales' ? (
                  <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-slate-400">-</td>
                ) : null}
                {bucketFilter !== 'modal' && bucketFilter !== 'sales' ? (
                  <>
                    <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-slate-400">-</td>
                    <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-extrabold text-amber-800 bg-amber-50/40">
                      {formatNumber(settings?.initialCash ?? 0)}
                    </td>
                  </>
                ) : null}
                {bucketFilter === 'all' || bucketFilter === 'sales' ? (
                  <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-slate-400 bg-emerald-50/30">-</td>
                ) : null}
                {bucketFilter !== 'magati' && bucketFilter !== 'sales' ? (
                  <>
                    <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap text-slate-400">-</td>
                    <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-extrabold text-sky-800 bg-sky-50/40">0</td>
                  </>
                ) : null}
              </tr>

              {bucketRows.length > 0 ? (
                bucketRows.map((row) => {
                  let flowLabel = 'Mutasi Kas / Stok'
                  if (row.isRumah) {
                    flowLabel = 'Ambilan Owner (Non-Kas)'
                  } else if (row.isTransferTx && row.transferModalCut > 0) {
                    flowLabel = `Transfer → Modal -${formatNumber(row.transferModalCut)}`
                  } else if (row.isTunaiTx) {
                    flowLabel = (row.ongkirIn > 0 || row.ongkir > 0)
                      ? `Tunai → Modal + Magati (Ongkir ${formatNumber(row.ongkirIn)})`
                      : 'Tunai → Modal + Magati'
                  } else if (row.cashOut > 0) {
                    flowLabel = 'Operasional (Kas Keluar)'
                  } else if (row.tfSaldo > 0) {
                    flowLabel = 'Setoran TF Saldo'
                  }

                  return (
                    <tr key={`bucket-${row.id}`} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="border border-slate-200 px-2.5 py-2 text-center text-slate-500">{row.rowNumber}</td>
                      <td className="border border-slate-200 px-3 py-2 text-center whitespace-nowrap text-slate-700">{row.date}</td>
                      <td className="border border-slate-200 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-800">{row.keterangan}</span>
                          {row.isRumah ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">Rumah</span>
                          ) : row.isTransferTx ? (
                            <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-700">Transfer</span>
                          ) : row.isTunaiTx ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">Tunai</span>
                          ) : null}
                        </div>
                        {row.customerNote ? (
                          <span className="block text-[10px] text-slate-500">{row.customerNote}</span>
                        ) : null}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap text-[11px] text-slate-600">{flowLabel}</td>
                      {bucketFilter === 'sales' ? (
                        <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-semibold tabular-nums text-slate-800">
                          {row.omzet > 0 ? formatNumber(row.omzet) : '-'}
                        </td>
                      ) : null}
                      {bucketFilter !== 'modal' && bucketFilter !== 'sales' ? (
                        <>
                          <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-bold tabular-nums">
                            {row.magatiDelta > 0 ? (
                              <span className="text-emerald-700">+{formatNumber(row.magatiDelta)}</span>
                            ) : row.magatiDelta < 0 ? (
                              <span className="text-rose-600">{formatNumber(row.magatiDelta)}</span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-extrabold tabular-nums text-amber-800 bg-amber-50/40">
                            {formatNumber(row.runningCash)}
                          </td>
                        </>
                      ) : null}
                      {bucketFilter === 'all' || bucketFilter === 'sales' ? (
                        <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-bold tabular-nums bg-emerald-50/30">
                          {row.salesFee > 0 ? (
                            <div>
                              <span className="text-emerald-700">{formatNumber(row.salesFee)}</span>
                              {row.salesPersonName ? (
                                <span className="block text-[9px] font-medium text-slate-500">
                                  {row.salesPersonName}
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-slate-400 font-normal">-</span>
                          )}
                        </td>
                      ) : null}
                      {bucketFilter !== 'magati' && bucketFilter !== 'sales' ? (
                        <>
                          <td className="border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-bold tabular-nums">
                            {row.modalDelta > 0 ? (
                              <span className="text-emerald-700">+{formatNumber(row.modalDelta)}</span>
                            ) : row.modalDelta < 0 ? (
                              <span className="text-rose-600">{formatNumber(row.modalDelta)}</span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className={`border border-slate-200 px-3 py-2 text-right whitespace-nowrap font-extrabold tabular-nums bg-sky-50/40 ${row.runningModal < 0 ? 'text-rose-700' : 'text-sky-800'}`}>
                            {formatNumber(row.runningModal)}
                          </td>
                        </>
                      ) : null}
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={bucketFilter === 'all' ? 9 : 6} className="py-6 text-center text-slate-500">
                    Tidak ada mutasi untuk filter ini.
                  </td>
                </tr>
              )}

              <tr className="border-t-2 border-slate-400 bg-slate-100 font-extrabold text-slate-900">
                <td colSpan={4} className="border border-slate-200 px-3 py-2.5 text-center">SALDO AKHIR</td>
                {bucketFilter === 'sales' ? (
                  <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-800">
                    {formatRupiah(bucketRows.reduce((s, r) => s + (r.omzet || 0), 0))}
                  </td>
                ) : null}
                {bucketFilter !== 'modal' && bucketFilter !== 'sales' ? (
                  <>
                    <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-amber-800">
                      {formatRupiah(totals.magati + totals.tfSaldo + totals.ongkirIn - totals.ongkir - totals.cashOut)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-amber-900 bg-amber-100/60">
                      {formatRupiah(endingCash)}
                    </td>
                  </>
                ) : null}
                {bucketFilter === 'all' || bucketFilter === 'sales' ? (
                  <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-emerald-800 bg-emerald-100/50">
                    {formatRupiah(totals.salesFee)}
                  </td>
                ) : null}
                {bucketFilter !== 'magati' && bucketFilter !== 'sales' ? (
                  <>
                    <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-sky-800">
                      {formatRupiah(endingModal)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-sky-900 bg-sky-100/60">
                      {formatRupiah(endingModal)}
                    </td>
                  </>
                ) : null}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL 1: PENGATURAN PARAMETER KEUANGAN */}
      <Modal
        open={settingsOpen}
        onClose={() => !savingSettings && setSettingsOpen(false)}
        title="Pengaturan Parameter Laporan Keuangan"
        description="Atur saldo awal, besaran fee Magati, fee pembawa/sales, dan judul laporan."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSettingsOpen(false)} disabled={savingSettings}>
              Batal
            </Button>
            <Button onClick={handleSaveSettings} loading={savingSettings} icon={CheckCircle2}>
              Simpan Pengaturan
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <RupiahInput
              label="Saldo Awal Kas / Uang (Rp)"
              value={settingsForm.initialCash}
              onValueChange={(val) => setSettingsForm({ ...settingsForm, initialCash: val })}
              hint="Contoh: 626.000"
              required
            />
            <Input
              label="Saldo Awal Barang (Pcs)"
              type="number"
              min="0"
              value={settingsForm.initialStockPcs}
              onChange={(e) => setSettingsForm({ ...settingsForm, initialStockPcs: e.target.value })}
              hint="Contoh: 133"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <RupiahInput
              label="Harga Jual Eceran (Rp)"
              value={settingsForm.retailPrice}
              onValueChange={(val) => setSettingsForm({ ...settingsForm, retailPrice: val })}
              hint="Pembelian < 20 pcs (Rp 50.000)"
            />
            <RupiahInput
              label="Harga Jual Grosir (Rp)"
              value={settingsForm.wholesalePrice}
              onValueChange={(val) => setSettingsForm({ ...settingsForm, wholesalePrice: val })}
              hint="Pembelian >= 20 pcs (Rp 45.000)"
            />
            <RupiahInput
              label="Grosir Internal (Rp)"
              value={settingsForm.internalWholesalePrice}
              onValueChange={(val) => setSettingsForm({ ...settingsForm, internalWholesalePrice: val })}
              hint="Pelanggan internal (Rp 40.000)"
            />
            <RupiahInput
              label="Modal Internal / Pcs (Rp)"
              value={settingsForm.internalCostPrice}
              onValueChange={(val) => setSettingsForm({ ...settingsForm, internalCostPrice: val })}
              hint="Modal grosir internal (Rp 35.000)"
            />
          </div>

          <Input
            label="Minimal Pcs Grosir"
            type="number"
            min="1"
            value={settingsForm.wholesaleMinQty}
            onChange={(e) => setSettingsForm({ ...settingsForm, wholesaleMinQty: e.target.value })}
            hint="Default: 20 pcs"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-xs font-bold text-slate-800">Fee Magati</p>
              <div className="grid grid-cols-3 gap-2">
                <RupiahInput
                  label="Eceran"
                  value={settingsForm.magatiFeeRetail}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, magatiFeeRetail: val })}
                  hint="Rp 5.000"
                />
                <RupiahInput
                  label="Grosir"
                  value={settingsForm.magatiFeeWholesale}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, magatiFeeWholesale: val })}
                  hint="Rp 2.000"
                />
                <RupiahInput
                  label="Internal"
                  value={settingsForm.magatiFeeInternal}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, magatiFeeInternal: val })}
                  hint="Rp 5.000"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-xs font-bold text-slate-800">Fee Sales / Pembawa</p>
              <div className="grid grid-cols-3 gap-2">
                <RupiahInput
                  label="Eceran"
                  value={settingsForm.salesFeeRetail}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, salesFeeRetail: val })}
                  hint="Rp 5.000"
                />
                <RupiahInput
                  label="Grosir"
                  value={settingsForm.salesFeeWholesale}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, salesFeeWholesale: val })}
                  hint="Rp 3.000"
                />
                <RupiahInput
                  label="Internal"
                  value={settingsForm.salesFeeInternal}
                  onValueChange={(val) => setSettingsForm({ ...settingsForm, salesFeeInternal: val })}
                  hint="Rp 0"
                />
              </div>
            </div>
          </div>

          <Input
            label="Nama Pembawa Default (Sales / Kasir)"
            value={settingsForm.defaultSalesName}
            onChange={(e) => setSettingsForm({ ...settingsForm, defaultSalesName: e.target.value })}
            placeholder="Contoh: Nama Sales / Kasir"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Nama Produk di Judul Laporan"
              value={settingsForm.reportProductTitle}
              onChange={(e) => setSettingsForm({ ...settingsForm, reportProductTitle: e.target.value })}
              placeholder="Contoh: Nama Toko / Produk Utama"
            />
            <Input
              label="Periode Laporan"
              value={settingsForm.reportPeriod}
              onChange={(e) => setSettingsForm({ ...settingsForm, reportPeriod: e.target.value })}
              placeholder="Contoh: BULAN DESEMBER 2026"
            />
          </div>
        </div>
      </Modal>

      {/* MODAL 2: FORM TAMBAH / EDIT MUTASI KEUANGAN (CRUD) */}
      <Modal
        open={modalOpen}
        onClose={() => !savingRecord && setModalOpen(false)}
        title={editingRecord ? 'Edit Mutasi Keuangan' : 'Catat Mutasi Keuangan Baru'}
        description="Lengkapi detail mutasi kas dan keluar-masuk barang."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={savingRecord}>
              Batal
            </Button>
            <Button onClick={handleSaveRecord} loading={savingRecord} icon={CheckCircle2}>
              {editingRecord ? 'Simpan Perubahan' : 'Tambahkan Mutasi'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Tanggal Transaksi"
              type="date"
              value={recordForm.date}
              onChange={(e) => setRecordForm({ ...recordForm, date: e.target.value })}
              required
            />
            <Input
              label="Keterangan (Pembawa / Kasir)"
              value={recordForm.keterangan}
              onChange={(e) => setRecordForm({ ...recordForm, keterangan: e.target.value })}
              placeholder="Contoh: Pak bambang"
              required
            />
            <Input
              label="Keterangan Pelanggan"
              value={recordForm.customerNote}
              onChange={(e) => setRecordForm({ ...recordForm, customerNote: e.target.value })}
              placeholder="Contoh: Ibu Yayuk, Rumah, dll"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <p className="mb-2 text-xs font-bold text-slate-800">Mutasi Fisik Barang</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="IN (Masuk Dus/Pcs)"
                type="number"
                min="0"
                value={recordForm.inDus}
                onChange={(e) => setRecordForm({ ...recordForm, inDus: e.target.value })}
                hint="Stok masuk / restock"
              />
              <Input
                label="Out (Keluar Dus/Pcs)"
                type="number"
                min="0"
                value={recordForm.outDus}
                onChange={(e) => handleOutDusChange(e.target.value)}
                hint="Jumlah item keluar / terjual"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <p className="mb-2 text-xs font-bold text-slate-800">Transaksi Keuangan & Kas</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <RupiahInput
                label="OMZET (Penjualan Rp)"
                value={recordForm.omzet}
                onValueChange={(val) => setRecordForm({ ...recordForm, omzet: val })}
                hint="Total nilai transaksi"
              />
              <RupiahInput
                label="Pendapatan Magati (Rp)"
                value={recordForm.magatiFee}
                onValueChange={(val) => setRecordForm({ ...recordForm, magatiFee: val })}
                hint="Fee Magati (otomatis terhitung)"
              />
              <RupiahInput
                label="Fee Pembawa / Sales (Rp)"
                value={recordForm.salesFee}
                onValueChange={(val) => setRecordForm({ ...recordForm, salesFee: val })}
                hint="Fee untuk pembawa"
              />
              <RupiahInput
                label="Uang Modal / HPP (Rp)"
                value={recordForm.uangModal}
                onValueChange={(val) => setRecordForm({ ...recordForm, uangModal: val })}
                hint="Harga pokok"
              />
              <RupiahInput
                label="TF Saldo (Kas Masuk Transfer Rp)"
                value={recordForm.tfSaldo}
                onValueChange={(val) => setRecordForm({ ...recordForm, tfSaldo: val })}
                hint="Setoran saldo ke kas"
              />
              <RupiahInput
                label="Ongkir Masuk (Rp)"
                value={recordForm.ongkirIn}
                onValueChange={(val) => setRecordForm({ ...recordForm, ongkirIn: val })}
                hint="Pemasukan ongkir dari transaksi"
              />
              <RupiahInput
                label="Ongkir Keluar (Rp)"
                value={recordForm.ongkir}
                onValueChange={(val) => setRecordForm({ ...recordForm, ongkir: val })}
                hint="Ongkir langsung keluar dari transaksi"
              />
              <RupiahInput
                label="Kas Keluar / Operasional (Rp)"
                value={recordForm.cashOut}
                onValueChange={(val) => setRecordForm({ ...recordForm, cashOut: val })}
                hint="Pengurangan saldo kas"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* MODAL 3: KONFIRMASI HAPUS */}
      <Modal
        open={Boolean(deleteConfirm)}
        onClose={() => !deleting && setDeleteConfirm(null)}
        title="Hapus Entri Mutasi?"
        description={`Apakah Anda yakin ingin menghapus baris mutasi ${deleteConfirm?.date} - ${deleteConfirm?.customerNote || deleteConfirm?.keterangan}?`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteConfirm(null)} disabled={deleting}>
              Batal
            </Button>
            <Button
              className="bg-rose-600 hover:bg-rose-700 text-white"
              onClick={handleDeleteRecord}
              loading={deleting}
              icon={Trash2}
            >
              Hapus
            </Button>
          </div>
        }
      >
        <p className="text-xs text-slate-600">
          Tindakan ini akan menghapus entri dari buku kas dan menyesuaikan perhitungan saldo kas & stok berjalan secara real-time.
        </p>
      </Modal>
    </div>
  )
}

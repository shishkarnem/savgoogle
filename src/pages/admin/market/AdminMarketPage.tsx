import React, { useEffect, useState, useRef } from 'react';
import { SystemAdminLayout } from '../SystemAdminLayout';
import { MarketplaceItem } from '@/types';
import { INITIAL_MARKETPLACE_ITEMS, parseCsvContent } from '@/data/marketplaceData';
import { exportProductsToCsv, generateSampleCsvTemplate, downloadCsvBlob } from '@/utils/marketplaceCsv';
import { MarketProductsTab } from './MarketProductsTab';
import { MarketImportTab } from './MarketImportTab';
import { MarketProductModal } from './MarketProductModal';
import { LiquidConfirmDialog } from '@/components/common/LiquidConfirmDialog';
import {
  ShoppingBag,
  Layers,
  FileSpreadsheet,
  Download,
  Plus,
  RefreshCw,
  X,
  AlertTriangle,
  RotateCcw,
  FileText,
  CheckCircle2
} from 'lucide-react';

interface BatchProgressState {
  active: boolean;
  currentBatch: number;
  totalBatches: number;
  percent: number;
  processedItems: number;
  totalItems: number;
  statusText: string;
}

export const AdminMarketPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'products' | 'categories' | 'leads' | 'import'>('products');
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [currentPage, setCurrentPage] = useState(1);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  const [csvText, setCsvText] = useState<string>('');
  const [googleSheetUrl, setGoogleSheetUrl] = useState<string>(
    'https://docs.google.com/spreadsheets/d/1NNM_MP-XYABl8sbApFyp2loqbuasERaFDnO1bop6J24/edit?usp=sharing'
  );
  const [isSheetImporting, setIsSheetImporting] = useState<boolean>(false);
  const [parsedPreview, setParsedPreview] = useState<MarketplaceItem[] | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [batchProgress, setBatchProgress] = useState<BatchProgressState>({
    active: false,
    currentBatch: 0,
    totalBatches: 0,
    percent: 0,
    processedItems: 0,
    totalItems: 0,
    statusText: ''
  });

  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [productForm, setProductForm] = useState<any>({});

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Подтвердить',
    onConfirm: () => {}
  });

  // Parallel lightweight initial load (excludes heavy blobs via ?light=1)
  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pRes, cRes, lRes] = await Promise.all([
        fetch('/api/admin/table/marketplace_products?light=1&limit=500'),
        fetch('/api/admin/table/marketplace_categories?limit=200'),
        fetch('/api/admin/table/marketplace_leads?limit=500')
      ]);

      const [pData, cData, lData] = await Promise.all([
        pRes.json().catch(() => ({ success: false })),
        cRes.json().catch(() => ({ success: false })),
        lRes.json().catch(() => ({ success: false }))
      ]);

      if (pData.success) setProducts(pData.rows || []);
      if (cData.success) setCategories(cData.rows || []);
      if (lData.success) setLeads(lData.rows || []);
    } catch (err: any) {
      console.error('Error loading marketplace DB data:', err);
      setErrorMsg('Не удалось загрузить данные маркетплейса из базы данных.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredProducts = products.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (p.name || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'Все' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const availableCategories = [
    'Все',
    ...Array.from(
      new Set([...categories.map((c) => c.name), ...products.map((p) => p.category)])
    ).filter(Boolean)
  ];

  const handleToggleSelectAll = () => {
    const currentFilteredIds = filteredProducts.map((p) => String(p.id || p.tilda_uid));
    const allSelected =
      currentFilteredIds.length > 0 &&
      currentFilteredIds.every((id) => selectedProductIds.includes(id));
    if (allSelected) {
      setSelectedProductIds((prev) => prev.filter((id) => !currentFilteredIds.includes(id)));
    } else {
      setSelectedProductIds((prev) => Array.from(new Set([...prev, ...currentFilteredIds])));
    }
  };

  const handleToggleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteSelected = () => {
    if (selectedProductIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: 'Массовое удаление товаров',
      message: `Вы действительно хотите безвозвратно удалить выбранные товары (${selectedProductIds.length} шт.) из базы данных?`,
      confirmText: 'Удалить выбранные',
      onConfirm: async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
          const res = await fetch('/api/marketplace/products/bulk-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: selectedProductIds })
          });
          const data = await res.json();
          if (data.success) {
            setSuccessMsg(`Успешно удалено ${data.deletedCount} товаров из базы данных.`);
            setSelectedProductIds([]);
            await fetchData();
          } else {
            setErrorMsg(data.error || 'Ошибка при удалении товаров');
          }
        } catch (err: any) {
          setErrorMsg(err.message || 'Ошибка сети при удалении');
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleDeleteAllProducts = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Очистка всего каталога маркетплейса',
      message: `Внимание! Это действие полностью удалит все ${products.length} товаров из базы данных BD ProTalk. Вы уверены?`,
      confirmText: 'Очистить всю базу',
      onConfirm: async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
          const res = await fetch('/api/marketplace/products/clear-all', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
          });
          const data = await res.json();
          if (data.success) {
            setSuccessMsg('Каталог маркетплейса полностью очищен.');
            setSelectedProductIds([]);
            await fetchData();
          } else {
            setErrorMsg(data.error || 'Ошибка при очистке каталога');
          }
        } catch (err: any) {
          setErrorMsg(err.message || 'Ошибка сети при очистке каталога');
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleResetToDefault = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Откат каталога к исходным товарам',
      message: `Восстановить заводской каталог маркетплейса (${INITIAL_MARKETPLACE_ITEMS.length} базовых решений с тарифами)? Все текущие позиции будут заменены.`,
      confirmText: 'Сбросить к дефолту',
      onConfirm: async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
          const res = await fetch('/api/marketplace/sync-products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ products: INITIAL_MARKETPLACE_ITEMS, replace: true })
          });
          const data = await res.json();
          if (data.success) {
            setSuccessMsg(
              `Каталог успешно возвращен к дефолту: восстановлено ${INITIAL_MARKETPLACE_ITEMS.length} решений.`
            );
            setSelectedProductIds([]);
            await fetchData();
          } else {
            setErrorMsg(data.error || 'Ошибка при сбросе каталога');
          }
        } catch (err: any) {
          setErrorMsg(err.message || 'Ошибка сети при сбросе каталога');
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const runProgressiveBatchImport = async (parsedItems: MarketplaceItem[]) => {
    const BATCH_SIZE = 20;
    const totalBatches = Math.ceil(parsedItems.length / BATCH_SIZE);

    setBatchProgress({
      active: true,
      currentBatch: 0,
      totalBatches,
      percent: 0,
      processedItems: 0,
      totalItems: parsedItems.length,
      statusText: `Подготовка к сохранению ${parsedItems.length} товаров...`
    });

    try {
      for (let b = 0; b < totalBatches; b++) {
        const start = b * BATCH_SIZE;
        const end = Math.min(start + BATCH_SIZE, parsedItems.length);
        const chunk = parsedItems.slice(start, end);

        setBatchProgress({
          active: true,
          currentBatch: b + 1,
          totalBatches,
          percent: Math.round(((b + 1) / totalBatches) * 100),
          processedItems: end,
          totalItems: parsedItems.length,
          statusText: `Запись пакета ${b + 1} из ${totalBatches} (${end} из ${parsedItems.length} товаров)...`
        });

        const res = await fetch('/api/marketplace/sync-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: chunk,
            batchIndex: b,
            totalBatches,
            replace: importMode === 'replace'
          })
        });
        const resData = await res.json();
        if (!resData.success) {
          throw new Error(resData.error || `Ошибка на пакете ${b + 1}`);
        }
      }

      setSuccessMsg(`Каталог успешно импортирован: ${parsedItems.length} продуктов записаны в базу данных.`);
      setCsvText('');
      setParsedPreview(null);
      await fetchData();
      setActiveTab('products');
    } catch (err: any) {
      setErrorMsg(`Ошибка при пакетной загрузке: ${err.message}`);
    } finally {
      setTimeout(() => {
        setBatchProgress((prev) => ({ ...prev, active: false }));
      }, 1200);
    }
  };

  const handleImportFromGoogleSheet = async () => {
    if (!googleSheetUrl.trim()) {
      setErrorMsg('Введите ссылку на Google Таблицу');
      return;
    }
    setIsSheetImporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const fetchRes = await fetch('/api/marketplace/fetch-sheet-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: googleSheetUrl.trim() })
      });
      const fetchDataResult = await fetchRes.json();
      if (!fetchDataResult.success || !fetchDataResult.csvText) {
        throw new Error(fetchDataResult.error || 'Не удалось получить CSV из Google Таблицы');
      }
      const parsedItems = parseCsvContent(fetchDataResult.csvText);
      if (parsedItems.length === 0) {
        throw new Error('В полученном CSV не найдено строк с товарами');
      }
      await runProgressiveBatchImport(parsedItems);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка при загрузке Google Таблицы');
    } finally {
      setIsSheetImporting(false);
    }
  };

  const handleApplyCsvImport = async () => {
    if (!parsedPreview || parsedPreview.length === 0) {
      setErrorMsg('Сначала загрузите и распознайте CSV каталог');
      return;
    }
    setIsImporting(true);
    setErrorMsg(null);
    try {
      await runProgressiveBatchImport(parsedPreview);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка сети при импорте товаров');
    } finally {
      setIsImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setCsvText(content);
        const parsed = parseCsvContent(content);
        setParsedPreview(parsed);
        if (parsed.length > 0) {
          setSuccessMsg(`Распознано ${parsed.length} товаров из загруженного CSV файла.`);
        } else {
          setErrorMsg('Не удалось распознать позиции. Проверьте заголовки колонок в файле.');
        }
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleParseCsvText = () => {
    if (!csvText.trim()) {
      setErrorMsg('Вставьте текст CSV или выберите файл для импорта');
      return;
    }
    const parsed = parseCsvContent(csvText);
    setParsedPreview(parsed);
    if (parsed.length > 0) {
      setSuccessMsg(`Распознано ${parsed.length} товаров из текста CSV.`);
    } else {
      setErrorMsg('В тексте не найдено строк с товарами. Проверьте наличие заголовков колонок.');
    }
  };

  const handleExportCsv = () => {
    const csvContent = exportProductsToCsv(products);
    downloadCsvBlob(
      csvContent,
      `sav_marketplace_catalog_${new Date().toISOString().slice(0, 10)}.csv`
    );
    setSuccessMsg(`Каталог (${products.length} позиций) успешно экспортирован в CSV.`);
  };

  const handleDownloadSampleTemplate = () => {
    downloadCsvBlob(generateSampleCsvTemplate(), 'sav_marketplace_template_sample.csv');
  };

  const handleOpenAdd = () => {
    setProductForm({
      id: `prod_${Date.now()}`,
      sku: `SAV-${Math.floor(Math.random() * 90000 + 10000)}`,
      name: '',
      category: 'SAV Торговля',
      niche: '',
      brand: 'SAV AI',
      short_description: '',
      full_description: '',
      price: 3600,
      max_price: 57600,
      period: 'руб',
      image_url:
        'https://static.tildacdn.com/stor3230-3239-4336-a663-646662353539/91136143.png',
      demo_url: 'https://t.me/SAVPartnerBot',
      rating: 4.9,
      sales_count: 50,
      setup_time: '2 часа',
      is_popular: 1
    });
    setIsAddingProduct(true);
  };

  // Lazy load full product fields (including heavy description blobs) when opening editor
  const handleOpenEdit = async (prod: any) => {
    setEditingProduct(prod);
    setProductForm({ ...prod });
    setIsLoadingDetails(true);
    try {
      const res = await fetch(`/api/v1/marketplace/products/${encodeURIComponent(prod.id)}`);
      const data = await res.json();
      if (data.success && data.product) {
        setProductForm((prev: any) => ({
          ...prev,
          ...data.product,
          full_description:
            data.product.full_description || data.product.description || prev.full_description || ''
        }));
      }
    } catch {
      // Fallback gracefully to light fields
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingProduct) {
        await fetch(`/api/admin/table/marketplace_products/row/${editingProduct.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(productForm)
        });
        setSuccessMsg(`Товар «${productForm.name}» успешно обновлен в базе данных`);
      } else if (isAddingProduct) {
        await fetch(`/api/admin/table/marketplace_products/row`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(productForm)
        });
        setSuccessMsg(`Товар «${productForm.name}» успешно добавлен в базу данных`);
      }
      setEditingProduct(null);
      setIsAddingProduct(false);
      await fetchData();
    } catch {
      setErrorMsg('Не удалось сохранить товар в базе данных');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSingleProduct = (prod: any) => {
    setConfirmModal({
      isOpen: true,
      title: 'Удаление товара из базы данных',
      message: `Удалить товар «${prod.name}» (ID: ${prod.id}) из каталога маркетплейса?`,
      confirmText: 'Удалить',
      onConfirm: async () => {
        setLoading(true);
        try {
          await fetch(`/api/admin/table/marketplace_products/row/${prod.id}`, {
            method: 'DELETE'
          });
          setSuccessMsg(`Товар «${prod.name}» удален из базы данных`);
          await fetchData();
        } catch {
          setErrorMsg('Не удалось удалить товар');
        } finally {
          setLoading(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const tabs = [
    { id: 'products', label: `Товары в базе (${products.length})`, icon: ShoppingBag },
    { id: 'import', label: 'Импорт / Экспорт CSV', icon: FileSpreadsheet },
    { id: 'categories', label: `Категории (${categories.length})`, icon: Layers },
    { id: 'leads', label: `Заявки клиентов (${leads.length})`, icon: FileText }
  ];

  return (
    <SystemAdminLayout activeTab="marketplace" title="Управление витриной и товарами">
      <div className="space-y-6">
        <div className="p-5 md:p-8 rounded-3xl backdrop-blur-2xl bg-black/35 border border-white/20 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-amber-400/40 backdrop-blur-md bg-black/40 text-amber-300 text-sm font-semibold mb-2">
              <ShoppingBag className="w-4 h-4" />
              Каталог и товары маркетплейса
            </div>
            <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent text-smoke-anim">
              Управление витриной и товарами
            </h1>
            <p className="text-white/75 text-sm mt-1">
              Импорт каталога в CSV формате, пакетная синхронизация, массовое удаление и откат к заводским настройкам.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleResetToDefault}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/25 liquid-bubble-secondary text-white text-sm font-semibold transition-all shadow-md"
            >
              <RotateCcw className="w-4 h-4 text-amber-300" />
              <span>Откат к дефолту</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={products.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/25 liquid-bubble-secondary text-white text-sm font-semibold transition-all shadow-md disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-amber-300" />
              <span>Экспорт CSV</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-amber-300 liquid-bubble-gold text-black text-sm font-bold transition-all shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Создать товар</span>
            </button>
          </div>
        </div>

        {successMsg && (
          <div className="p-4 rounded-2xl backdrop-blur-xl bg-black/45 border border-amber-400/50 flex items-center justify-between text-white text-sm shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
              <span className="break-words">{successMsg}</span>
            </div>
            <button type="button" onClick={() => setSuccessMsg(null)} className="text-white/65 hover:text-white p-1 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-2xl backdrop-blur-xl bg-black/45 border border-white/30 flex items-center justify-between text-white text-sm shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
              <span className="break-words">{errorMsg}</span>
            </div>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-white/65 hover:text-white p-1 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {batchProgress.active && (
          <div className="p-6 rounded-3xl backdrop-blur-3xl bg-black/70 border border-amber-400/60 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl border border-amber-400/40 bg-amber-400/15 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 text-amber-300 animate-spin" />
                </div>
                <div>
                  <div className="font-bold text-white text-base flex flex-wrap items-center gap-2">
                    <span>Пакетная синхронизация каталога</span>
                    <span className="px-2.5 py-0.5 rounded-full text-sm font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                      Пакет {batchProgress.currentBatch} из {batchProgress.totalBatches}
                    </span>
                  </div>
                  <p className="text-white/75 text-sm mt-0.5">{batchProgress.statusText}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-2xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
                  {batchProgress.percent}%
                </div>
                <div className="text-sm text-white/70 font-mono">
                  {batchProgress.processedItems} / {batchProgress.totalItems} товаров
                </div>
              </div>
            </div>
            <div className="w-full h-3.5 rounded-full bg-black/60 border border-white/20 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-300"
                style={{ width: `${batchProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Responsive vertical / wrapped bubble tabs (zero horizontal scroll on mobile) */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 border-b border-white/15 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSel = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center justify-start sm:justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                  isSel
                    ? 'liquid-bubble-secondary border border-amber-400/60 text-amber-300 shadow-md'
                    : 'liquid-bubble-secondary border border-white/15 text-white/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="break-words text-left">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'products' && (
          <MarketProductsTab
            products={products}
            filteredProducts={filteredProducts}
            search={search}
            setSearch={setSearch}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            availableCategories={availableCategories}
            selectedProductIds={selectedProductIds}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleSelectProduct={handleToggleSelectProduct}
            onClearSelection={() => setSelectedProductIds([])}
            onBulkDeleteSelected={handleBulkDeleteSelected}
            onDeleteAllProducts={handleDeleteAllProducts}
            onOpenEdit={handleOpenEdit}
            onDeleteSingleProduct={handleDeleteSingleProduct}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
          />
        )}

        {activeTab === 'import' && (
          <MarketImportTab
            googleSheetUrl={googleSheetUrl}
            setGoogleSheetUrl={setGoogleSheetUrl}
            isSheetImporting={isSheetImporting}
            onImportFromGoogleSheet={handleImportFromGoogleSheet}
            fileInputRef={fileInputRef}
            onFileUpload={handleFileUpload}
            csvText={csvText}
            setCsvText={setCsvText}
            parsedPreview={parsedPreview}
            setParsedPreview={setParsedPreview}
            onParseCsvText={handleParseCsvText}
            onDownloadSampleTemplate={handleDownloadSampleTemplate}
            importMode={importMode}
            setImportMode={setImportMode}
            isImporting={isImporting}
            onApplyCsvImport={handleApplyCsvImport}
          />
        )}

        {activeTab === 'categories' && (
          <div className="rounded-2xl backdrop-blur-xl bg-black/35 border border-white/15 p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Категории маркетплейса</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {categories.map((c: any) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl backdrop-blur-md bg-black/45 border border-white/15 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white text-sm truncate">{c.name}</div>
                    <div className="text-sm text-white/55 truncate">{c.slug || c.id}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md border border-amber-400/35 text-amber-300 text-sm font-mono shrink-0">
                    {c.item_count || 0} товаров
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'leads' && (
          <div className="rounded-2xl backdrop-blur-xl bg-black/35 border border-white/15 overflow-hidden shadow-2xl">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="backdrop-blur-xl bg-black/65 border-b border-white/15">
                  <tr>
                    <th className="p-3.5 text-white font-semibold text-sm">Дата</th>
                    <th className="p-3.5 text-white font-semibold text-sm">Клиент</th>
                    <th className="p-3.5 text-white font-semibold text-sm">Контакт</th>
                    <th className="p-3.5 text-white font-semibold text-sm">Товар / Тариф</th>
                    <th className="p-3.5 text-white font-semibold text-sm">Сумма</th>
                    <th className="p-3.5 text-white font-semibold text-sm">Комментарий</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {leads.map((l: any) => (
                    <tr key={l.id} className="hover:bg-white/[0.03]">
                      <td className="p-3.5 text-white/65 font-mono text-sm whitespace-nowrap">
                        {l.created_at || 'Недавно'}
                      </td>
                      <td className="p-3.5 font-semibold text-white text-sm">
                        {l.customer_name || 'Гость'}
                      </td>
                      <td className="p-3.5 font-mono text-amber-300 text-sm">{l.contact}</td>
                      <td className="p-3.5 text-white text-sm">
                        <div>{l.item_name || 'ИИ Решение'}</div>
                        <div className="text-sm text-white/60">{l.variant_name}</div>
                      </td>
                      <td className="p-3.5 font-mono text-white text-sm font-semibold">
                        {Number(l.price || 0).toLocaleString('ru-RU')} ₽
                      </td>
                      <td className="p-3.5 text-white/75 text-sm max-w-xs truncate">
                        {l.comment || '—'}
                      </td>
                    </tr>
                  ))}
                  {leads.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-white/55 text-sm">
                        Заявок на подключение пока нет.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <MarketProductModal
          isOpen={Boolean(isAddingProduct || editingProduct)}
          isEditing={Boolean(editingProduct)}
          isLoadingDetails={isLoadingDetails}
          productForm={productForm}
          setProductForm={setProductForm}
          onClose={() => {
            setIsAddingProduct(false);
            setEditingProduct(null);
          }}
          onSubmit={handleSaveProduct}
        />

        <LiquidConfirmDialog
          open={confirmModal.isOpen}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.confirmText || 'Подтвердить'}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        />
      </div>
    </SystemAdminLayout>
  );
};

export default AdminMarketPage;

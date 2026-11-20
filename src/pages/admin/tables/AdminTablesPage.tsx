import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { SystemAdminLayout } from '../SystemAdminLayout';
import { useSystemAdminStore } from '@/store/useSystemAdminStore';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { TablesDataGrid } from './TablesDataGrid';
import { AdminTablesModals, RestoreStepLog, RestoreCompletedSummary } from './AdminTablesModals';
import { executeJsonBackupRestore } from './restoreBackupHelper';
import {
  Database,
  RefreshCw,
  Search,
  Plus,
  Columns,
  List,
  Check,
  X,
  AlertCircle,
  FileSpreadsheet,
  FileUp,
  Download,
  Archive,
  Upload,
  FileCode,
  Layers,
  Sparkles,
  Calculator,
  Bot,
  SlidersHorizontal,
  FileText,
  Gift,
  Send,
  UserCheck,
  Compass,
  Lock,
  Shield,
  Server,
  ExternalLink
} from 'lucide-react';

export const AdminTablesPage: React.FC = () => {
  const {
    tables,
    selectedTable,
    currentTableRows,
    currentTableColumns,
    loading,
    error,
    successMessage,
    fetchTables,
    selectTable,
    deleteRow,
    deleteRows,
    updateRow,
    addRow,
    exportTableCsv,
    importTableCsv,
    exportAllTablesZip,
    downloadFullJsonBackup,
    confirmModal,
    showConfirmModal,
    closeConfirmModal,
    clearMessages
  } = useSystemAdminStore();

  const [tableSearch, setTableSearch] = useState('');
  const [rowSearch, setRowSearch] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'rows' | 'schema'>('rows');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string | number>>(new Set());

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTable = searchParams.get('table');

  const quickSections = useMemo(() => [
    { name: 'autopilot_settings', label: 'Настройки рассылок (Автопилот 10:00-17:00)', icon: Sparkles, route: '/system-admin/autopilot?tab=settings' },
    { name: 'protalk_logs', label: 'Логи AI и расходы', icon: Sparkles },
    { name: 'sav_user_calculations', label: 'История расчетов и ТЗ', icon: Calculator },
    { name: 'contracts', label: 'Договоры и заказы', icon: FileText },
    { name: 'partners', label: 'Реферальная сеть', icon: Gift },
    { name: 'sav_client_messages', label: 'Логи рассылок', icon: Send },
    { name: 'sav_message_templates', label: 'Шаблоны рассылок', icon: FileCode },
    { name: 'sav_telegram_profiles', label: 'Telegram профили', icon: UserCheck },
    { name: 'experts', label: 'Эксперты SAV', icon: Compass },
    { name: 'crm_admins', label: 'Администраторы', icon: Lock },
    { name: 'system_logs', label: 'Логи системы и аудита', icon: Shield }
  ], []);

  const handleSelectTable = (name: string, route?: string) => {
    if (route) {
      navigate(route);
      return;
    }
    setSearchParams({ table: name });
    selectTable(name);
  };

  useEffect(() => {
    if (urlTable && tables.length > 0) {
      if (selectedTable !== urlTable && tables.some(t => t.name === urlTable)) {
        selectTable(urlTable);
      }
    }
  }, [urlTable, tables, selectedTable, selectTable]);

  const [sortColumn, setSortColumn] = useState<string | null>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>('desc');
  const [rubFilterMode, setRubFilterMode] = useState<'all' | 'cost_only' | 'images_only' | 'text_only' | 'free_only' | 'custom'>('all');
  const [rubMin, setRubMin] = useState<string>('');
  const [rubMax, setRubMax] = useState<string>('');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  useEffect(() => {
    setSelectedRowIds(new Set());
    setRubFilterMode('all');
    setRubMin('');
    setRubMax('');
    setChannelFilter('all');
    setSortColumn('id');
    setSortDirection('desc');
  }, [selectedTable]);

  const [editingRow, setEditingRow] = useState<any | null>(null);
  const [isAddingRow, setIsAddingRow] = useState(false);
  const [rowFormData, setRowFormData] = useState<Record<string, any>>({});

  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState('TEXT');
  const [newColDefault, setNewColDefault] = useState('');
  const [columnActionLoading, setColumnActionLoading] = useState(false);

  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [csvContent, setCsvContent] = useState('');
  const [csvLoading, setCsvLoading] = useState(false);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  const [isRestoringJson, setIsRestoringJson] = useState(false);
  const [jsonContent, setJsonContent] = useState('');
  const [jsonLoading, setJsonLoading] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  const [restoreProgressActive, setRestoreProgressActive] = useState(false);
  const [restoreProgressPercent, setRestoreProgressPercent] = useState(0);
  const [restoreCurrentStage, setRestoreCurrentStage] = useState('');
  const [restoreCurrentDetail, setRestoreCurrentDetail] = useState('');
  const [restoreStepLogs, setRestoreStepLogs] = useState<RestoreStepLog[]>([]);
  const [restoreCompletedSummary, setRestoreCompletedSummary] = useState<RestoreCompletedSummary | null>(null);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const filteredTables = tables.filter(t =>
    t.name.toLowerCase().includes(tableSearch.toLowerCase())
  );

  const hasRubColumn = useMemo(() => {
    return currentTableColumns.some((c: any) => c.name === 'rub');
  }, [currentTableColumns]);

  const isProTalkLogs = selectedTable === 'protalk_logs';

  const availableChannels = useMemo(() => {
    if (!currentTableRows || currentTableRows.length === 0) return [];
    const set = new Set<string>();
    currentTableRows.forEach((r: any) => {
      if (r.channel_name && typeof r.channel_name === 'string' && r.channel_name.trim()) {
        set.add(r.channel_name.trim());
      }
    });
    return Array.from(set);
  }, [currentTableRows]);

  const filteredRows = useMemo(() => {
    return currentTableRows.filter(row => {
      if (rowSearch.trim()) {
        const searchLower = rowSearch.toLowerCase();
        const matches = Object.values(row).some(val =>
          String(val ?? '').toLowerCase().includes(searchLower)
        );
        if (!matches) return false;
      }

      if (channelFilter !== 'all') {
        const ch = String(row.channel_name || '').trim().toLowerCase();
        if (ch !== channelFilter.toLowerCase()) {
          return false;
        }
      }

      if (hasRubColumn) {
        const rubVal = Number(row.rub) || 0;
        const isImg = (rubVal >= 0.99 && rubVal <= 1.01) || Number(row.tokens_total) === 33333 || String(row.llm || '').includes('621') || String(row.channel_name || '').toLowerCase().includes('изображен');

        if (rubFilterMode === 'cost_only') {
          if (rubVal <= 0) return false;
        } else if (rubFilterMode === 'images_only') {
          if (!isImg) return false;
        } else if (rubFilterMode === 'text_only') {
          if (isImg || rubVal <= 0) return false;
        } else if (rubFilterMode === 'free_only') {
          if (rubVal > 0) return false;
        } else if (rubFilterMode === 'custom') {
          const min = rubMin !== '' ? parseFloat(rubMin) : -Infinity;
          const max = rubMax !== '' ? parseFloat(rubMax) : Infinity;
          if (rubVal < min || rubVal > max) return false;
        }
      }

      return true;
    });
  }, [currentTableRows, rowSearch, channelFilter, hasRubColumn, rubFilterMode, rubMin, rubMax]);

  const sortedAndFilteredRows = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredRows;

    return [...filteredRows].sort((a, b) => {
      const valA = a[sortColumn];
      const valB = b[sortColumn];

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return sortDirection === 'asc' ? 1 : -1;
      if (valB === null || valB === undefined) return sortDirection === 'asc' ? -1 : 1;

      const isNum = sortColumn === 'rub' || sortColumn.includes('tokens') || sortColumn === 'id' || typeof valA === 'number';
      if (isNum) {
        const numA = Number(valA) || 0;
        const numB = Number(valB) || 0;
        return sortDirection === 'asc' ? numA - numB : numB - numA;
      }

      if (sortColumn.includes('date') || sortColumn.includes('created') || sortColumn.includes('timestamp')) {
        const timeA = new Date(valA).getTime();
        const timeB = new Date(valB).getTime();
        if (!isNaN(timeA) && !isNaN(timeB)) {
          return sortDirection === 'asc' ? timeA - timeB : timeB - timeA;
        }
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDirection === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [filteredRows, sortColumn, sortDirection]);

  const rubMetrics = useMemo(() => {
    let totalRub = 0;
    let totalTokens = 0;
    let imagesCount = 0;
    let textCount = 0;
    let successCount = 0;
    let errorCount = 0;

    filteredRows.forEach(row => {
      const r = Number(row.rub) || 0;
      totalRub += r;
      const tok = Number(row.tokens_total) || 0;
      totalTokens += tok;

      const isImg = (r >= 0.99 && r <= 1.01) || tok === 33333 || String(row.llm || '').includes('621') || String(row.channel_name || '').toLowerCase().includes('изображен');
      if (isImg) {
        imagesCount++;
      } else if (r > 0 || tok > 0) {
        textCount++;
      }

      if (row.function_error) {
        errorCount++;
      } else if (row.bot_reply && !String(row.bot_reply).includes('Ожидание ответа')) {
        successCount++;
      }
    });

    const totalCount = filteredRows.length;
    const avgRub = totalCount > 0 ? (totalRub / totalCount) : 0;
    const conversionRate = totalCount > 0 ? Math.round((successCount / totalCount) * 100) : 100;

    return {
      totalRub,
      totalRubDisplay: totalRub >= 10 ? totalRub.toFixed(2) : totalRub.toFixed(4),
      totalTokens: totalTokens.toLocaleString('ru-RU'),
      imagesCount,
      textCount,
      successCount,
      errorCount,
      totalCount,
      avgRubDisplay: avgRub.toFixed(4),
      conversionRate
    };
  }, [filteredRows]);

  const handleSortClick = (colName: string) => {
    if (sortColumn === colName) {
      if (sortDirection === 'desc') {
        setSortDirection('asc');
      } else if (sortDirection === 'asc') {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(colName);
      setSortDirection('desc');
    }
  };

  const handleOpenAddRow = () => {
    const initialData: Record<string, any> = {};
    currentTableColumns.forEach((col: any) => {
      initialData[col.name] = col.name === 'id' ? `id_${Date.now()}` : '';
    });
    setRowFormData(initialData);
    setIsAddingRow(true);
  };

  const handleOpenEditRow = (row: any) => {
    setEditingRow(row);
    setRowFormData({ ...row });
  };

  const handleSaveRow = async () => {
    if (!selectedTable) return;
    if (editingRow) {
      const pkCol = currentTableColumns.find((c: any) => c.pk === 1 || c.pk === true)?.name || 'id';
      const id = editingRow[pkCol] || editingRow.id;
      await updateRow(selectedTable, id, rowFormData);
      setEditingRow(null);
    } else if (isAddingRow) {
      await addRow(selectedTable, rowFormData);
      setIsAddingRow(false);
    }
  };

  const getRowPkValue = (row: any) => {
    const pkCol = currentTableColumns.find((c: any) => c.pk === 1 || c.pk === true)?.name || 'id';
    return row[pkCol] !== undefined ? row[pkCol] : row.id;
  };

  const toggleRowSelection = (rowId: string | number) => {
    setSelectedRowIds(prev => {
      const next = new Set(prev);
      if (next.has(rowId)) {
        next.delete(rowId);
      } else {
        next.add(rowId);
      }
      return next;
    });
  };

  const isAllFilteredSelected = sortedAndFilteredRows.length > 0 && sortedAndFilteredRows.every(r => selectedRowIds.has(getRowPkValue(r)));
  const isSomeFilteredSelected = sortedAndFilteredRows.some(r => selectedRowIds.has(getRowPkValue(r))) && !isAllFilteredSelected;

  const toggleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      setSelectedRowIds(new Set());
    } else {
      const next = new Set(selectedRowIds);
      sortedAndFilteredRows.forEach(r => {
        const id = getRowPkValue(r);
        if (id !== undefined && id !== null) {
          next.add(id);
        }
      });
      setSelectedRowIds(next);
    }
  };

  const handleBatchDeleteClick = () => {
    if (!selectedTable || selectedRowIds.size === 0) return;
    const count = selectedRowIds.size;
    const idsList = Array.from(selectedRowIds);

    showConfirmModal({
      title: 'Массовое удаление записей',
      message: `Вы действительно хотите удалить ${count} выбранных записей из таблицы "${selectedTable}"? Это действие необратимо.`,
      confirmText: `Удалить выбранные (${count})`,
      danger: true,
      onConfirm: async () => {
        const success = await deleteRows(selectedTable, idsList);
        if (success) {
          setSelectedRowIds(new Set());
        }
        closeConfirmModal();
      }
    });
  };

  const handleDeleteRowClick = (row: any) => {
    if (!selectedTable) return;
    const pkCol = currentTableColumns.find((c: any) => c.pk === 1 || c.pk === true)?.name || 'id';
    const id = row[pkCol] || row.id;

    showConfirmModal({
      title: 'Удаление записи',
      message: `Вы действительно хотите удалить запись с идентификатором "${id}" из таблицы "${selectedTable}"? Это действие необратимо.`,
      confirmText: 'Удалить запись',
      danger: true,
      onConfirm: async () => {
        await deleteRow(selectedTable, id);
        setSelectedRowIds(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        closeConfirmModal();
      }
    });
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTable || !newColName.trim()) return;

    setColumnActionLoading(true);
    try {
      const res = await fetch(`/api/admin/table/${selectedTable}/column`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          columnName: newColName.trim(),
          columnType: newColType,
          defaultValue: newColDefault.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsAddingColumn(false);
        setNewColName('');
        setNewColDefault('');
        await selectTable(selectedTable);
        await fetchTables();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setColumnActionLoading(false);
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setCsvContent((event.target?.result as string) || '');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleJsonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setJsonContent((event.target?.result as string) || '');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleExecuteCsvImport = async () => {
    if (!selectedTable || !csvContent.trim()) return;
    setCsvLoading(true);
    const success = await importTableCsv(selectedTable, csvContent);
    setCsvLoading(false);
    if (success) {
      setIsImportingCsv(false);
      setCsvContent('');
    }
  };

  const handleExecuteJsonRestore = () =>
    executeJsonBackupRestore({
      jsonContent,
      selectedTable,
      fetchTables,
      selectTable,
      setJsonLoading,
      setRestoreProgressActive,
      setRestoreCompletedSummary,
      setRestoreProgressPercent,
      setRestoreCurrentStage,
      setRestoreCurrentDetail,
      setRestoreStepLogs
    });

  return (
    <SystemAdminLayout
      title="Таблицы BD ProTalk"
      subtitle={`Управление структурой базы данных BD ProTalk (PostgreSQL, ${tables.length} таблиц зарегистрировано)`}
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="export-zip-btn"
            onClick={exportAllTablesZip}
            title="Скачать все таблицы базы данных в ZIP архиве (отдельные CSV файлы)"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-400/30 backdrop-blur-xl bg-black/40 hover:border-amber-400 text-amber-200 hover:text-white transition-all text-sm font-medium shadow-md shadow-amber-500/10"
          >
            <Archive className="w-4 h-4 text-amber-300" />
            <span>Все таблицы в ZIP</span>
          </button>

          <button
            id="backup-json-btn"
            onClick={downloadFullJsonBackup}
            title="Скачать полный снимок всей базы данных (структура + данные) в JSON"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white transition-all text-sm font-medium"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>Бэкап JSON</span>
          </button>

          <button
            id="restore-json-btn"
            onClick={() => {
              setJsonContent('');
              setIsRestoringJson(true);
            }}
            title="Восстановить структуру и данные базы данных из JSON файла"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white transition-all text-sm font-medium"
          >
            <Upload className="w-4 h-4 text-amber-300" />
            <span>Восстановить JSON</span>
          </button>

          <button
            id="refresh-tables-btn"
            onClick={() => {
              fetchTables();
              if (selectedTable) selectTable(selectedTable);
            }}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white transition-all text-sm font-medium"
          >
            <RefreshCw className={`w-4 h-4 text-amber-300 ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>
      }
    >
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        danger={confirmModal.danger}
        onConfirm={confirmModal.onConfirm || (() => {})}
        onClose={closeConfirmModal}
      />

      {error && (
        <div id="admin-error-banner" className="mb-6 p-4 rounded-xl backdrop-blur-2xl bg-black/30 border border-amber-400/50 flex items-center justify-between text-white text-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-300 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={clearMessages} className="p-1 text-white/60 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div id="admin-success-banner" className="mb-6 p-4 rounded-xl backdrop-blur-2xl bg-black/30 border border-amber-400/50 flex items-center justify-between text-white text-sm">
          <div className="flex items-center gap-3">
            <Check className="w-5 h-5 text-amber-300 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={clearMessages} className="p-1 text-white/60 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div id="admin-autopilot-hub-banner" className="mb-6 p-5 sm:p-6 rounded-2xl backdrop-blur-2xl bg-black/40 border border-amber-300/40 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              <div className="p-2 rounded-xl border border-amber-300/50 bg-amber-400/15 text-amber-300">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="text-base sm:text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-100 bg-clip-text text-transparent text-smoke-anim">
                Настройки отправки рассылок и автопилота мемов
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg border border-amber-300/40 text-amber-200 text-sm font-semibold">
                10:00 — 17:00 МСК
              </span>
              <span className="px-2.5 py-0.5 rounded-lg border border-white/20 text-white/80 text-sm font-semibold">
                Защита от ночной отправки
              </span>
            </div>
            <p className="text-sm text-white/80 leading-relaxed">
              Центр управления регулярными рассылками: автоматическая генерация сатирических бизнес-мемов в 07:00 МСК, моментальный тестовый предпросмотр администратору (ID: 169262990) и случайная каскадная доставка клиентам и партнерам строго с 10:00 до 17:00 по Москве.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap shrink-0 w-full sm:w-auto">
            <button
              type="button"
              id="goto-autopilot-settings-btn"
              onClick={() => navigate('/system-admin/autopilot?tab=settings')}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 hover:text-white transition-all text-sm font-semibold shadow-lg shadow-amber-500/10"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-300" />
              <span>Параметры и расписание</span>
            </button>
            <button
              type="button"
              id="goto-autopilot-editor-btn"
              onClick={() => navigate('/system-admin/autopilot?tab=editor')}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 bg-black/30 hover:border-amber-300/50 text-white transition-all text-sm font-medium"
            >
              <Bot className="w-4 h-4 text-amber-300" />
              <span>Конструктор мемов</span>
            </button>
          </div>
        </div>
      </div>

      <div id="admin-quick-sections" className="mb-6 p-4 sm:p-5 rounded-2xl backdrop-blur-2xl bg-black/35 border border-white/20 shadow-2xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg border border-amber-300/40 bg-black/30 text-amber-300">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Быстрый переход к разделам базы данных</h3>
              <p className="text-sm text-white/60">Все ключевые таблицы системы объединены в едином реестре BD ProTalk</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/greenland/admin')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-300/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-sm font-semibold transition-all shadow-sm shrink-0"
            title="Открыть штаб экосистемы Greenland AI"
          >
            <Server className="w-4 h-4 text-amber-300" />
            <span>Штаб партнерки Greenland</span>
            <ExternalLink className="w-3.5 h-3.5 text-amber-300/70" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quickSections.map((sec) => {
            const isSelected = selectedTable === sec.name;
            const Icon = sec.icon;
            const tableItem = tables.find(t => t.name === sec.name);
            const count = tableItem?.rowCount ?? null;

            return (
              <button
                key={sec.name}
                type="button"
                id={`quick-section-${sec.name}`}
                onClick={() => handleSelectTable(sec.name, sec.route)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                  isSelected
                    ? 'border border-amber-300 bg-amber-400/25 text-amber-200 shadow-md shadow-amber-400/15 font-semibold'
                    : 'border border-white/15 bg-black/30 text-white/80 hover:text-white hover:border-amber-300/40'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-200' : 'text-amber-300/80'}`} />
                <span>{sec.label}</span>
                {count !== null && (
                  <span className={`px-1.5 py-0.5 rounded text-sm font-mono ${
                    isSelected ? 'bg-amber-300/20 text-amber-100' : 'bg-white/10 text-white/50'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 p-4 sm:p-5 rounded-2xl backdrop-blur-2xl bg-black/25 border border-white/10 shadow-xl flex flex-col h-[780px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-300" />
              <h2 className="text-base font-semibold text-white">Список таблиц ({tables.length})</h2>
            </div>
          </div>

          <div className="relative mb-3">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="search-tables-input"
              type="text"
              placeholder="Поиск по таблицам..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white placeholder-white/40 text-sm focus:outline-none focus:border-amber-400/50"
            />
          </div>

          <button
            type="button"
            id="quick-jump-protalk-logs-btn"
            onClick={() => {
              handleSelectTable('protalk_logs');
              setTableSearch('');
            }}
            className={`w-full text-left mb-3 px-3 py-2 rounded-xl text-sm transition-all flex items-center justify-between border ${
              selectedTable === 'protalk_logs'
                ? 'border-amber-300 bg-amber-400/20 text-amber-200 shadow-md shadow-amber-400/10 font-bold'
                : 'border-amber-400/35 bg-black/40 hover:border-amber-300 text-amber-300 hover:text-amber-100 shadow-sm'
            }`}
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">protalk_logs</span>
            </span>
            <span className="px-2 py-0.5 rounded-lg border border-amber-400/30 bg-black/40 text-amber-300 text-sm font-mono whitespace-nowrap">
              Расходы AI
            </span>
          </button>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
            {filteredTables.map((t) => {
              const isSelected = selectedTable === t.name;
              return (
                <button
                  key={t.name}
                  id={`table-item-${t.name}`}
                  onClick={() => handleSelectTable(t.name)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all flex items-center justify-between ${
                    isSelected
                      ? 'border border-amber-400/50 bg-black/40 text-white shadow-md shadow-amber-400/10'
                      : 'border border-transparent hover:border-white/15 bg-black/10 text-white/80 hover:text-white'
                  }`}
                >
                  <span className="font-mono truncate max-w-[170px] text-sm">{t.name}</span>
                  <span className="px-2 py-0.5 rounded-lg border border-white/10 bg-black/30 text-white/60 font-mono text-sm">
                    {t.rowCount}
                  </span>
                </button>
              );
            })}

            {filteredTables.length === 0 && (
              <div className="p-4 text-center text-white/50 text-sm">
                Таблицы не найдены
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 p-5 sm:p-6 rounded-2xl backdrop-blur-2xl bg-black/25 border border-white/10 shadow-xl flex flex-col h-[780px]">
          {selectedTable ? (
            <>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-white/10 mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-bold bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent font-mono">
                      {selectedTable}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-lg border border-amber-400/30 bg-black/30 text-amber-200 text-sm font-mono">
                      {currentTableRows.length} записей
                    </span>
                  </div>
                  <p className="text-white/60 text-sm mt-0.5">
                    Структура: {currentTableColumns.length} колонок
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="p-1 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 flex items-center gap-1">
                    <button
                      id="view-rows-tab-btn"
                      onClick={() => setActiveSubTab('rows')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
                        activeSubTab === 'rows'
                          ? 'border border-amber-400/40 bg-black/40 text-amber-300'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Данные</span>
                    </button>
                    <button
                      id="view-schema-tab-btn"
                      onClick={() => setActiveSubTab('schema')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
                        activeSubTab === 'schema'
                          ? 'border border-amber-400/40 bg-black/40 text-amber-300'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      <Columns className="w-3.5 h-3.5" />
                      <span>Колонки</span>
                    </button>
                  </div>

                  <button
                    id="export-table-csv-btn"
                    onClick={() => exportTableCsv(selectedTable)}
                    title={`Экспорт таблицы ${selectedTable} в CSV`}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white text-sm font-medium transition-all"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                    <span>Экспорт CSV</span>
                  </button>

                  <button
                    id="import-table-csv-btn"
                    onClick={() => {
                      setCsvContent('');
                      setIsImportingCsv(true);
                    }}
                    title={`Импорт данных из CSV в таблицу ${selectedTable}`}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white text-sm font-medium transition-all"
                  >
                    <FileUp className="w-3.5 h-3.5 text-amber-300" />
                    <span>Импорт CSV</span>
                  </button>

                  <button
                    id="add-column-btn"
                    onClick={() => setIsAddingColumn(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 backdrop-blur-xl bg-black/30 hover:border-amber-400/40 text-white/90 hover:text-white text-sm font-medium transition-all"
                  >
                    <Columns className="w-3.5 h-3.5 text-amber-300" />
                    <span>Добавить колонку</span>
                  </button>

                  <button
                    id="add-row-btn"
                    onClick={handleOpenAddRow}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400/50 backdrop-blur-xl bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10"
                  >
                    <Plus className="w-4 h-4 text-amber-300" />
                    <span>Добавить запись</span>
                  </button>
                </div>
              </div>

              <TablesDataGrid
                activeSubTab={activeSubTab}
                currentTableRows={currentTableRows}
                currentTableColumns={currentTableColumns}
                sortedAndFilteredRows={sortedAndFilteredRows}
                hasRubColumn={hasRubColumn}
                isProTalkLogs={isProTalkLogs}
                rubMetrics={rubMetrics}
                rubFilterMode={rubFilterMode}
                setRubFilterMode={setRubFilterMode}
                rubMin={rubMin}
                setRubMin={setRubMin}
                rubMax={rubMax}
                setRubMax={setRubMax}
                availableChannels={availableChannels}
                channelFilter={channelFilter}
                setChannelFilter={setChannelFilter}
                rowSearch={rowSearch}
                setRowSearch={setRowSearch}
                selectedRowIds={selectedRowIds}
                setSelectedRowIds={setSelectedRowIds}
                sortColumn={sortColumn}
                sortDirection={sortDirection}
                handleSortClick={handleSortClick}
                isAllFilteredSelected={isAllFilteredSelected}
                isSomeFilteredSelected={isSomeFilteredSelected}
                toggleSelectAllFiltered={toggleSelectAllFiltered}
                toggleRowSelection={toggleRowSelection}
                getRowPkValue={getRowPkValue}
                onBatchDeleteClick={handleBatchDeleteClick}
                onOpenEditRow={handleOpenEditRow}
                onDeleteRowClick={handleDeleteRowClick}
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-white/50 space-y-3">
              <Database className="w-12 h-12 text-amber-300/40" />
              <p className="text-base">Выберите таблицу из списка слева для просмотра и редактирования записей</p>
            </div>
          )}
        </div>
      </div>

      <AdminTablesModals
        selectedTable={selectedTable}
        currentTableColumns={currentTableColumns}
        loading={loading}
        editingRow={editingRow}
        isAddingRow={isAddingRow}
        rowFormData={rowFormData}
        setRowFormData={setRowFormData}
        onCloseRowModal={() => {
          setEditingRow(null);
          setIsAddingRow(false);
        }}
        onSaveRow={handleSaveRow}
        isAddingColumn={isAddingColumn}
        setIsAddingColumn={setIsAddingColumn}
        newColName={newColName}
        setNewColName={setNewColName}
        newColType={newColType}
        setNewColType={setNewColType}
        newColDefault={newColDefault}
        setNewColDefault={setNewColDefault}
        columnActionLoading={columnActionLoading}
        onAddColumn={handleAddColumn}
        isImportingCsv={isImportingCsv}
        setIsImportingCsv={setIsImportingCsv}
        csvContent={csvContent}
        setCsvContent={setCsvContent}
        csvLoading={csvLoading}
        csvFileInputRef={csvFileInputRef}
        onCsvFileUpload={handleCsvFileUpload}
        onExecuteCsvImport={handleExecuteCsvImport}
        isRestoringJson={isRestoringJson}
        setIsRestoringJson={setIsRestoringJson}
        jsonContent={jsonContent}
        setJsonContent={setJsonContent}
        jsonLoading={jsonLoading}
        jsonFileInputRef={jsonFileInputRef}
        onJsonFileUpload={handleJsonFileUpload}
        onExecuteJsonRestore={handleExecuteJsonRestore}
        restoreProgressActive={restoreProgressActive}
        setRestoreProgressActive={setRestoreProgressActive}
        restoreProgressPercent={restoreProgressPercent}
        restoreCurrentStage={restoreCurrentStage}
        restoreCurrentDetail={restoreCurrentDetail}
        restoreStepLogs={restoreStepLogs}
        restoreCompletedSummary={restoreCompletedSummary}
      />
    </SystemAdminLayout>
  );
};

export default AdminTablesPage;

import React from 'react';
import {
  Search,
  Edit2,
  Trash2,
  Coins,
  TrendingUp,
  Sparkles,
  Calculator,
  Filter,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Bot,
  Image as ImageIcon
} from 'lucide-react';

interface RubMetrics {
  totalRub: number;
  totalRubDisplay: string;
  totalTokens: string;
  imagesCount: number;
  textCount: number;
  successCount: number;
  errorCount: number;
  totalCount: number;
  avgRubDisplay: string;
  conversionRate: number;
}

interface TablesDataGridProps {
  activeSubTab: 'rows' | 'schema';
  currentTableRows: any[];
  currentTableColumns: any[];
  sortedAndFilteredRows: any[];
  hasRubColumn: boolean;
  isProTalkLogs: boolean;
  rubMetrics: RubMetrics;
  rubFilterMode: 'all' | 'cost_only' | 'images_only' | 'text_only' | 'free_only' | 'custom';
  setRubFilterMode: (v: 'all' | 'cost_only' | 'images_only' | 'text_only' | 'free_only' | 'custom') => void;
  rubMin: string;
  setRubMin: (v: string) => void;
  rubMax: string;
  setRubMax: (v: string) => void;
  availableChannels: string[];
  channelFilter: string;
  setChannelFilter: (v: string) => void;
  rowSearch: string;
  setRowSearch: (v: string) => void;
  selectedRowIds: Set<string | number>;
  setSelectedRowIds: React.Dispatch<React.SetStateAction<Set<string | number>>>;
  sortColumn: string | null;
  sortDirection: 'asc' | 'desc' | null;
  handleSortClick: (colName: string) => void;
  isAllFilteredSelected: boolean;
  isSomeFilteredSelected: boolean;
  toggleSelectAllFiltered: () => void;
  toggleRowSelection: (rowId: string | number) => void;
  getRowPkValue: (row: any) => any;
  onBatchDeleteClick: () => void;
  onOpenEditRow: (row: any) => void;
  onDeleteRowClick: (row: any) => void;
}

export const TablesDataGrid: React.FC<TablesDataGridProps> = ({
  activeSubTab,
  currentTableRows,
  currentTableColumns,
  sortedAndFilteredRows,
  hasRubColumn,
  isProTalkLogs,
  rubMetrics,
  rubFilterMode,
  setRubFilterMode,
  rubMin,
  setRubMin,
  rubMax,
  setRubMax,
  availableChannels,
  channelFilter,
  setChannelFilter,
  rowSearch,
  setRowSearch,
  selectedRowIds,
  setSelectedRowIds,
  sortColumn,
  sortDirection,
  handleSortClick,
  isAllFilteredSelected,
  isSomeFilteredSelected,
  toggleSelectAllFiltered,
  toggleRowSelection,
  getRowPkValue,
  onBatchDeleteClick,
  onOpenEditRow,
  onDeleteRowClick
}) => {
  if (activeSubTab === 'schema') {
    return (
      <div className="flex-1 overflow-auto border border-white/10 rounded-xl scrollbar-thin">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="sticky top-0 backdrop-blur-2xl bg-black/60 border-b border-white/10">
            <tr>
              <th className="p-3 text-amber-300 font-semibold font-mono">Колонка</th>
              <th className="p-3 text-amber-300 font-semibold font-mono">Тип данных</th>
              <th className="p-3 text-amber-300 font-semibold font-mono">Primary Key</th>
              <th className="p-3 text-amber-300 font-semibold font-mono">Not Null</th>
              <th className="p-3 text-amber-300 font-semibold font-mono">Default</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 font-mono">
            {currentTableColumns.map((col: any) => (
              <tr key={col.name} className="hover:bg-white/5">
                <td className="p-3 text-white font-medium">{col.name}</td>
                <td className="p-3 text-amber-200">{col.type || 'TEXT'}</td>
                <td className="p-3">
                  {col.pk === 1 || col.pk === true ? (
                    <span className="px-2 py-0.5 rounded border border-amber-400/50 bg-black/30 text-amber-300 text-sm">
                      Primary Key
                    </span>
                  ) : (
                    <span className="text-white/30">—</span>
                  )}
                </td>
                <td className="p-3">
                  {col.notNull === 1 || col.notNull === true ? (
                    <span className="text-white/90 text-sm">Not Null</span>
                  ) : (
                    <span className="text-white/30 text-sm">Null</span>
                  )}
                </td>
                <td className="p-3 text-white/60">{col.defaultValue ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {(hasRubColumn || isProTalkLogs) && (
        <div className="mb-4 p-4 rounded-2xl backdrop-blur-2xl bg-black/40 border border-amber-400/40 shadow-xl flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="p-3 rounded-xl border border-amber-400/40 bg-black/50 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-amber-300 text-sm">
                <span className="font-medium">Расход по фильтру</span>
                <Coins className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent font-mono">
                {rubMetrics.totalRubDisplay} ₽
              </div>
              <span className="text-white/50 text-sm mt-0.5">сумма колонки rub</span>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/35 flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-300 text-sm">
                <span>Картинки (1 ₽)</span>
                <ImageIcon className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-white font-mono">
                {rubMetrics.imagesCount} шт.
              </div>
              <span className="text-amber-300 text-sm mt-0.5">ф. 621 ({rubMetrics.imagesCount} ₽)</span>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/35 flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-300 text-sm">
                <span>Текстовые</span>
                <Bot className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-white font-mono">
                {rubMetrics.textCount} шт.
              </div>
              <span className="text-white/50 text-sm mt-0.5">&lt; 1 ₽ за запрос</span>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/35 flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-300 text-sm">
                <span>Всего токенов</span>
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-white font-mono">
                {rubMetrics.totalTokens}
              </div>
              <span className="text-white/50 text-sm mt-0.5">tokens_total</span>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/35 flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-300 text-sm">
                <span>Средний расход</span>
                <Calculator className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-white font-mono">
                {rubMetrics.avgRubDisplay} ₽
              </div>
              <span className="text-white/50 text-sm mt-0.5">за 1 запрос</span>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/35 flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-300 text-sm">
                <span>Конверсия ответов</span>
                <TrendingUp className="w-4 h-4 text-amber-300" />
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-amber-300 font-mono">
                {rubMetrics.conversionRate}%
              </div>
              <span className="text-white/50 text-sm mt-0.5">{rubMetrics.successCount} из {rubMetrics.totalCount}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-200 font-medium mr-1 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-amber-300" />
                Фильтр по рублям:
              </span>
              {[
                { id: 'all', label: `Все (${currentTableRows.length})` },
                { id: 'cost_only', label: 'С расходом (> 0 ₽)' },
                { id: 'images_only', label: 'Картинки (1 ₽)' },
                { id: 'text_only', label: 'Текст (< 1 ₽)' },
                { id: 'free_only', label: '0 ₽' },
                { id: 'custom', label: 'Диапазон' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRubFilterMode(f.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                    rubFilterMode === f.id
                      ? 'border border-amber-300 bg-amber-400/20 text-amber-200 shadow-sm font-bold'
                      : 'border border-white/15 bg-black/30 text-zinc-300 hover:text-white hover:border-white/30'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              {rubFilterMode === 'custom' && (
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="number"
                    placeholder="От ₽"
                    step="0.0001"
                    value={rubMin}
                    onChange={(e) => setRubMin(e.target.value)}
                    className="w-20 px-2.5 py-1 rounded-lg border border-white/20 bg-black/40 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                  <span className="text-white/40 text-sm">—</span>
                  <input
                    type="number"
                    placeholder="До ₽"
                    step="0.0001"
                    value={rubMax}
                    onChange={(e) => setRubMax(e.target.value)}
                    className="w-20 px-2.5 py-1 rounded-lg border border-white/20 bg-black/40 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                  {(rubMin || rubMax) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRubMin('');
                        setRubMax('');
                      }}
                      className="text-sm text-zinc-400 hover:text-white underline ml-1"
                    >
                      Сброс
                    </button>
                  )}
                </div>
              )}
            </div>

            {availableChannels.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-zinc-300">Канал:</span>
                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-white/20 bg-black/50 text-white text-sm focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="all">Все каналы</option>
                  {availableChannels.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="search-rows-input"
            type="text"
            placeholder="Поиск по строкам текущей таблицы..."
            value={rowSearch}
            onChange={(e) => setRowSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white placeholder-white/40 text-sm focus:outline-none focus:border-amber-400/50"
          />
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {selectedRowIds.size > 0 && (
            <span className="text-amber-300 text-sm font-medium">
              Выбрано: {selectedRowIds.size}
            </span>
          )}
          <span className="text-white/50 text-sm font-mono">
            Показано {sortedAndFilteredRows.length} из {currentTableRows.length}
          </span>
          {sortColumn && (
            <span className="text-amber-300/80 text-sm font-mono border border-amber-400/30 px-2 py-0.5 rounded-lg bg-black/30 flex items-center gap-1">
              <span>Сортировка: {sortColumn}</span>
              {sortDirection === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
            </span>
          )}
        </div>
      </div>

      {selectedRowIds.size > 0 && (
        <div className="mb-3 p-3 rounded-2xl backdrop-blur-2xl bg-black/40 border border-amber-400/40 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-white text-sm font-medium">
              Выбрано записей: <span className="font-bold text-amber-300 font-mono">{selectedRowIds.size}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="deselect-all-rows-btn"
              type="button"
              onClick={() => setSelectedRowIds(new Set())}
              className="px-3 py-1.5 rounded-xl border border-white/20 bg-black/30 hover:border-white/40 text-white/80 hover:text-white text-sm transition-all"
            >
              Снять выбор
            </button>
            <button
              id="delete-selected-rows-btn"
              type="button"
              onClick={onBatchDeleteClick}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent hover:from-amber-500/30 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10"
            >
              <Trash2 className="w-4 h-4 text-amber-300" />
              <span>Удалить выбранные ({selectedRowIds.size})</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto border border-white/10 rounded-xl scrollbar-thin">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="sticky top-0 backdrop-blur-2xl bg-black/60 border-b border-white/10 z-10">
            <tr>
              <th className="p-3 w-12 text-center">
                <input
                  id="select-all-rows-checkbox"
                  type="checkbox"
                  checked={isAllFilteredSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = isSomeFilteredSelected;
                  }}
                  onChange={toggleSelectAllFiltered}
                  className="w-4 h-4 rounded border-amber-400/40 bg-black/40 text-amber-500 focus:ring-amber-400/30 focus:ring-offset-0 cursor-pointer accent-amber-500"
                  title={isAllFilteredSelected ? 'Снять выбор со всех' : 'Выбрать все отфильтрованные'}
                />
              </th>
              <th className="p-3 text-amber-300 font-semibold whitespace-nowrap text-sm">Действия</th>
              {currentTableColumns.map((col: any) => {
                const isSorted = sortColumn === col.name;
                return (
                  <th
                    key={col.name}
                    onClick={() => handleSortClick(col.name)}
                    className={`p-3 font-semibold whitespace-nowrap text-sm font-mono cursor-pointer select-none transition-colors group ${
                      isSorted ? 'text-amber-300 bg-amber-400/10' : 'text-white/90 hover:text-amber-200 hover:bg-white/5'
                    }`}
                    title="Нажмите для сортировки по этой колонке"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.name}</span>
                      {col.pk === 1 && (
                        <span className="px-1.5 py-0.5 rounded border border-amber-400/40 text-amber-200 text-sm font-mono">
                          PK
                        </span>
                      )}
                      {isSorted ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-amber-300 inline" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-amber-300 inline" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-white/30 group-hover:text-amber-300/60 inline transition-colors" />
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {sortedAndFilteredRows.map((row, idx) => {
              const rowId = getRowPkValue(row);
              const isSelected = rowId !== undefined && selectedRowIds.has(rowId);

              return (
                <tr
                  key={idx}
                  className={`transition-colors ${isSelected ? 'bg-amber-400/10 hover:bg-amber-400/15' : 'hover:bg-white/5'}`}
                >
                  <td className="p-3 w-12 text-center">
                    <input
                      id={`select-row-checkbox-${idx}`}
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => rowId !== undefined && toggleRowSelection(rowId)}
                      className="w-4 h-4 rounded border-amber-400/40 bg-black/40 text-amber-500 focus:ring-amber-400/30 focus:ring-offset-0 cursor-pointer accent-amber-500"
                      title="Выбрать строку для удаления"
                    />
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        id={`edit-row-${idx}`}
                        onClick={() => onOpenEditRow(row)}
                        className="p-1.5 rounded-lg border border-white/10 bg-black/20 hover:border-amber-400/50 text-white/80 hover:text-white transition-all"
                        title="Редактировать запись"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-amber-300" />
                      </button>
                      <button
                        id={`delete-row-${idx}`}
                        onClick={() => onDeleteRowClick(row)}
                        className="p-1.5 rounded-lg border border-white/10 bg-black/20 hover:border-amber-400/50 text-white/80 hover:text-amber-300 transition-all"
                        title="Удалить запись"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-amber-300" />
                      </button>
                    </div>
                  </td>
                  {currentTableColumns.map((col: any) => {
                    const val = row[col.name];
                    const isSortedCol = sortColumn === col.name;

                    if (col.name === 'rub') {
                      const num = Number(val) || 0;
                      const isImage =
                        (num >= 0.99 && num <= 1.01) ||
                        Number(row.tokens_total) === 33333 ||
                        String(row.llm || '').includes('621') ||
                        String(row.channel_name || '').toLowerCase().includes('изображен');
                      return (
                        <td key={col.name} className={`p-3 font-mono text-sm whitespace-nowrap ${isSortedCol ? 'bg-amber-400/5' : ''}`}>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold text-sm ${
                              isImage
                                ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                                : num > 0
                                  ? 'border-amber-400/40 bg-black/40 text-amber-300'
                                  : 'border-white/10 bg-black/20 text-white/40 font-normal'
                            }`}
                          >
                            {num >= 10 ? num.toFixed(2) : num.toFixed(4)} ₽
                            {isImage && <span className="text-sm font-semibold text-amber-200 px-1 rounded bg-amber-400/30">1 ₽ (ф. 621)</span>}
                          </span>
                        </td>
                      );
                    }

                    if (
                      col.name === 'bot_reply' &&
                      typeof val === 'string' &&
                      (val.includes('.png') || val.includes('.jpg') || val.includes('.jpeg') || val.includes('.webp') || val.includes('amazonaws.com') || val.includes('fal.media'))
                    ) {
                      return (
                        <td key={col.name} className={`p-3 font-mono text-sm text-white/90 max-w-xs truncate ${isSortedCol ? 'bg-amber-400/5' : ''}`}>
                          <div className="flex items-center gap-2">
                            <a href={val} target="_blank" rel="noopener noreferrer" className="shrink-0 group">
                              <img src={val} alt="AI Gen" className="w-8 h-8 rounded-lg object-cover border border-amber-400/40 hover:scale-110 transition-transform" />
                            </a>
                            <a href={val} target="_blank" rel="noopener noreferrer" className="text-amber-300 hover:underline truncate text-sm">
                              {val}
                            </a>
                          </div>
                        </td>
                      );
                    }

                    const isLong = typeof val === 'string' && val.length > 50;
                    return (
                      <td
                        key={col.name}
                        className={`p-3 font-mono text-sm text-white/80 max-w-xs truncate ${isSortedCol ? 'bg-amber-400/5 text-amber-100' : ''}`}
                        title={String(val ?? '')}
                      >
                        {val === null ? (
                          <span className="text-white/30 italic">NULL</span>
                        ) : isLong ? (
                          `${String(val).slice(0, 50)}...`
                        ) : (
                          String(val)
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {sortedAndFilteredRows.length === 0 && (
              <tr>
                <td colSpan={currentTableColumns.length + 2} className="p-8 text-center text-white/40 text-sm">
                  В этой таблице пока нет данных или записи не соответствуют выбранным фильтрам
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

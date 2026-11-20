import React from 'react';
import {
  X,
  FileUp,
  Upload,
  FileCode,
  Loader2,
  CheckCircle2,
  Database,
  Check,
  AlertCircle
} from 'lucide-react';

export interface RestoreStepLog {
  id: string;
  tableName: string;
  rows: number;
  status: 'pending' | 'processing' | 'done' | 'failed';
}

export interface RestoreCompletedSummary {
  totalTables: number;
  totalRows: number;
  durationSeconds: number;
}

interface AdminTablesModalsProps {
  selectedTable: string | null;
  currentTableColumns: any[];
  loading: boolean;

  editingRow: any | null;
  isAddingRow: boolean;
  rowFormData: Record<string, any>;
  setRowFormData: (d: Record<string, any>) => void;
  onCloseRowModal: () => void;
  onSaveRow: () => void;

  isAddingColumn: boolean;
  setIsAddingColumn: (v: boolean) => void;
  newColName: string;
  setNewColName: (v: string) => void;
  newColType: string;
  setNewColType: (v: string) => void;
  newColDefault: string;
  setNewColDefault: (v: string) => void;
  columnActionLoading: boolean;
  onAddColumn: (e: React.FormEvent) => void;

  isImportingCsv: boolean;
  setIsImportingCsv: (v: boolean) => void;
  csvContent: string;
  setCsvContent: (v: string) => void;
  csvLoading: boolean;
  csvFileInputRef: React.RefObject<HTMLInputElement>;
  onCsvFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExecuteCsvImport: () => void;

  isRestoringJson: boolean;
  setIsRestoringJson: (v: boolean) => void;
  jsonContent: string;
  setJsonContent: (v: string) => void;
  jsonLoading: boolean;
  jsonFileInputRef: React.RefObject<HTMLInputElement>;
  onJsonFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExecuteJsonRestore: () => void;

  restoreProgressActive: boolean;
  setRestoreProgressActive: (v: boolean) => void;
  restoreProgressPercent: number;
  restoreCurrentStage: string;
  restoreCurrentDetail: string;
  restoreStepLogs: RestoreStepLog[];
  restoreCompletedSummary: RestoreCompletedSummary | null;
}

export const AdminTablesModals: React.FC<AdminTablesModalsProps> = ({
  selectedTable,
  currentTableColumns,
  loading,
  editingRow,
  isAddingRow,
  rowFormData,
  setRowFormData,
  onCloseRowModal,
  onSaveRow,
  isAddingColumn,
  setIsAddingColumn,
  newColName,
  setNewColName,
  newColType,
  setNewColType,
  newColDefault,
  setNewColDefault,
  columnActionLoading,
  onAddColumn,
  isImportingCsv,
  setIsImportingCsv,
  csvContent,
  setCsvContent,
  csvLoading,
  csvFileInputRef,
  onCsvFileUpload,
  onExecuteCsvImport,
  isRestoringJson,
  setIsRestoringJson,
  jsonContent,
  setJsonContent,
  jsonLoading,
  jsonFileInputRef,
  onJsonFileUpload,
  onExecuteJsonRestore,
  restoreProgressActive,
  setRestoreProgressActive,
  restoreProgressPercent,
  restoreCurrentStage,
  restoreCurrentDetail,
  restoreStepLogs,
  restoreCompletedSummary
}) => {
  return (
    <>
      {/* Row Edit/Add Modal */}
      {(editingRow || isAddingRow) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent select-none overflow-y-auto">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl backdrop-blur-2xl bg-black/40 border border-white/20 p-6 flex flex-col shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-white/10 mb-4">
              <h3 className="text-lg font-bold text-white">
                {editingRow ? `Редактирование записи в ${selectedTable}` : `Добавление записи в ${selectedTable}`}
              </h3>
              <button
                onClick={onCloseRowModal}
                className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
              {currentTableColumns.map((col: any) => {
                const isPk = col.pk === 1 || col.pk === true;
                const val = rowFormData[col.name] ?? '';
                const isLongText =
                  typeof val === 'string' &&
                  (val.length > 50 ||
                    val.includes('\n') ||
                    val.includes('{') ||
                    col.name.includes('prompt') ||
                    col.name.includes('config') ||
                    col.name.includes('description') ||
                    col.name.includes('data') ||
                    col.name.includes('json') ||
                    col.name.includes('features') ||
                    col.name.includes('rules'));

                return (
                  <div key={col.name} className="space-y-1">
                    <div className="flex justify-between items-center gap-2 flex-wrap">
                      <label className="block text-sm font-mono text-white/80">
                        {col.name} {isPk && <span className="text-amber-300 font-semibold">(Primary Key)</span>}
                      </label>
                      <span className="text-sm text-white/50 font-mono">
                        {col.type || 'TEXT'} (тяните за угол для изменения высоты)
                      </span>
                    </div>
                    <textarea
                      disabled={Boolean(isPk && editingRow)}
                      value={val}
                      rows={isLongText ? 4 : 2}
                      onChange={(e) =>
                        setRowFormData({
                          ...rowFormData,
                          [col.name]: e.target.value
                        })
                      }
                      className="w-full p-2.5 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50 disabled:opacity-50 resize-y min-h-[46px]"
                      placeholder={`Значение для ${col.name}...`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/10 mt-4">
              <button
                type="button"
                onClick={onCloseRowModal}
                className="px-4 py-2 rounded-xl border border-white/15 bg-black/20 hover:border-white/30 text-white/80 text-sm font-medium transition-all"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={onSaveRow}
                disabled={loading}
                className="px-5 py-2 rounded-xl border border-amber-400/50 bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10"
              >
                {loading ? 'Сохранение...' : 'Сохранить запись'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Column Modal */}
      {isAddingColumn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent select-none overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl backdrop-blur-2xl bg-black/40 border border-white/20 p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-white/10 mb-4">
              <h3 className="text-lg font-bold text-white">
                Добавить колонку в {selectedTable}
              </h3>
              <button
                onClick={() => setIsAddingColumn(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onAddColumn} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white/80 mb-1">
                  Название колонки
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. custom_notes, tax_rate"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  className="w-full p-2.5 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white/80 mb-1">
                  Тип данных
                </label>
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value)}
                  className="w-full p-2.5 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50"
                >
                  <option value="TEXT" className="bg-neutral-900 text-white">TEXT (Текст / JSON)</option>
                  <option value="INTEGER" className="bg-neutral-900 text-white">INTEGER (Целое число / Флаг 0/1)</option>
                  <option value="REAL" className="bg-neutral-900 text-white">REAL (Число с плавающей точкой)</option>
                  <option value="DATETIME" className="bg-neutral-900 text-white">DATETIME (Дата и время)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-white/80 mb-1">
                  Значение по умолчанию (опционально)
                </label>
                <input
                  type="text"
                  placeholder="e.g. default_val, 0"
                  value={newColDefault}
                  onChange={(e) => setNewColDefault(e.target.value)}
                  className="w-full p-2.5 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10 mt-4">
                <button
                  type="button"
                  onClick={() => setIsAddingColumn(false)}
                  className="px-4 py-2 rounded-xl border border-white/15 bg-black/20 hover:border-white/30 text-white/80 text-sm font-medium transition-all"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={columnActionLoading}
                  className="px-5 py-2 rounded-xl border border-amber-400/50 bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10"
                >
                  {columnActionLoading ? 'Добавление...' : 'Добавить колонку'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import CSV Modal */}
      {isImportingCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent select-none overflow-y-auto">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl backdrop-blur-2xl bg-black/40 border border-white/20 p-6 flex flex-col shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-white/10 mb-4">
              <div className="flex items-center gap-2.5">
                <FileUp className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-bold text-white">
                  Импорт CSV в таблицу {selectedTable}
                </h3>
              </div>
              <button
                onClick={() => setIsImportingCsv(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
              <p className="text-white/70 text-sm">
                Выберите .csv файл со своего компьютера или вставьте текст CSV ниже. Первая строка должна содержать заголовки колонок.
              </p>

              <div>
                <input
                  type="file"
                  ref={csvFileInputRef}
                  accept=".csv,text/csv"
                  onChange={onCsvFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvFileInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-white/20 hover:border-amber-400/50 bg-black/20 hover:bg-black/30 text-white/80 hover:text-white text-sm font-medium transition-all flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 text-amber-300" />
                  <span>Загрузить CSV файл с диска</span>
                </button>
              </div>

              <div>
                <label className="block text-sm font-mono text-white/80 mb-1">
                  Содержимое CSV (текст):
                </label>
                <textarea
                  rows={10}
                  placeholder={`id,name,category,price\nprod_1,SAV Bot,Telegram,4900\nprod_2,AI Seller,Web,9900`}
                  value={csvContent}
                  onChange={(e) => setCsvContent(e.target.value)}
                  className="w-full p-3 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50 resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/10 mt-4">
              <button
                type="button"
                onClick={() => setIsImportingCsv(false)}
                className="px-4 py-2 rounded-xl border border-white/15 bg-black/20 hover:border-white/30 text-white/80 text-sm font-medium transition-all"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={onExecuteCsvImport}
                disabled={csvLoading || !csvContent.trim()}
                className="px-5 py-2 rounded-xl border border-amber-400/50 bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10 disabled:opacity-50"
              >
                {csvLoading ? 'Импорт...' : 'Импортировать в базу'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore JSON Backup Modal */}
      {isRestoringJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent select-none overflow-y-auto">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl backdrop-blur-2xl bg-black/60 border border-white/20 p-6 flex flex-col shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-white/10 mb-4">
              <div className="flex items-center gap-2.5">
                <FileCode className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-bold bg-gradient-to-r from-amber-200 to-yellow-400 bg-clip-text text-transparent">
                  Восстановление базы данных из JSON бэкапа
                </h3>
              </div>
              {!restoreProgressActive && (
                <button
                  onClick={() => setIsRestoringJson(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {restoreProgressActive ? (
              <div className="flex-1 overflow-y-auto space-y-5 pr-1 scrollbar-thin">
                <div className="p-4 rounded-xl border border-amber-400/30 bg-black/40 backdrop-blur-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-amber-200 font-semibold">
                      {restoreProgressPercent < 100 ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                      )}
                      <span>{restoreCurrentStage}</span>
                    </div>
                    <span className="px-3 py-1 rounded-full border border-amber-400/40 bg-black/50 text-amber-300 font-bold text-sm shadow-inner">
                      {restoreProgressPercent}%
                    </span>
                  </div>

                  <div className="w-full h-4 rounded-full bg-black/80 border border-white/20 p-0.5 overflow-hidden shadow-inner relative">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-200 transition-all duration-300 relative shadow-[0_0_15px_rgba(245,158,11,0.5)]"
                      style={{ width: `${restoreProgressPercent}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-pulse" />
                    </div>
                  </div>

                  <div className="text-sm text-white/80">
                    {restoreCurrentDetail}
                  </div>
                </div>

                {restoreStepLogs.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-white/90 flex items-center justify-between">
                      <span>Ход восстановления таблиц BD ProTalk:</span>
                      <span className="text-sm text-amber-300/90 font-mono">
                        {restoreStepLogs.filter(s => s.status === 'done').length} / {restoreStepLogs.length}
                      </span>
                    </div>

                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 rounded-xl p-3 border border-white/10 bg-black/30 backdrop-blur-xl scrollbar-thin">
                      {restoreStepLogs.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-white/[0.03] border border-white/5 text-sm"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <Database className="w-4 h-4 text-amber-300 shrink-0" />
                            <span className="font-mono text-white/90 truncate text-sm">
                              {item.tableName}
                            </span>
                            <span className="text-white/50 text-sm">
                              ({item.rows} строк)
                            </span>
                          </div>

                          <div className="shrink-0 ml-2">
                            {item.status === 'processing' && (
                              <span className="flex items-center gap-1 text-sm text-amber-300">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Восстановление</span>
                              </span>
                            )}
                            {item.status === 'done' && (
                              <span className="flex items-center gap-1 text-sm text-amber-200">
                                <Check className="w-4 h-4 text-amber-300" />
                                <span>Готово</span>
                              </span>
                            )}
                            {item.status === 'pending' && (
                              <span className="text-sm text-white/40">В очереди</span>
                            )}
                            {item.status === 'failed' && (
                              <span className="text-sm text-white/60">Пропущено</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {restoreCompletedSummary && (
                  <div className="p-4 rounded-xl border border-amber-400/40 bg-black/40 text-center space-y-1.5 backdrop-blur-xl animate-in fade-in">
                    <CheckCircle2 className="w-8 h-8 text-amber-300 mx-auto" />
                    <div className="text-base font-bold text-amber-200">
                      База данных успешно восстановлена!
                    </div>
                    <div className="text-sm text-white/80">
                      Восстановлено таблиц: {restoreCompletedSummary.totalTables} • Всего записей: {restoreCompletedSummary.totalRows} • Время: {restoreCompletedSummary.durationSeconds} сек
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-white/10">
                  {restoreProgressPercent >= 100 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsRestoringJson(false);
                        setRestoreProgressActive(false);
                        setJsonContent('');
                      }}
                      className="w-full py-2.5 rounded-xl border border-amber-400/50 bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10"
                    >
                      Завершить и закрыть
                    </button>
                  ) : (
                    <div className="text-center text-sm text-white/60 py-1">
                      Пожалуйста, не закрывайте окно до завершения восстановления данных...
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
                <div className="p-3 rounded-xl border border-amber-400/40 bg-black/30 text-amber-200 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
                  <span>
                    Внимание: восстановление из JSON перезапишет соответствующие таблицы в текущей базе BD ProTalk. Рекомендуется сначала скачать свежий бэкап.
                  </span>
                </div>

                <div>
                  <input
                    type="file"
                    ref={jsonFileInputRef}
                    accept=".json,application/json"
                    onChange={onJsonFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-white/20 hover:border-amber-400/50 bg-black/20 hover:bg-black/30 text-white/80 hover:text-white text-sm font-medium transition-all flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>Загрузить JSON файл бэкапа</span>
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-mono text-white/80 mb-1.5">
                    Содержимое JSON бэкапа:
                  </label>
                  <textarea
                    rows={10}
                    placeholder={`{\n  "version": "2.0",\n  "tables": {\n    "users": { ... },\n    "products": { ... }\n  }\n}`}
                    value={jsonContent}
                    onChange={(e) => setJsonContent(e.target.value)}
                    className="w-full p-3 rounded-xl backdrop-blur-xl bg-black/30 border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-amber-400/50 resize-y"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-white/10 mt-4">
                  <button
                    type="button"
                    onClick={() => setIsRestoringJson(false)}
                    className="px-4 py-2 rounded-xl border border-white/15 bg-black/20 hover:border-white/30 text-white/80 text-sm font-medium transition-all"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={onExecuteJsonRestore}
                    disabled={jsonLoading || !jsonContent.trim()}
                    className="px-5 py-2 rounded-xl border border-amber-400/50 bg-black/40 hover:border-amber-300 text-white text-sm font-semibold transition-all shadow-md shadow-amber-500/10 disabled:opacity-50"
                  >
                    {jsonLoading ? 'Восстановление...' : 'Восстановить базу данных'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

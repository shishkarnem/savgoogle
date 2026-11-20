import React from 'react';
import {
  Database,
  RefreshCw,
  Upload,
  FileText,
  Download,
  Check
} from 'lucide-react';
import { MarketplaceItem } from '@/types';

interface MarketImportTabProps {
  googleSheetUrl: string;
  setGoogleSheetUrl: (url: string) => void;
  isSheetImporting: boolean;
  onImportFromGoogleSheet: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  csvText: string;
  setCsvText: (v: string) => void;
  parsedPreview: MarketplaceItem[] | null;
  setParsedPreview: (items: MarketplaceItem[] | null) => void;
  onParseCsvText: () => void;
  onDownloadSampleTemplate: () => void;
  importMode: 'replace' | 'merge';
  setImportMode: (m: 'replace' | 'merge') => void;
  isImporting: boolean;
  onApplyCsvImport: () => void;
}

export const MarketImportTab: React.FC<MarketImportTabProps> = ({
  googleSheetUrl,
  setGoogleSheetUrl,
  isSheetImporting,
  onImportFromGoogleSheet,
  fileInputRef,
  onFileUpload,
  csvText,
  setCsvText,
  parsedPreview,
  setParsedPreview,
  onParseCsvText,
  onDownloadSampleTemplate,
  importMode,
  setImportMode,
  isImporting,
  onApplyCsvImport
}) => {
  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl backdrop-blur-2xl bg-black/35 border border-amber-400/35 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
              Пакетная синхронизация из Google Таблицы каталога
            </h3>
            <p className="text-white/75 text-sm mt-1">
              Автоматическая группировка строк (1 продукт + 5 тарифов = 1 карточка). При загрузке прогресс отображается поэтапно по пакетам.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-sm font-semibold backdrop-blur-md bg-amber-400/15 border border-amber-400/35 text-amber-300">
            Google Sheets Batch Sync
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-3 pt-2">
          <input
            type="text"
            value={googleSheetUrl}
            onChange={(e) => setGoogleSheetUrl(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/.../edit?usp=sharing"
            className="flex-1 min-w-0 p-3.5 rounded-xl backdrop-blur-xl bg-black/50 border border-white/20 text-white placeholder-white/45 text-sm focus:outline-none focus:border-amber-400/60"
          />
          <button
            type="button"
            onClick={onImportFromGoogleSheet}
            disabled={isSheetImporting || !googleSheetUrl.trim()}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-amber-400/55 liquid-bubble-secondary text-white text-sm font-semibold transition-all shadow-lg disabled:opacity-50"
          >
            {isSheetImporting ? (
              <>
                <RefreshCw className="w-4 h-4 text-amber-300 animate-spin" />
                <span>Пакетный импорт каталога...</span>
              </>
            ) : (
              <>
                <Database className="w-4 h-4 text-amber-300" />
                <span>Запустить пакетную загрузку</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 rounded-2xl backdrop-blur-2xl bg-black/30 border border-white/15 shadow-xl space-y-6">
        <div>
          <h3 className="text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent mb-1">
            Импорт каталога продуктов из CSV файла
          </h3>
          <p className="text-white/75 text-sm">
            Загрузите CSV файл из Tilda, Excel или другой системы для обновления ассортимента маркетплейса в базе данных.
          </p>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          className="p-8 rounded-2xl border-2 border-dashed border-white/25 hover:border-amber-400/55 backdrop-blur-xl bg-black/35 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all hover:bg-black/45 group text-center"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv, .txt, text/csv"
            onChange={onFileUpload}
            className="hidden"
          />
          <div className="p-3.5 rounded-2xl backdrop-blur-md bg-amber-400/15 border border-amber-400/35 text-amber-300 group-hover:scale-110 transition-transform">
            <Upload className="w-6 h-6" />
          </div>
          <div className="text-white font-semibold text-sm">
            Нажмите для выбора CSV файла или перетащите его сюда
          </div>
          <div className="text-white/60 text-sm max-w-md">
            Поддерживаются форматы кодировки UTF-8, разделители запятая и точка с запятой, многострочные описания и табы.
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <label className="text-sm font-medium text-white/85">
              Либо вставьте содержимое CSV текста напрямую:
            </label>
            {csvText && (
              <button
                type="button"
                onClick={() => {
                  setCsvText('');
                  setParsedPreview(null);
                }}
                className="text-white/60 hover:text-white text-sm transition-colors"
              >
                Очистить текст
              </button>
            )}
          </div>
          <textarea
            rows={5}
            placeholder="Tilda UID;Parent UID;Brand;SKU;Category;Title;Description;Price;Photo..."
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3.5 rounded-xl backdrop-blur-xl bg-black/45 border border-white/20 text-white placeholder-white/35 text-sm font-mono focus:outline-none focus:border-amber-400/55 scrollbar-thin"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onParseCsvText}
              disabled={!csvText.trim()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400/45 liquid-bubble-secondary text-white text-sm font-semibold transition-all disabled:opacity-50"
            >
              <FileText className="w-4 h-4 text-amber-300" />
              <span>Распознать и проверить CSV</span>
            </button>

            <button
              type="button"
              onClick={onDownloadSampleTemplate}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/20 liquid-bubble-secondary text-white/85 hover:text-white text-sm font-medium transition-all"
            >
              <Download className="w-4 h-4 text-amber-300" />
              <span>Скачать образец CSV шаблона</span>
            </button>
          </div>
        </div>

        {parsedPreview && parsedPreview.length > 0 && (
          <div className="p-5 rounded-2xl backdrop-blur-xl bg-black/45 border border-amber-400/45 space-y-4 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/15">
              <div>
                <h4 className="text-base font-bold text-white">Предварительный просмотр импорта</h4>
                <p className="text-white/75 text-sm mt-0.5">
                  Найдено <span className="text-amber-300 font-mono font-bold">{parsedPreview.length}</span> товаров, готовых к пакетной записи
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl bg-black/50 border border-white/20">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    importMode === 'replace'
                      ? 'border border-amber-400/50 bg-amber-400/20 text-amber-300'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Полная замена каталога
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    importMode === 'merge'
                      ? 'border border-amber-400/50 bg-amber-400/20 text-amber-300'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Объединение (добавить новые)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-60 border border-white/15 rounded-xl scrollbar-thin">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="backdrop-blur-xl bg-black/65 sticky top-0 border-b border-white/15">
                  <tr>
                    <th className="p-2.5 text-white font-semibold">Фото</th>
                    <th className="p-2.5 text-white font-semibold">Название</th>
                    <th className="p-2.5 text-white font-semibold">Категория</th>
                    <th className="p-2.5 text-white font-semibold">Артикул</th>
                    <th className="p-2.5 text-white font-semibold">Цена</th>
                    <th className="p-2.5 text-white font-semibold">Тарифов</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {parsedPreview.slice(0, 10).map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-white/[0.03]">
                      <td className="p-2.5">
                        <img
                          src={item.imageUrl || 'https://placehold.co/50x50'}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded object-cover border border-white/20"
                        />
                      </td>
                      <td className="p-2.5 font-semibold text-white">{item.name}</td>
                      <td className="p-2.5 text-white/80">{item.category}</td>
                      <td className="p-2.5 font-mono text-white/60">{item.sku || '—'}</td>
                      <td className="p-2.5 font-mono text-amber-300 font-semibold">{item.price} ₽</td>
                      <td className="p-2.5 font-mono text-white/75">{item.variants?.length || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {parsedPreview.length > 10 && (
              <p className="text-sm text-white/60 text-center">
                ...и еще {parsedPreview.length - 10} товаров
              </p>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onApplyCsvImport}
                disabled={isImporting}
                className="flex items-center gap-2 px-6 py-3 rounded-xl border border-amber-400 liquid-bubble-gold text-black font-bold text-sm shadow-xl transition-all disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Импортируем пакетами...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Записать {parsedPreview.length} товаров в базу данных</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

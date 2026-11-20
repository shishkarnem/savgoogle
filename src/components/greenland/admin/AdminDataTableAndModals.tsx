import React from 'react';
import {
  Edit2, X, Save, Trash2, Settings, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Upload, PlusCircle, Bold, Italic, Code, Quote, Variable, Image as ImageIcon, Send, Loader2, Eye,
  ChevronDown, ChevronUp,
} from 'lucide-react';
import { CityNode } from '@/types';
import { AdminEditModal } from '../AdminEditModal';
import { LiquidConfirmDialog } from '@/components/common/LiquidConfirmDialog';
import {
  BUTTON_STYLE_COLORS,
  ColumnDef,
  ContractUrlRow,
  EnhancedInlineButton,
  parseInlineButtons,
  replaceMacros,
  splitMessages,
} from './adminConstants';

export const AdminMapTab: React.FC<{
  mapContainerRef: React.RefObject<HTMLDivElement | null>;
  mapImage: string;
  cities: CityNode[];
  editingCity: CityNode | null;
  setEditingCity: (city: CityNode | null) => void;
  onUpdateCities: (cities: CityNode[]) => void;
  onUpdateMapImage: (url: string) => void;
  saveCities: (cities: CityNode[]) => Promise<void>;
  handleMapClick: (e: React.MouseEvent) => void;
  handleCityDragStart: (e: React.MouseEvent, id: string) => void;
  handleCityDragMove: (e: React.MouseEvent) => void;
  handleCityDragEnd: () => void;
  handleDeleteCity: (id: string) => Promise<void>;
}> = ({
  mapContainerRef,
  mapImage,
  cities,
  editingCity,
  setEditingCity,
  onUpdateCities,
  onUpdateMapImage,
  saveCities,
  handleMapClick,
  handleCityDragStart,
  handleCityDragMove,
  handleCityDragEnd,
  handleDeleteCity,
}) => (
  <div className="flex flex-col lg:flex-row h-full gap-5" style={{ minHeight: '500px' }}>
    <div className="flex-grow relative liquid-bubble-plate rounded-2xl overflow-hidden border border-amber-400/25 shadow-lg">
      <span className="liquid-bubble-glare" />
      <div
        ref={mapContainerRef}
        className="relative w-full cursor-crosshair"
        style={{ aspectRatio: '16/9' }}
        onClick={handleMapClick}
        onMouseMove={handleCityDragMove}
        onMouseUp={handleCityDragEnd}
        onMouseLeave={handleCityDragEnd}
      >
        <img src={mapImage} alt="Map" className="absolute inset-0 w-full h-full object-cover opacity-60" />
        {cities.map((city) => (
          <div
            key={city.id}
            className={`absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full cursor-move transition-transform ${
              editingCity?.id === city.id ? 'bg-amber-400 scale-125 ring-4 ring-amber-400/40 shadow-lg' : 'bg-white hover:scale-125'
            }`}
            style={{ top: city.top, left: city.left }}
            onMouseDown={(e) => handleCityDragStart(e, city.id)}
            onClick={(e) => {
              e.stopPropagation();
              setEditingCity(city);
            }}
          >
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-sm bg-black/80 text-white px-2 py-0.5 rounded-lg border border-white/10 pointer-events-none">
              {city.name}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute top-4 right-4 liquid-bubble-secondary text-zinc-200 text-sm px-3.5 py-1.5 rounded-xl backdrop-blur-md pointer-events-none border border-white/15">
        Кликните для добавления точки. Перетащите для сдвига.
      </div>
    </div>
    <div className="w-full lg:w-80 liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 overflow-y-auto backdrop-blur-md flex-shrink-0 relative shadow-lg">
      <span className="liquid-bubble-glare" />
      <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent mb-4 flex items-center gap-2 relative z-10">
        <Settings size={18} className="text-amber-400" /> Свойства точки
      </h3>
      {editingCity ? (
        <div className="space-y-4 animate-fadeIn relative z-10">
          {(['name', 'description', 'link', 'linkText', 'logo'] as const).map((field) => (
            <div key={field}>
              <label className="block text-sm font-semibold text-zinc-300 mb-1 capitalize">{field}</label>
              {field === 'description' ? (
                <textarea
                  value={(editingCity as any)[field] || ''}
                  onChange={(e) => {
                    const updated = { ...editingCity, [field]: e.target.value };
                    setEditingCity(updated);
                    onUpdateCities(cities.map((c) => (c.id === updated.id ? updated : c)));
                    saveCities([updated]);
                  }}
                  className="w-full bg-zinc-950/50 border border-white/15 rounded-xl p-2.5 text-sm text-white h-24 focus:border-amber-400 outline-none resize-y"
                />
              ) : (
                <input
                  type="text"
                  value={(editingCity as any)[field] || ''}
                  onChange={(e) => {
                    const updated = { ...editingCity, [field]: e.target.value };
                    setEditingCity(updated);
                    onUpdateCities(cities.map((c) => (c.id === updated.id ? updated : c)));
                    saveCities([updated]);
                  }}
                  className="w-full bg-zinc-950/50 border border-white/15 rounded-xl p-2.5 text-sm text-white focus:border-amber-400 outline-none"
                />
              )}
            </div>
          ))}
          <div className="pt-3 border-t border-white/10">
            <button
              onClick={() => handleDeleteCity(editingCity.id)}
              className="w-full py-2.5 liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 text-zinc-300 hover:text-white rounded-xl transition-colors text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 size={16} /> Удалить точку
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center text-zinc-400 py-8 text-sm italic relative z-10">Выберите точку на карте для редактирования.</div>
      )}
      <div className="mt-6 pt-4 border-t border-white/10 relative z-10">
        <label className="block text-sm font-semibold text-zinc-300 mb-2">Фоновое изображение карты</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={mapImage}
            onChange={(e) => onUpdateMapImage(e.target.value)}
            className="flex-grow bg-zinc-950/50 border border-white/15 rounded-xl p-2 text-sm text-white focus:border-amber-400 outline-none"
          />
          <button className="p-2.5 liquid-bubble-secondary border border-white/15 rounded-xl hover:border-amber-400 text-zinc-300 hover:text-white transition-colors cursor-pointer">
            <Upload size={16} />
          </button>
        </div>
      </div>
    </div>
  </div>
);

export const AdminContractsTab: React.FC<{
  contractUrlsLoading: boolean;
  contractUrlsList: any[];
  saveContractUrl: (row: any) => Promise<void>;
}> = ({ contractUrlsLoading, contractUrlsList, saveContractUrl }) => (
  <div className="flex-grow overflow-y-auto p-2">
    <div className="mb-4 p-4 liquid-bubble-plate border border-amber-400/30 rounded-2xl text-sm text-zinc-200 backdrop-blur-md shadow-md relative overflow-hidden">
      <span className="liquid-bubble-glare" />
      <div className="relative z-10 flex items-center gap-2 font-medium">
        <span className="text-amber-400">🔗</span> Здесь хранятся ссылки на Google Apps Script для каждого типа договора. Изменения сохраняются в реальную базу данных и вступают в силу немедленно.
      </div>
    </div>
    {contractUrlsLoading ? (
      <div className="flex items-center justify-center p-8 text-zinc-400 text-sm">
        <Loader2 size={22} className="animate-spin mr-2 text-amber-400" /> Загрузка...
      </div>
    ) : (
      <div className="space-y-3">
        {contractUrlsList.map((row: any) => (
          <ContractUrlRow key={row.id} row={row} onSave={saveContractUrl} />
        ))}
      </div>
    )}
  </div>
);

export const AdminDataTableView: React.FC<{
  activeTab: string;
  crmSelected: string[];
  setCrmSelected: React.Dispatch<React.SetStateAction<string[]>>;
  crmBulkAction: 'delete' | 'status' | 'broadcast' | null;
  setCrmBulkAction: (val: 'delete' | 'status' | 'broadcast' | null) => void;
  crmBulkStatus: string;
  setCrmBulkStatus: (val: string) => void;
  executeCrmBulkStatus: () => Promise<void>;
  executeCrmBulkDelete: () => void;
  setShowBroadcastPopup: (val: boolean) => void;
  setBroadcastMsg: (val: string) => void;
  setSelectedRecipients: React.Dispatch<React.SetStateAction<string[]>>;
  columnConfigs: Record<string, ColumnDef[]>;
  paginatedData: any[];
  tableSortCol: string;
  tableSortDir: 'asc' | 'desc';
  toggleTableSort: (col: string) => void;
  handleFilterChange: (key: string, value: string) => void;
  handleColumnResize: (e: React.MouseEvent, tab: string, colKey: string) => void;
  handleEditRow: (row: any) => void;
  rowsPerPage: number;
  setRowsPerPage: (val: number) => void;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  getFilteredData: any[];
}> = ({
  activeTab,
  crmSelected,
  setCrmSelected,
  crmBulkAction,
  setCrmBulkAction,
  crmBulkStatus,
  setCrmBulkStatus,
  executeCrmBulkStatus,
  executeCrmBulkDelete,
  setShowBroadcastPopup,
  setBroadcastMsg,
  setSelectedRecipients,
  columnConfigs,
  paginatedData,
  tableSortCol,
  tableSortDir,
  toggleTableSort,
  handleFilterChange,
  handleColumnResize,
  handleEditRow,
  rowsPerPage,
  setRowsPerPage,
  currentPage,
  setCurrentPage,
  totalPages,
  getFilteredData,
}) => (
  <div className="flex-grow flex flex-col overflow-hidden relative">
    {activeTab === 'CRM' && crmSelected.length > 0 && (
      <div className="mb-3 p-3.5 liquid-bubble-plate border border-amber-400/30 rounded-2xl flex flex-wrap items-center gap-3 animate-fadeIn relative shadow-md">
        <span className="liquid-bubble-glare" />
        <span className="text-sm font-bold text-amber-300 relative z-10">✓ Выбрано: {crmSelected.length}</span>
        <button onClick={() => setCrmBulkAction('status')} className="px-3.5 py-1.5 liquid-bubble-secondary border border-white/15 text-zinc-200 hover:border-amber-400/40 rounded-xl text-sm font-semibold transition-colors cursor-pointer relative z-10">Сменить статус</button>
        <button onClick={() => { setBroadcastMsg(''); setSelectedRecipients(crmSelected); setShowBroadcastPopup(true); }} className="px-3.5 py-1.5 liquid-bubble-gold text-amber-950 border border-amber-300 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm relative z-10"><Send size={14} /> Рассылка</button>
        <button onClick={executeCrmBulkDelete} className="px-3.5 py-1.5 liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 text-zinc-300 hover:text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer relative z-10"><Trash2 size={14} /> Удалить</button>
        <button onClick={() => setCrmSelected([])} className="ml-auto text-sm text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer font-medium relative z-10"><X size={15} /> Снять выбор</button>
        {crmBulkAction === 'status' && (
          <div className="w-full flex items-center gap-2.5 pt-3 border-t border-white/10 relative z-10">
            <select className="bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-white outline-none" value={crmBulkStatus} onChange={(e) => setCrmBulkStatus(e.target.value)}>
              <option value="" className="bg-zinc-900 text-white">Выберите статус...</option>
              {['Активен', 'В работе', 'На проверке', 'Блок', 'Оплачено', 'Новый'].map((s) => (
                <option key={s} value={s} className="bg-zinc-900 text-white">{s}</option>
              ))}
            </select>
            <button onClick={executeCrmBulkStatus} disabled={!crmBulkStatus} className="px-4 py-1.5 liquid-bubble-gold text-amber-950 text-sm font-bold rounded-xl border border-amber-300 disabled:opacity-50 cursor-pointer">Применить</button>
            <button onClick={() => setCrmBulkAction(null)} className="text-zinc-400 hover:text-white p-1 cursor-pointer"><X size={16} /></button>
          </div>
        )}
      </div>
    )}

    <div className="flex-grow overflow-auto border border-amber-400/25 rounded-2xl custom-scrollbar liquid-bubble-plate relative shadow-lg">
      <span className="liquid-bubble-glare" />
      <table className="w-full text-left border-collapse relative z-10">
        <thead className="bg-zinc-950/80 sticky top-0 z-10 backdrop-blur-md shadow-sm border-b border-white/10">
          <tr>
            {activeTab === 'CRM' && (
              <th className="p-3.5 w-8 border-b border-white/10">
                <input
                  type="checkbox"
                  className="rounded accent-amber-400"
                  checked={paginatedData.length > 0 && paginatedData.every((r: any) => crmSelected.includes(r.id))}
                  onChange={(e) => {
                    const ids = paginatedData.map((r: any) => r.id);
                    setCrmSelected(e.target.checked ? [...new Set([...crmSelected, ...ids])] : crmSelected.filter((id) => !ids.includes(id)));
                  }}
                />
              </th>
            )}
            {(columnConfigs[activeTab] || [])
              .filter((c) => c.visible)
              .map((col) => (
                <th key={col.key} className="relative group p-0 align-top border-b border-white/10" style={{ width: col.width }}>
                  <div className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <button onClick={() => toggleTableSort(col.key)} className="flex items-center gap-1.5 text-sm font-semibold text-zinc-300 truncate hover:text-amber-300 transition-colors">
                        {col.label}
                        {tableSortCol === col.key ? (
                          tableSortDir === 'asc' ? <ChevronUp size={14} className="text-amber-400" /> : <ChevronDown size={14} className="text-amber-400" />
                        ) : (
                          <span className="opacity-0 group-hover:opacity-40 text-sm"><ChevronUp size={14} /></span>
                        )}
                      </button>
                    </div>
                    <input type="text" placeholder="Фильтр..." className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl px-2.5 py-1 text-sm text-white outline-none placeholder:text-zinc-500 backdrop-blur-md" onChange={(e) => handleFilterChange(col.key, e.target.value)} />
                  </div>
                  <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-amber-400 z-20" onMouseDown={(e) => handleColumnResize(e, activeTab, col.key)} />
                </th>
              ))}
            <th className="p-3.5 w-16 border-b border-white/10 text-right bg-zinc-950/80 sticky right-0 z-20"><span className="sr-only">Действия</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {paginatedData.map((row: any, idx: number) => (
            <tr key={idx} className={`hover:bg-white/[0.03] transition-colors group ${activeTab === 'CRM' && crmSelected.includes(row.id) ? 'bg-amber-400/10' : ''}`}>
              {activeTab === 'CRM' && (
                <td className="p-3.5 w-8">
                  <input type="checkbox" className="rounded accent-amber-400" checked={crmSelected.includes(row.id)} onChange={() => setCrmSelected((prev) => (prev.includes(row.id) ? prev.filter((id) => id !== row.id) : [...prev, row.id]))} />
                </td>
              )}
              {(columnConfigs[activeTab] || [])
                .filter((c) => c.visible)
                .map((col) => {
                  const cellVal =
                    row[col.key] !== undefined && row[col.key] !== null && row[col.key] !== ''
                      ? row[col.key]
                      : col.key === 'created_at'
                      ? row.timestamp
                      : col.key === 'fio'
                      ? row.client_telegram
                      : col.key === 'client_telegram'
                      ? row.telegram
                      : '';
                  return (
                    <td key={col.key} className="p-3.5 text-sm text-zinc-200 whitespace-nowrap truncate font-sans" style={{ maxWidth: col.width }}>
                      {col.key === 'status' ? (
                        <span className="px-3 py-1 rounded-xl text-sm font-semibold liquid-bubble-secondary border border-amber-400/30 text-amber-300">{cellVal || '-'}</span>
                      ) : (
                        <span title={String(cellVal || '')}>{cellVal || '-'}</span>
                      )}
                    </td>
                  );
                })}
              <td className="p-3.5 text-right sticky right-0 bg-zinc-950/70 backdrop-blur-sm group-hover:bg-zinc-950/90">
                <button onClick={() => handleEditRow(row)} className="p-2 rounded-xl liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 text-zinc-300 hover:text-white transition-colors cursor-pointer"><Edit2 size={15} /></button>
              </td>
            </tr>
          ))}
          {paginatedData.length === 0 && (
            <tr>
              <td colSpan={(columnConfigs[activeTab]?.length || 0) + (activeTab === 'CRM' ? 2 : 1)} className="p-12 text-center text-zinc-400 text-sm">
                Данные не найдены.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
    <div className="flex flex-col md:flex-row justify-between items-center mt-4 pt-3 border-t border-white/10 gap-4">
      <div className="flex items-center gap-3 text-sm text-zinc-300 flex-wrap">
        <span>Строк на странице:</span>
        <select value={rowsPerPage} onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); }} className="bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-white outline-none focus:border-amber-400/60">
          {[10, 20, 50, 100].map((v) => <option key={v} value={v} className="bg-zinc-900 text-white">{v}</option>)}
        </select>
        <span>Показано {Math.min((currentPage - 1) * rowsPerPage + 1, getFilteredData.length)} - {Math.min(currentPage * rowsPerPage, getFilteredData.length)} из {getFilteredData.length}</span>
      </div>
      <div className="flex gap-2 items-center">
        <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-2.5 rounded-xl liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 disabled:opacity-30 text-zinc-300 hover:text-white cursor-pointer"><ChevronsLeft size={16} /></button>
        <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2.5 rounded-xl liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 disabled:opacity-30 text-zinc-300 hover:text-white cursor-pointer"><ChevronLeft size={16} /></button>
        <span className="text-sm px-4 py-2 liquid-bubble-gold text-amber-950 rounded-xl border border-amber-300 min-w-[3rem] text-center font-bold">{currentPage}</span>
        <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2.5 rounded-xl liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 disabled:opacity-30 text-zinc-300 hover:text-white cursor-pointer"><ChevronRight size={16} /></button>
        <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-2.5 rounded-xl liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 disabled:opacity-30 text-zinc-300 hover:text-white cursor-pointer"><ChevronsRight size={16} /></button>
      </div>
    </div>
  </div>
);

export const AdminModals: React.FC<{
  isEditModalOpen: boolean;
  editingRow: any | null;
  activeTab: string;
  setIsEditModalOpen: (val: boolean) => void;
  setEditingRow: (row: any | null) => void;
  handleSaveRowData: (rowId: any, updatedData: any) => Promise<void>;
  handleDeleteRowData: (rowId: any) => Promise<void>;
  showBroadcastPopup: boolean;
  setShowBroadcastPopup: (val: boolean) => void;
  setBroadcastResult: (val: { sent: number; failed: number; total: number } | null) => void;
  crmSelected: string[];
  insertCrmTextTag: (s: string, e: string) => void;
  crmShowVarSelector: boolean;
  setCrmShowVarSelector: (val: boolean) => void;
  columnConfigs: Record<string, ColumnDef[]>;
  insertCrmVariable: (v: string) => void;
  crmBroadcastMsg: string;
  setCrmBroadcastMsg: (val: string) => void;
  crmMediaUrl: string;
  setCrmMediaUrl: (val: string) => void;
  crmMsgTextAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  crmSelectedTemplate: string;
  loadCrmTemplate: (id: string) => void;
  templates: any[];
  crmTemplateName: string;
  setCrmTemplateName: (val: string) => void;
  saveCrmTemplate: () => Promise<void>;
  crmInlineButtons: EnhancedInlineButton[];
  addCrmInlineButton: () => void;
  updateCrmInlineButton: (idx: number, field: string, val: any) => void;
  removeCrmInlineButton: (idx: number) => void;
  crmPreviewRecipientId: string;
  setCrmPreviewRecipientId: (val: string) => void;
  appData: any;
  broadcastResult: { sent: number; failed: number; total: number } | null;
  broadcastSending: boolean;
  sendCrmBroadcast: () => Promise<void>;
  confirmBulkDeleteOpen: boolean;
  confirmCrmBulkDelete: () => Promise<void>;
  setConfirmBulkDeleteOpen: (val: boolean) => void;
}> = (p) => (
  <>
    <AdminEditModal
      isOpen={p.isEditModalOpen}
      row={p.editingRow}
      activeTab={p.activeTab}
      onClose={() => {
        p.setIsEditModalOpen(false);
        p.setEditingRow(null);
      }}
      onSave={p.handleSaveRowData}
      onDelete={p.handleDeleteRowData}
    />

    {p.showBroadcastPopup && (
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md z-[200] flex items-stretch justify-center p-4 animate-fadeIn"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            p.setShowBroadcastPopup(false);
            p.setBroadcastResult(null);
          }
        }}
      >
        <div className="liquid-bubble-plate border border-amber-400/30 rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col overflow-hidden relative">
          <span className="liquid-bubble-glare" />
          <div className="p-5 border-b border-white/10 flex justify-between items-center liquid-bubble-secondary shrink-0 relative z-10">
            <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
              <Send size={18} className="text-amber-400" /> Рассылка по выбранным ({p.crmSelected.length})
            </h3>
            <button onClick={() => { p.setShowBroadcastPopup(false); p.setBroadcastResult(null); }} className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-white/10 cursor-pointer"><X size={20} /></button>
          </div>
          <div className="flex-grow flex flex-col overflow-hidden min-h-0 relative z-10">
            <div className="p-3.5 border-b border-white/10 flex flex-wrap gap-1.5 liquid-bubble-secondary shrink-0 items-center">
              <button onClick={() => p.insertCrmTextTag('<b>', '</b>')} className="p-2 liquid-bubble-secondary border border-white/10 hover:border-amber-400 rounded-xl text-zinc-300 hover:text-white cursor-pointer" title="Жирный"><Bold size={15} /></button>
              <button onClick={() => p.insertCrmTextTag('<i>', '</i>')} className="p-2 liquid-bubble-secondary border border-white/10 hover:border-amber-400 rounded-xl text-zinc-300 hover:text-white cursor-pointer" title="Курсив"><Italic size={15} /></button>
              <button onClick={() => p.insertCrmTextTag('<code>', '</code>')} className="p-2 liquid-bubble-secondary border border-white/10 hover:border-amber-400 rounded-xl text-zinc-300 hover:text-white cursor-pointer" title="Код"><Code size={15} /></button>
              <button onClick={() => p.insertCrmTextTag('<blockquote>', '</blockquote>')} className="p-2 liquid-bubble-secondary border border-white/10 hover:border-amber-400 rounded-xl text-zinc-300 hover:text-white cursor-pointer" title="Цитата"><Quote size={15} /></button>
              <div className="h-5 w-px bg-white/15 mx-1 self-center" />
              <div className="relative">
                <button onClick={() => p.setCrmShowVarSelector(!p.crmShowVarSelector)} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary border border-amber-400/30 text-amber-300 rounded-xl text-sm font-semibold cursor-pointer"><Variable size={14} /> {`{var}`}</button>
                {p.crmShowVarSelector && (
                  <div className="absolute top-full left-0 mt-2 w-52 liquid-bubble-plate border border-amber-400/30 rounded-2xl shadow-xl z-50 p-3 backdrop-blur-xl">
                    <span className="liquid-bubble-glare" />
                    <div className="text-sm font-bold text-amber-300 mb-2">Выберите переменную:</div>
                    {p.columnConfigs['CRM']?.map((col) => (
                      <button key={col.key} onClick={() => p.insertCrmVariable(col.key)} className="block w-full text-left px-2.5 py-1.5 text-sm hover:bg-amber-400/10 rounded-lg text-zinc-200 cursor-pointer">{col.label} {`{${col.key}}`}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="h-5 w-px bg-white/15 mx-1 self-center" />
              <button onClick={() => p.insertCrmTextTag('##INLINE:[', ']##')} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary border border-white/15 text-zinc-200 rounded-xl text-sm font-semibold cursor-pointer">Инлайн</button>
              <button onClick={() => p.insertCrmTextTag('✂️✂️✂️', '')} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary border border-white/15 text-zinc-200 rounded-xl text-sm font-semibold cursor-pointer">Разделить</button>
              <span className={`ml-auto text-sm font-mono self-center ${p.crmBroadcastMsg.length > (p.crmMediaUrl ? 1024 : 4096) ? 'text-amber-300 font-bold' : 'text-zinc-400'}`}>{p.crmBroadcastMsg.length} / {p.crmMediaUrl ? 1024 : 4096}</span>
            </div>
            <div className="flex-grow overflow-y-auto custom-scrollbar p-5 flex flex-col gap-4">
              <textarea ref={p.crmMsgTextAreaRef} className="w-full bg-zinc-950/50 border border-white/15 rounded-2xl outline-none text-sm text-white font-sans p-4 focus:border-amber-400 transition-colors resize-none" placeholder={'Текст...\nМакросы: {fio}, {chat_id}\nИнлайн: ##INLINE:[кнопка]##'} value={p.crmBroadcastMsg} onChange={(e) => p.setCrmBroadcastMsg(e.target.value)} style={{ minHeight: '180px' }} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-1.5"><label className="text-sm font-semibold text-zinc-300">Медиа URL</label><div className="flex items-center gap-2 bg-zinc-950/40 border border-white/15 rounded-xl px-3 py-2"><ImageIcon size={16} className="text-zinc-400 shrink-0" /><input type="text" placeholder="https://..." className="flex-grow bg-transparent text-sm text-white outline-none" value={p.crmMediaUrl} onChange={(e) => p.setCrmMediaUrl(e.target.value)} /></div></div>
                <div className="space-y-1.5"><label className="text-sm font-semibold text-zinc-300">Шаблоны</label><div className="flex gap-2"><select className="flex-grow bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none" value={p.crmSelectedTemplate} onChange={(e) => { if (e.target.value) p.loadCrmTemplate(e.target.value); }}><option value="" className="bg-zinc-900 text-white">Загрузить...</option>{p.templates.map((tpl: any) => <option key={tpl.id} value={tpl.id} className="bg-zinc-900 text-white">{tpl.name}</option>)}</select><input type="text" placeholder="Название" className="w-32 bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-400" value={p.crmTemplateName} onChange={(e) => p.setCrmTemplateName(e.target.value)} /><button onClick={p.saveCrmTemplate} disabled={!p.crmTemplateName.trim()} className="px-4 py-2 liquid-bubble-secondary border border-white/15 text-zinc-200 rounded-xl text-sm font-bold disabled:opacity-50 shrink-0 cursor-pointer"><Save size={15} /></button></div></div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between"><span className="text-sm font-semibold text-zinc-300">Инлайн-кнопки</span><button onClick={p.addCrmInlineButton} className="text-sm text-amber-300 flex items-center gap-1.5 hover:underline cursor-pointer"><PlusCircle size={14} /> Добавить кнопку</button></div>
                {p.crmInlineButtons.map((btn, idx) => (
                  <div key={idx} className="flex flex-wrap gap-2 items-center liquid-bubble-secondary p-3 rounded-xl border border-white/10">
                    <input placeholder="Текст" className="w-1/4 bg-zinc-950/50 border border-white/15 rounded-xl px-3 py-1.5 text-sm outline-none text-white focus:border-amber-400" value={btn.text} onChange={(e) => p.updateCrmInlineButton(idx, 'text', e.target.value)} />
                    <select className="bg-zinc-900 border border-white/15 rounded-xl px-3 py-1.5 text-sm outline-none text-white" value={btn.type} onChange={(e) => p.updateCrmInlineButton(idx, 'type', e.target.value)}><option value="url">URL</option><option value="callback">Callback</option><option value="webapp">WebApp</option></select>
                    <input placeholder="value" className="flex-grow bg-zinc-950/50 border border-white/15 rounded-xl px-3 py-1.5 text-sm outline-none text-white focus:border-amber-400" value={btn.value} onChange={(e) => p.updateCrmInlineButton(idx, 'value', e.target.value)} />
                    <select className="bg-zinc-900 border border-white/15 rounded-xl px-3 py-1.5 text-sm outline-none text-white" value={btn.style} onChange={(e) => p.updateCrmInlineButton(idx, 'style', e.target.value)}><option value="default">Обычная</option><option value="primary">Золотая</option><option value="success">Светлая</option><option value="danger">Акцент</option></select>
                    <input type="number" placeholder="Ряд" className="w-16 bg-zinc-900 border border-white/15 rounded-xl px-2 py-1.5 text-sm outline-none text-center text-white" value={btn.row} onChange={(e) => p.updateCrmInlineButton(idx, 'row', parseInt(e.target.value) || 0)} />
                    <button onClick={() => p.removeCrmInlineButton(idx)} className="text-zinc-400 hover:text-white p-1.5 cursor-pointer"><X size={16} /></button>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-2"><Eye size={16} className="text-zinc-400" /><span className="text-sm font-semibold text-zinc-300">Предпросмотр</span><select className="ml-auto bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-1 text-sm text-white" value={p.crmPreviewRecipientId} onChange={(e) => p.setCrmPreviewRecipientId(e.target.value)}><option value="" className="bg-zinc-900 text-white">Без макросов</option>{(p.appData.CRM || []).map((u: any) => <option key={u.chat_id} value={u.chat_id} className="bg-zinc-900 text-white">{u.fio || u.chat_id}</option>)}</select></div>
                <div className="liquid-bubble-secondary rounded-2xl p-4 space-y-3 border border-white/10">
                  {(() => {
                    const userData = p.crmPreviewRecipientId ? (p.appData.CRM || []).find((u: any) => u.chat_id === p.crmPreviewRecipientId) || {} : {};
                    const parts = splitMessages(replaceMacros(p.crmBroadcastMsg, userData));
                    return parts.length > 0 && parts[0] ? (
                      parts.map((part, idx) => {
                        const { cleanText, buttons } = parseInlineButtons(part);
                        return (
                          <div key={idx} className="liquid-bubble-plate rounded-xl p-3.5 border border-white/10">
                            <div className="text-sm text-zinc-400 mb-1">Сообщение {idx + 1}</div>
                            <div className="text-sm text-white whitespace-pre-wrap mb-2.5">{cleanText || '(медиа)'}</div>
                            {buttons.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {buttons.map((btn, i) => (
                                  <span key={i} className={`px-3 py-1 rounded-xl text-sm font-semibold border ${BUTTON_STYLE_COLORS[btn.style] || 'liquid-bubble-secondary text-zinc-200 border-white/15'}`}>{btn.text}</span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-sm text-zinc-400 text-center py-3">Введите текст для предпросмотра</div>
                    );
                  })()}
                </div>
              </div>
              {p.broadcastResult && (
                <div className={`p-4 rounded-2xl text-sm font-semibold border ${p.broadcastResult.sent === -1 ? 'liquid-bubble-secondary text-amber-300 border-amber-400/30' : p.broadcastResult.failed === 0 ? 'liquid-bubble-secondary text-zinc-100 border-white/20' : 'liquid-bubble-secondary text-amber-300 border-amber-400/40'}`}>
                  {p.broadcastResult.sent === -1
                    ? `Рассылка запущена в фоне (${p.broadcastResult.total} получателей). Статус — в истории.`
                    : `Отправлено: ${p.broadcastResult.sent} | Ошибки: ${p.broadcastResult.failed} | Всего: ${p.broadcastResult.total}`}
                </div>
              )}
            </div>
          </div>
          <div className="p-5 border-t border-white/10 flex gap-3 justify-end items-center shrink-0 liquid-bubble-secondary relative z-10">
            <span className="text-sm text-zinc-300 mr-auto">{p.crmSelected.length} получателей выбрано</span>
            <button onClick={() => { p.setShowBroadcastPopup(false); p.setBroadcastResult(null); }} className="px-5 py-2.5 liquid-bubble-secondary border border-white/15 text-zinc-300 rounded-xl text-sm font-semibold hover:text-white cursor-pointer">Отмена</button>
            <button onClick={p.sendCrmBroadcast} disabled={p.crmSelected.length === 0 || p.broadcastSending || (!p.crmBroadcastMsg.trim() && !p.crmMediaUrl)} className="px-8 py-2.5 liquid-bubble-gold text-amber-950 font-bold rounded-xl flex items-center gap-2 disabled:opacity-50 shadow-lg cursor-pointer text-sm border border-amber-300">
              {p.broadcastSending ? <Loader2 size={16} className="animate-spin text-amber-950" /> : <Send size={16} className="text-amber-950" />}
              {p.broadcastSending ? 'Отправка...' : `Отправить (${p.crmSelected.length})`}
            </button>
          </div>
        </div>
      </div>
    )}

    <LiquidConfirmDialog
      open={p.confirmBulkDeleteOpen}
      title="Массовое удаление CRM"
      message={`Удалить выбранные записи (${p.crmSelected.length} шт.)?`}
      confirmLabel="Удалить"
      onConfirm={p.confirmCrmBulkDelete}
      onCancel={() => p.setConfirmBulkDeleteOpen(false)}
    />
  </>
);

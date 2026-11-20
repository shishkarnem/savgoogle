import React from 'react';
import {
  Search, RefreshCw, Edit2, X, Save, Check, Trash2, PlusCircle, Bold, Italic, Code, Quote, Variable, Image as ImageIcon, Users, Send, Loader2, Shield, Eye,
} from 'lucide-react';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { BUTTON_STYLE_COLORS, ColumnDef, EnhancedInlineButton } from './adminConstants';

interface BroadcastTabProps {
  appData: any;
  recipientFilter: string;
  setRecipientFilter: (val: string) => void;
  filteredRecipients: any[];
  selectedRecipients: string[];
  toggleRecipient: (chatId: string) => void;
  toggleAllRecipients: () => void;
  msgTextAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  broadcastMsg: string;
  setBroadcastMsg: (val: string) => void;
  insertTextTag: (s: string, e: string) => void;
  showVarSelector: boolean;
  setShowVarSelector: (val: boolean) => void;
  columnConfigs: Record<string, ColumnDef[]>;
  insertVariable: (varName: string) => void;
  isOverLimit: boolean;
  autoSplitMessage: () => void;
  charCount: number;
  maxChars: number;
  mediaUrl: string;
  setMediaUrl: (val: string) => void;
  inlineButtons: EnhancedInlineButton[];
  addInlineButton: () => void;
  updateInlineButton: (idx: number, field: string, val: any) => void;
  removeInlineButton: (idx: number) => void;
  previewRecipientId: string;
  setPreviewRecipientId: (val: string) => void;
  previewMessages: { text: string; buttons: EnhancedInlineButton[] }[];
  selectedTemplate: string;
  loadTemplate: (id: string) => void;
  templates: any[];
  templateName: string;
  setTemplateName: (val: string) => void;
  saveTemplate: () => Promise<void>;
  broadcastResult: { sent: number; failed: number; total: number } | null;
  broadcastSending: boolean;
  sendBroadcast: () => Promise<void>;
}

export const AdminBroadcastTab: React.FC<BroadcastTabProps> = ({
  appData,
  recipientFilter,
  setRecipientFilter,
  filteredRecipients,
  selectedRecipients,
  toggleRecipient,
  toggleAllRecipients,
  msgTextAreaRef,
  broadcastMsg,
  setBroadcastMsg,
  insertTextTag,
  showVarSelector,
  setShowVarSelector,
  columnConfigs,
  insertVariable,
  isOverLimit,
  autoSplitMessage,
  charCount,
  maxChars,
  mediaUrl,
  setMediaUrl,
  inlineButtons,
  addInlineButton,
  updateInlineButton,
  removeInlineButton,
  previewRecipientId,
  setPreviewRecipientId,
  previewMessages,
  selectedTemplate,
  loadTemplate,
  templates,
  templateName,
  setTemplateName,
  saveTemplate,
  broadcastResult,
  broadcastSending,
  sendBroadcast,
}) => (
  <div className="flex flex-col lg:flex-row h-full gap-5 overflow-hidden">
    <div className="w-full lg:w-1/3 liquid-bubble-plate border border-amber-400/25 rounded-2xl flex flex-col overflow-hidden relative shadow-lg backdrop-blur-md">
      <span className="liquid-bubble-glare" />
      <div className="p-4 border-b border-white/10 liquid-bubble-secondary relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent mb-3 flex items-center gap-2">
          <Users size={18} className="text-amber-400" /> Получатели (CRM)
        </h3>
        <div className="relative mb-3">
          <input
            type="text"
            placeholder="Поиск по ID, имени..."
            className="w-full bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-2 pl-9 text-sm text-white outline-none backdrop-blur-md"
            value={recipientFilter}
            onChange={(e) => setRecipientFilter(e.target.value)}
          />
          <Search size={16} className="absolute left-3 top-2.5 text-zinc-400" />
        </div>
        <div className="flex justify-between items-center text-sm">
          <button onClick={toggleAllRecipients} className="text-amber-300 hover:text-amber-200 underline cursor-pointer font-medium">
            {filteredRecipients.every((u: any) => selectedRecipients.includes(u.chat_id)) ? 'Снять все' : 'Выбрать все по фильтру'}
          </button>
          <span className="text-zinc-400 font-mono text-sm">
            {selectedRecipients.length} / {(appData.CRM || []).length}
          </span>
        </div>
      </div>
      <div className="flex-grow overflow-y-auto custom-scrollbar p-3 space-y-2 relative z-10">
        {filteredRecipients.map((user: any) => (
          <div
            key={user.chat_id}
            className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${
              selectedRecipients.includes(user.chat_id)
                ? 'liquid-bubble-gold text-amber-950 border border-amber-300 shadow-sm'
                : 'liquid-bubble-secondary hover:bg-white/[0.04] border border-white/10'
            }`}
            onClick={() => toggleRecipient(user.chat_id)}
          >
            <div
              className={`w-5 h-5 rounded-lg border flex items-center justify-center ${
                selectedRecipients.includes(user.chat_id) ? 'bg-amber-950 border-amber-950' : 'border-zinc-400'
              }`}
            >
              {selectedRecipients.includes(user.chat_id) && <Check size={14} className="text-amber-300" />}
            </div>
            <div className="flex-grow min-w-0">
              <div className={`text-sm font-bold truncate ${selectedRecipients.includes(user.chat_id) ? 'text-amber-950' : 'text-zinc-100'}`}>
                {user.fio || 'Без имени'}
              </div>
              <div className={`text-sm font-mono truncate ${selectedRecipients.includes(user.chat_id) ? 'text-amber-900' : 'text-zinc-400'}`}>
                {user.chat_id} | {user.telegram}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>

    <div className="flex-grow flex flex-col liquid-bubble-plate border border-amber-400/25 rounded-2xl overflow-hidden relative shadow-lg backdrop-blur-md">
      <span className="liquid-bubble-glare" />
      <div className="p-3.5 border-b border-white/10 flex justify-between items-center liquid-bubble-secondary relative z-10 flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button onClick={() => insertTextTag('<b>', '</b>')} className="p-2 liquid-bubble-secondary hover:bg-white/10 rounded-xl text-zinc-300 hover:text-white border border-white/10 cursor-pointer" title="Жирный"><Bold size={16} /></button>
          <button onClick={() => insertTextTag('<i>', '</i>')} className="p-2 liquid-bubble-secondary hover:bg-white/10 rounded-xl text-zinc-300 hover:text-white border border-white/10 cursor-pointer" title="Курсив"><Italic size={16} /></button>
          <button onClick={() => insertTextTag('<code>', '</code>')} className="p-2 liquid-bubble-secondary hover:bg-white/10 rounded-xl text-zinc-300 hover:text-white border border-white/10 cursor-pointer" title="Код"><Code size={16} /></button>
          <button onClick={() => insertTextTag('<blockquote>', '</blockquote>')} className="p-2 liquid-bubble-secondary hover:bg-white/10 rounded-xl text-zinc-300 hover:text-white border border-white/10 cursor-pointer" title="Цитата"><Quote size={16} /></button>
          <div className="h-5 w-px bg-white/15 mx-1" />
          <div className="relative">
            <button
              onClick={() => setShowVarSelector(!showVarSelector)}
              className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary text-amber-300 border border-amber-400/30 rounded-xl text-sm font-semibold hover:border-amber-400/60 cursor-pointer"
            >
              <Variable size={15} /> {`{var}`}
            </button>
            {showVarSelector && (
              <div className="absolute top-full left-0 mt-2 w-56 liquid-bubble-plate border border-amber-400/30 rounded-2xl shadow-2xl z-50 p-3 backdrop-blur-xl">
                <span className="liquid-bubble-glare" />
                <div className="text-sm font-bold text-amber-300 mb-2">Выберите переменную:</div>
                <div className="space-y-1">
                  {columnConfigs['CRM']?.map((col) => (
                    <button
                      key={col.key}
                      onClick={() => insertVariable(col.key)}
                      className="block w-full text-left px-2.5 py-1.5 text-sm hover:bg-amber-400/10 rounded-lg text-zinc-200 cursor-pointer font-medium"
                    >
                      {col.label} {`{${col.key}}`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="h-5 w-px bg-white/15 mx-1" />
          <button onClick={() => insertTextTag('##INLINE:[', ']##')} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary text-zinc-200 border border-white/15 rounded-xl text-sm font-semibold hover:border-amber-400/40 cursor-pointer">Инлайн</button>
          <button onClick={() => insertTextTag('✂️✂️✂️', '')} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-secondary text-zinc-200 border border-white/15 rounded-xl text-sm font-semibold hover:border-amber-400/40 cursor-pointer">Разделить</button>
          {isOverLimit && (
            <button onClick={autoSplitMessage} className="flex items-center gap-1.5 px-3 py-1.5 liquid-bubble-gold text-amber-950 border border-amber-300 rounded-xl text-sm font-bold cursor-pointer animate-pulse">Авто-разделить</button>
          )}
        </div>
        <span className={`text-sm font-mono ${isOverLimit ? 'text-amber-300 font-bold' : 'text-zinc-400'}`}>
          {charCount} / {maxChars}
        </span>
      </div>
      <div className="flex-grow p-4 flex flex-col min-h-0 relative z-10">
        <textarea
          ref={msgTextAreaRef}
          className="flex-grow w-full bg-transparent border-none outline-none text-sm text-zinc-100 resize-y custom-scrollbar font-sans min-h-[140px]"
          placeholder={'Введите текст рассылки...\n\nМакросы: {fio}, {chat_id}, {telegram}\nИнлайн: ##INLINE:[кнопка 1;кнопка 2], [кнопка 3]##\nРазделитель: ✂️✂️✂️ или ::'}
          value={broadcastMsg}
          onChange={(e) => setBroadcastMsg(e.target.value)}
        />
      </div>
      <div className="p-4 border-t border-white/10 space-y-4 liquid-bubble-secondary relative z-10">
        <div className="flex items-center gap-3">
          <ImageIcon size={18} className="text-zinc-400" />
          <input
            type="text"
            placeholder="Ссылка на медиа"
            className="flex-grow bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3.5 py-2 text-sm text-white outline-none backdrop-blur-md"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-zinc-300">Инлайн-кнопки (конструктор)</span>
            <button onClick={addInlineButton} className="text-sm text-amber-300 flex items-center gap-1.5 hover:underline cursor-pointer">
              <PlusCircle size={15} /> Добавить кнопку
            </button>
          </div>
          {inlineButtons.map((btn, idx) => (
            <div key={idx} className="flex flex-wrap gap-2 items-center liquid-bubble-secondary p-3 rounded-xl border border-white/10">
              <input placeholder="Текст" className="w-full sm:w-1/4 bg-transparent border-b border-white/20 text-sm py-1.5 outline-none text-white focus:border-amber-400" value={btn.text} onChange={(e) => updateInlineButton(idx, 'text', e.target.value)} />
              <select className="bg-zinc-900 border border-white/15 text-sm py-1.5 px-2 rounded-lg outline-none text-white" value={btn.type} onChange={(e) => updateInlineButton(idx, 'type', e.target.value)}>
                <option value="url">URL</option><option value="callback">Callback</option><option value="webapp">WebApp</option>
              </select>
              <input placeholder={btn.type === 'url' ? 'https://...' : 'data'} className="flex-grow bg-transparent border-b border-white/20 text-sm py-1.5 outline-none text-white focus:border-amber-400" value={btn.value} onChange={(e) => updateInlineButton(idx, 'value', e.target.value)} />
              <select className="bg-zinc-900 border border-white/15 text-sm py-1.5 px-2 rounded-lg outline-none text-white w-24" value={btn.style} onChange={(e) => updateInlineButton(idx, 'style', e.target.value)}>
                <option value="default">Обычная</option><option value="primary">Золотая</option><option value="success">Светлая</option><option value="danger">Акцент</option>
              </select>
              <input type="number" placeholder="Ряд" className="w-14 bg-zinc-900 border border-white/15 text-sm py-1.5 rounded-lg outline-none text-white text-center" value={btn.row} onChange={(e) => updateInlineButton(idx, 'row', parseInt(e.target.value) || 0)} />
              <button onClick={() => removeInlineButton(idx)} className="text-zinc-400 hover:text-white p-1 cursor-pointer"><X size={16} /></button>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
            <span className="text-sm font-bold text-zinc-300 flex items-center gap-1.5"><Eye size={16} /> Предпросмотр</span>
            <select className="bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-white outline-none" value={previewRecipientId} onChange={(e) => setPreviewRecipientId(e.target.value)}>
              <option value="">Выберите получателя для макросов...</option>
              {(appData.CRM || []).map((u: any) => (
                <option key={u.chat_id} value={u.chat_id} className="bg-zinc-900 text-white">{u.fio || u.chat_id}</option>
              ))}
            </select>
          </div>
          <div className="liquid-bubble-secondary rounded-xl p-4 space-y-3 max-h-64 overflow-y-auto custom-scrollbar border border-white/10">
            {previewMessages.length > 0 ? (
              previewMessages.map((msg, idx) => (
                <div key={idx} className="liquid-bubble-plate rounded-xl p-3.5 border border-white/10">
                  <div className="text-sm text-zinc-400 mb-1">Сообщение {idx + 1}</div>
                  <div className="text-sm text-zinc-100 whitespace-pre-wrap mb-3">{msg.text || '(медиа без текста)'}</div>
                  {msg.buttons.length > 0 && (
                    <div className="space-y-1.5">
                      {Object.entries(
                        msg.buttons.reduce((acc: Record<number, EnhancedInlineButton[]>, btn) => {
                          if (!acc[btn.row]) acc[btn.row] = [];
                          acc[btn.row].push(btn);
                          return acc;
                        }, {})
                      ).map(([row, btns]) => (
                        <div key={row} className="flex gap-2 flex-wrap">
                          {btns.map((btn, i) => (
                            <span key={i} className={`px-3 py-1.5 rounded-xl text-sm font-semibold border ${BUTTON_STYLE_COLORS[btn.style] || 'liquid-bubble-secondary text-zinc-200 border-white/15'}`}>
                              {btn.text}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-sm text-zinc-400 text-center py-3">Введите текст сообщения</div>
            )}
          </div>
        </div>

        <div className="flex gap-2.5 items-center flex-wrap">
          <select className="flex-grow bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none" value={selectedTemplate} onChange={(e) => { if (e.target.value) loadTemplate(e.target.value); }}>
            <option value="" className="bg-zinc-900 text-white">Шаблоны...</option>
            {templates.map((tpl: any) => (
              <option key={tpl.id} value={tpl.id} className="bg-zinc-900 text-white">{tpl.name}</option>
            ))}
          </select>
          <input type="text" placeholder="Название шаблона" className="w-40 bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none" value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          <button onClick={saveTemplate} disabled={!templateName.trim()} className="px-4 py-2 liquid-bubble-secondary text-zinc-200 border border-white/15 hover:border-amber-400/40 rounded-xl text-sm font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5">
            <Save size={15} /> Сохранить
          </button>
        </div>

        {broadcastResult && (
          <div className={`p-3.5 rounded-xl text-sm font-semibold border ${broadcastResult.sent === -1 ? 'liquid-bubble-secondary text-amber-300 border-amber-400/30' : broadcastResult.failed === 0 ? 'liquid-bubble-secondary text-zinc-100 border-white/20' : 'liquid-bubble-secondary text-amber-300 border-amber-400/40'}`}>
            {broadcastResult.sent === -1
              ? `Рассылка запущена в фоне (${broadcastResult.total} получателей). Статус — в истории.`
              : `Отправлено: ${broadcastResult.sent} | Ошибки: ${broadcastResult.failed} | Всего: ${broadcastResult.total}`}
          </div>
        )}

        <button onClick={sendBroadcast} disabled={selectedRecipients.length === 0 || broadcastSending} className="w-full py-3.5 liquid-bubble-gold text-amber-950 font-bold rounded-2xl border border-amber-300 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm">
          {broadcastSending ? <Loader2 size={18} className="animate-spin text-amber-950" /> : <Send size={18} className="text-amber-950" />}
          {broadcastSending ? 'Отправка...' : `Отправить рассылку (${selectedRecipients.length})`}
        </button>
      </div>
    </div>
  </div>
);

interface HistoryAndRemindersProps {
  historyFilter: string;
  setHistoryFilter: (val: string) => void;
  loadHistoryLogs: () => Promise<void>;
  historySelected: string[];
  setHistorySelected: React.Dispatch<React.SetStateAction<string[]>>;
  historyLogs: any[];
  historyEditMsg: string | null;
  setHistoryEditMsg: (val: string | null) => void;
  historyEditOpen: boolean;
  setHistoryEditOpen: (val: boolean) => void;
  resendHistoryItems: () => Promise<void>;
  broadcastSending: boolean;
  historyFilters: Record<string, string>;
  setHistoryFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  historyLoading: boolean;
  getFilteredHistoryLogs: any[];
  historySortCol: string;
  historySortDir: 'asc' | 'desc';
  toggleHistorySort: (col: string) => void;
}

export const AdminHistoryTab: React.FC<HistoryAndRemindersProps> = ({
  historyFilter,
  setHistoryFilter,
  loadHistoryLogs,
  historySelected,
  setHistorySelected,
  historyLogs,
  historyEditMsg,
  setHistoryEditMsg,
  historyEditOpen,
  setHistoryEditOpen,
  resendHistoryItems,
  broadcastSending,
  historyFilters,
  setHistoryFilters,
  historyLoading,
  getFilteredHistoryLogs,
  historySortCol,
  historySortDir,
  toggleHistorySort,
}) => (
  <div className="flex flex-col gap-5 overflow-y-auto custom-scrollbar pb-4">
    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <RealisticSmokeBackdrop speed="slow" opacity={0.2} className="-top-3 -left-3 w-[calc(100%+24px)] h-[60px]" />
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3 relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
          <Send size={18} className="text-amber-400" /> История рассылок
        </h3>
        <div className="flex items-center gap-2.5 flex-wrap">
          <input type="text" placeholder="Быстрый поиск..." className="bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-1.5 text-sm text-white outline-none w-48 backdrop-blur-md" value={historyFilter} onChange={(e) => setHistoryFilter(e.target.value)} />
          <button onClick={loadHistoryLogs} className="p-2 liquid-bubble-secondary border border-white/15 rounded-xl text-zinc-300 hover:text-white hover:border-amber-400/40 transition-colors cursor-pointer"><RefreshCw size={15} /></button>
          {historySelected.length > 0 && (
            <>
              <button
                onClick={() => {
                  const firstSelected = historyLogs.find((l) => historySelected.includes(l.id));
                  setHistoryEditMsg(firstSelected?.message_text || '');
                  setHistoryEditOpen(true);
                }}
                className="px-3.5 py-1.5 liquid-bubble-secondary border border-white/15 hover:border-amber-400/40 text-zinc-200 text-sm rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 size={14} /> Редактировать ({historySelected.length})
              </button>
              <button onClick={resendHistoryItems} disabled={broadcastSending} className="px-4 py-1.5 liquid-bubble-gold text-amber-950 border border-amber-300 text-sm rounded-xl font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-md">
                {broadcastSending ? <Loader2 size={14} className="animate-spin text-amber-950" /> : <Send size={14} className="text-amber-950" />} Повторить ({historySelected.length})
              </button>
            </>
          )}
        </div>
      </div>

      {historyEditOpen && (
        <div className="mb-4 p-4 liquid-bubble-secondary rounded-2xl border border-amber-400/30 space-y-3 relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-amber-300">Редактировать сообщение перед повторной отправкой</span>
            <button onClick={() => { setHistoryEditOpen(false); setHistoryEditMsg(null); }} className="text-zinc-400 hover:text-white cursor-pointer"><X size={16} /></button>
          </div>
          <textarea className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white resize-y min-h-[90px] outline-none" value={historyEditMsg || ''} onChange={(e) => setHistoryEditMsg(e.target.value)} />
          <p className="text-sm text-zinc-400">Макросы {`{fio}`}, {`{chat_id}`} будут заменены для каждого получателя отдельно.</p>
        </div>
      )}

      <div className="flex gap-2 mb-3 flex-wrap relative z-10">
        {['chat_id', 'fio', 'status'].map((col) => (
          <input key={col} type="text" placeholder={`Фильтр: ${col}`} className="bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-1.5 text-sm text-zinc-100 outline-none w-36 backdrop-blur-md" value={historyFilters[col] || ''} onChange={(e) => setHistoryFilters((prev) => ({ ...prev, [col]: e.target.value }))} />
        ))}
        {Object.values(historyFilters).some((v) => v) && (
          <button onClick={() => setHistoryFilters({})} className="text-sm text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer font-medium"><X size={14} /> Сброс</button>
        )}
      </div>

      {historyLoading ? (
        <div className="text-center py-10 relative z-10"><Loader2 size={26} className="animate-spin text-amber-400 mx-auto" /></div>
      ) : (
        <div className="overflow-auto max-h-[600px] custom-scrollbar rounded-2xl border border-white/10 relative z-10 liquid-bubble-secondary">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-950/80 sticky top-0 z-10 backdrop-blur-md border-b border-white/10">
              <tr>
                <th className="p-3 w-8"><input type="checkbox" onChange={(e) => setHistorySelected(e.target.checked ? getFilteredHistoryLogs.map((l: any) => l.id) : [])} className="rounded accent-amber-400" /></th>
                {[
                  { col: 'created_at', label: 'Дата' },
                  { col: 'chat_id', label: 'Chat ID' },
                  { col: 'fio', label: 'ФИО' },
                  { col: 'message_text', label: 'Сообщение' },
                  { col: 'status', label: 'Статус' },
                  { col: 'error_reason', label: 'Ошибка' },
                  { col: 'send_time_ms', label: 'мс' },
                ].map(({ col, label }) => (
                  <th key={col} className="p-3 cursor-pointer hover:bg-white/[0.04] transition-colors select-none" onClick={() => toggleHistorySort(col)}>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-zinc-300 whitespace-nowrap">{label}</span>
                      <span className="text-sm text-amber-400">{historySortCol === col ? (historySortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {getFilteredHistoryLogs.map((log: any) => (
                <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="p-3"><input type="checkbox" checked={historySelected.includes(log.id)} onChange={() => setHistorySelected((prev) => (prev.includes(log.id) ? prev.filter((i) => i !== log.id) : [...prev, log.id]))} className="rounded accent-amber-400" /></td>
                  <td className="p-3 text-sm text-zinc-300 whitespace-nowrap">{new Date(log.created_at).toLocaleString('ru-RU')}</td>
                  <td className="p-3 text-sm font-mono text-zinc-100">{log.chat_id}</td>
                  <td className="p-3 text-sm text-zinc-200 truncate max-w-[140px]">{log.fio || '-'}</td>
                  <td className="p-3 text-sm text-zinc-200 truncate max-w-[220px]" title={log.message_text}>{log.message_text || '-'}</td>
                  <td className="p-3"><span className="px-3 py-1 rounded-xl text-sm font-medium liquid-bubble-secondary border border-white/15 text-zinc-200">{log.status}</span></td>
                  <td className="p-3 text-sm text-zinc-400 truncate max-w-[160px]" title={log.error_reason}>{log.error_reason || '-'}</td>
                  <td className="p-3 text-sm text-zinc-400 font-mono">{log.send_time_ms || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {getFilteredHistoryLogs.length === 0 && <div className="text-center text-zinc-400 py-10 text-sm">Нет записей</div>}
        </div>
      )}
    </div>
  </div>
);

interface RemindersTabProps {
  newReminder: { status_trigger: string; message: string; media_url: string; frequency_hours: number; max_sends: number; is_active: boolean };
  setNewReminder: React.Dispatch<React.SetStateAction<{ status_trigger: string; message: string; media_url: string; frequency_hours: number; max_sends: number; is_active: boolean }>>;
  saveReminder: () => Promise<void>;
  remindersLoading: boolean;
  remindersList: any[];
  toggleReminderActive: (id: string, isActive: boolean) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
}

export const AdminRemindersTab: React.FC<RemindersTabProps> = ({
  newReminder,
  setNewReminder,
  saveReminder,
  remindersLoading,
  remindersList,
  toggleReminderActive,
  deleteReminder,
}) => (
  <div className="flex flex-col gap-5 overflow-y-auto custom-scrollbar pb-4">
    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <RealisticSmokeBackdrop speed="slow" opacity={0.2} className="-top-3 -left-3 w-[calc(100%+24px)] h-[60px]" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
          <Shield size={18} className="text-amber-400" /> Конструктор напоминаний
        </h3>
        <p className="text-sm text-zinc-300 mt-1">Создавайте напоминания, привязанные к статусам. Система будет отправлять напоминания пользователям с заданной периодичностью.</p>
      </div>
      <div className="grid lg:grid-cols-2 gap-5 relative z-10">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Статус-триггер</label>
            <select className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white outline-none" value={newReminder.status_trigger} onChange={(e) => setNewReminder((prev) => ({ ...prev, status_trigger: e.target.value }))}>
              <option value="" className="bg-zinc-900 text-white">Выберите статус...</option>
              {['Активен', 'В работе', 'На проверке', 'Блок', 'Оплачено', 'Новый'].map((s) => (
                <option key={s} value={s} className="bg-zinc-900 text-white">{s}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Частота (часы)</label>
              <input type="number" className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white outline-none" value={newReminder.frequency_hours} onChange={(e) => setNewReminder((prev) => ({ ...prev, frequency_hours: parseInt(e.target.value) || 24 }))} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Макс. отправок</label>
              <input type="number" className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white outline-none" value={newReminder.max_sends} onChange={(e) => setNewReminder((prev) => ({ ...prev, max_sends: parseInt(e.target.value) || 3 }))} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Медиа URL</label>
            <input type="text" placeholder="https://..." className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white outline-none" value={newReminder.media_url} onChange={(e) => setNewReminder((prev) => ({ ...prev, media_url: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Текст напоминания</label>
            <textarea className="w-full bg-zinc-950/50 border border-white/15 focus:border-amber-400/60 rounded-xl p-3 text-sm text-white outline-none resize-y min-h-[140px] font-sans" placeholder={'Текст напоминания...\nМакросы: {fio}, {chat_id}, {status}\n##INLINE:[кнопка]##'} value={newReminder.message} onChange={(e) => setNewReminder((prev) => ({ ...prev, message: e.target.value }))} />
          </div>
          <button onClick={saveReminder} disabled={!newReminder.status_trigger || !newReminder.message.trim()} className="w-full py-3.5 liquid-bubble-gold text-amber-950 font-bold rounded-2xl border border-amber-300 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer text-sm shadow-lg">
            <Save size={16} /> Создать напоминание
          </button>
        </div>
      </div>
    </div>

    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent mb-4 relative z-10">Активные напоминания</h3>
      {remindersLoading ? (
        <div className="text-center py-6 relative z-10"><Loader2 size={24} className="animate-spin text-amber-400 mx-auto" /></div>
      ) : (
        <div className="space-y-3 relative z-10">
          {remindersList.map((rem: any) => (
            <div key={rem.id} className={`p-4 rounded-xl border transition-all ${rem.is_active ? 'liquid-bubble-secondary border-amber-400/30' : 'liquid-bubble-secondary border-white/10 opacity-60'}`}>
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="px-3 py-1 liquid-bubble-secondary border border-amber-400/30 text-amber-300 rounded-xl text-sm font-semibold">{rem.status_trigger}</span>
                  <span className="text-sm text-zinc-400">каждые {rem.frequency_hours}ч | макс. {rem.max_sends} раз</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleReminderActive(rem.id, rem.is_active)} className={`px-3 py-1 text-sm rounded-xl font-semibold border cursor-pointer ${rem.is_active ? 'liquid-bubble-gold text-amber-950 border-amber-300' : 'liquid-bubble-secondary text-zinc-400 border-white/15'}`}>
                    {rem.is_active ? 'Активно' : 'Пауза'}
                  </button>
                  <button onClick={() => deleteReminder(rem.id)} className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-white/10 cursor-pointer"><Trash2 size={16} /></button>
                </div>
              </div>
              <div className="text-sm text-zinc-200 whitespace-pre-wrap font-sans bg-zinc-950/40 rounded-xl p-3 border border-white/10 max-h-32 overflow-y-auto">{rem.message}</div>
            </div>
          ))}
          {remindersList.length === 0 && <div className="text-center text-zinc-400 py-6 text-sm">Нет напоминаний</div>}
        </div>
      )}
    </div>
  </div>
);

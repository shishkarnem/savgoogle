import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw, X, Check, Settings, GripVertical, Loader2, Database, LayoutGrid, List,
} from 'lucide-react';
import { CityNode } from '@/types';
import { useAdminData } from '@/hooks/useAdminData';
import { protalkDb } from '@/integrations/protalk/client';
import { AdminAISettings } from '../AdminAISettings';
import { AdminKnowledge } from '../AdminKnowledge';
import { AdminCRMKanban } from '../AdminCRMKanban';
import { MemeAutopilotManager } from '@/components/crm/autopilot/MemeAutopilotManager';
import { toast } from 'sonner';
import {
  ALL_PAGES,
  AdminTab,
  ColumnDef,
  EnhancedInlineButton,
  INITIAL_COLS,
  TAB_LABELS,
  parseAllowedPages,
  replaceMacros,
} from './adminConstants';
import { AdminRulesTab } from './AdminRulesTab';
import { AdminBroadcastTab, AdminHistoryTab, AdminRemindersTab } from './AdminBroadcastAndHistoryTab';
import { AdminMapTab, AdminContractsTab, AdminDataTableView, AdminModals } from './AdminDataTableAndModals';

export { parseAllowedPages };

interface AdminProps {
  mapImage: string;
  cities: CityNode[];
  onUpdateMapImage: (url: string) => void;
  onUpdateCities: (cities: CityNode[]) => void;
  appData: any;
  setAppData: (data: any) => void;
}

export const Admin: React.FC<AdminProps> = ({ mapImage, cities, onUpdateMapImage, onUpdateCities, appData, setAppData }) => {
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const storedProfile = JSON.parse(localStorage.getItem('sav_user_profile') || '{}');
      const tgId = String(storedProfile.telegram_id || localStorage.getItem('gl_tg_id') || '').trim();
      const isAdmin =
        tgId === '169262990' ||
        storedProfile.email === 'shishkarnem@gmail.com' ||
        storedProfile.role === 'ADMIN' ||
        storedProfile.role === 'admin' ||
        storedProfile.is_admin === 1 ||
        storedProfile.is_admin === true;

      if (!isAdmin) {
        navigate('/partner/profile', { replace: true });
      }
    } catch {
      navigate('/partner/profile', { replace: true });
    }
  }, [navigate]);

  const { syncing, saveRow, deleteRow, insertRow, refreshTab, loadCities, saveCities, deleteCity: deleteCityDb, seedInitialData, loadAllData } = useAdminData(appData, setAppData);
  const [activeTab, setActiveTab] = useState<AdminTab>('CRM');
  const [contractUrlsList, setContractUrlsList] = useState<any[]>([]);
  const [contractUrlsLoading, setContractUrlsLoading] = useState(false);

  const [tabOrder, setTabOrder] = useState<string[]>(() => {
    const cols = Object.keys(INITIAL_COLS);
    if (!cols.includes('MAP')) cols.push('MAP');
    if (!cols.includes('CONTRACTS')) cols.push('CONTRACTS');
    if (!cols.includes('AI_SETTINGS')) cols.push('AI_SETTINGS');
    if (!cols.includes('AUTOPILOT')) cols.push('AUTOPILOT');
    return cols.filter((t) => t !== 'AI2' && t !== 'CONTRACTS_DATA');
  });
  const [draggedTab, setDraggedTab] = useState<string | null>(null);
  const [columnConfigs, setColumnConfigs] = useState<Record<string, ColumnDef[]>>(() => {
    try {
      const saved = localStorage.getItem('gl_admin_col_configs');
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged: Record<string, ColumnDef[]> = {};
        for (const tab of Object.keys(INITIAL_COLS)) {
          const savedTab = parsed[tab];
          if (savedTab) {
            const savedKeys = savedTab.map((c: ColumnDef) => c.key);
            const newCols = INITIAL_COLS[tab].filter((c) => !savedKeys.includes(c.key));
            merged[tab] = [...savedTab, ...newCols];
          } else {
            merged[tab] = INITIAL_COLS[tab];
          }
        }
        return merged;
      }
    } catch {}
    return INITIAL_COLS;
  });
  const [showColSettings, setShowColSettings] = useState(false);
  const [filters, setFilters] = useState<Record<string, Record<string, string>>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [draggingCityId, setDraggingCityId] = useState<string | null>(null);
  const [editingCity, setEditingCity] = useState<CityNode | null>(null);
  const [editingRow, setEditingRow] = useState<any | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientFilter, setRecipientFilter] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [inlineButtons, setInlineButtons] = useState<EnhancedInlineButton[]>([]);
  const [showVarSelector, setShowVarSelector] = useState(false);
  const msgTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const [crmViewMode, setCrmViewMode] = useState<'kanban' | 'table'>('kanban');

  const [crmSelected, setCrmSelected] = useState<string[]>([]);
  const [crmBulkAction, setCrmBulkAction] = useState<'delete' | 'status' | 'broadcast' | null>(null);
  const [crmBulkStatus, setCrmBulkStatus] = useState('');
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [showBroadcastPopup, setShowBroadcastPopup] = useState(false);

  const [accessRecords, setAccessRecords] = useState<any[]>([]);
  const [newAccessTgId, setNewAccessTgId] = useState('');
  const [newAccessPages, setNewAccessPages] = useState<string[]>([]);
  const [newAccessSuperuser, setNewAccessSuperuser] = useState(false);
  const [newAccessRole, setNewAccessRole] = useState('Телеграм');
  const [accessLoading, setAccessLoading] = useState(false);
  const [rolePresets, setRolePresets] = useState<any[]>([]);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePages, setNewRolePages] = useState<string[]>([]);
  const [partnerProfiles, setPartnerProfiles] = useState<any[]>([]);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editingPresetPages, setEditingPresetPages] = useState<string[]>([]);
  const [partnerSearch, setPartnerSearch] = useState('');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [editingUserAccess, setEditingUserAccess] = useState<any | null>(null);

  const [previewRecipientId, setPreviewRecipientId] = useState<string>('');
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  const [tableSortCol, setTableSortCol] = useState<string>('');
  const [tableSortDir, setTableSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleTableSort = (col: string) => {
    if (tableSortCol === col) {
      setTableSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setTableSortCol(col);
      setTableSortDir('asc');
    }
    setCurrentPage(1);
  };

  const [mapDimensions, setMapDimensions] = useState<{ width: number; height: number } | null>(null);

  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('');
  const [historyFilters, setHistoryFilters] = useState<Record<string, string>>({});
  const [historySortCol, setHistorySortCol] = useState<string>('created_at');
  const [historySortDir, setHistorySortDir] = useState<'asc' | 'desc'>('desc');
  const [historySelected, setHistorySelected] = useState<string[]>([]);
  const [historyEditMsg, setHistoryEditMsg] = useState<string | null>(null);
  const [historyEditOpen, setHistoryEditOpen] = useState(false);

  const [crmBroadcastMsg, setCrmBroadcastMsg] = useState('');
  const [crmMediaUrl, setCrmMediaUrl] = useState('');
  const [crmInlineButtons, setCrmInlineButtons] = useState<EnhancedInlineButton[]>([]);
  const [crmShowVarSelector, setCrmShowVarSelector] = useState(false);
  const [crmPreviewRecipientId, setCrmPreviewRecipientId] = useState('');
  const [crmSelectedTemplate, setCrmSelectedTemplate] = useState('');
  const [crmTemplateName, setCrmTemplateName] = useState('');
  const crmMsgTextAreaRef = useRef<HTMLTextAreaElement>(null);

  const [remindersList, setRemindersList] = useState<any[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [newReminder, setNewReminder] = useState({ status_trigger: '', message: '', media_url: '', frequency_hours: 24, max_sends: 3, is_active: true });

  useEffect(() => {
    protalkDb.from('message_templates' as any).select('*').order('created_at', { ascending: false }).then(({ data }) => {
      if (data) setTemplates(data as any);
    });
  }, []);

  useEffect(() => { loadAllData(); }, [loadAllData]);
  useEffect(() => { if (activeTab !== 'MAP' && activeTab !== 'AI_SETTINGS') refreshTab(activeTab); }, [activeTab, refreshTab]);

  const loadContractUrls = async () => {
    setContractUrlsLoading(true);
    const { data } = await protalkDb.from('contract_urls' as any).select('*').order('created_at', { ascending: true });
    if (data) setContractUrlsList(data as any);
    setContractUrlsLoading(false);
  };

  const saveContractUrl = async (row: any) => {
    const { id, created_at, updated_at, ...rest } = row;
    if (id) await protalkDb.from('contract_urls' as any).update(rest).eq('id', id);
    else await protalkDb.from('contract_urls' as any).insert(rest);
    loadContractUrls();
  };

  useEffect(() => {
    if (activeTab === 'RULES') { loadAccessRecords(); loadRolePresets(); loadPartnerProfiles(); }
    if (activeTab === 'HISTORY') loadHistoryLogs();
    if (activeTab === 'REMINDERS') loadReminders();
    if (activeTab === 'CONTRACTS') loadContractUrls();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'MAP' && mapContainerRef.current && !mapDimensions) {
      const rect = mapContainerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setMapDimensions({ width: rect.width, height: rect.height });
    }
  }, [activeTab, mapDimensions]);

  const loadAccessRecords = async () => {
    setAccessLoading(true);
    const { data } = await protalkDb.from('user_access' as any).select('*').order('created_at', { ascending: false });
    if (data && Array.isArray(data)) setAccessRecords(data.map((rec: any) => ({ ...rec, allowed_pages: parseAllowedPages(rec.allowed_pages) })));
    else setAccessRecords([]);
    setAccessLoading(false);
  };

  const loadRolePresets = async () => {
    const { data } = await protalkDb.from('access_roles' as any).select('*').order('is_system', { ascending: false });
    if (data && Array.isArray(data)) setRolePresets(data.map((role: any) => ({ ...role, allowed_pages: parseAllowedPages(role.allowed_pages) })));
    else setRolePresets([]);
  };

  const loadPartnerProfiles = async () => {
    const { data } = await protalkDb.from('partner_profile' as any).select('*').order('created_at', { ascending: false });
    if (data) setPartnerProfiles(data as any);
  };

  const loadHistoryLogs = async () => {
    setHistoryLoading(true);
    const { data } = await protalkDb.from('broadcast_logs' as any).select('*').order('created_at', { ascending: false }).limit(500);
    if (data) setHistoryLogs(data as any);
    setHistoryLoading(false);
  };

  const loadReminders = async () => {
    setRemindersLoading(true);
    const { data } = await protalkDb.from('reminders' as any).select('*').order('created_at', { ascending: false });
    if (data) setRemindersList(data as any);
    setRemindersLoading(false);
  };

  const saveReminder = async () => {
    if (!newReminder.status_trigger.trim() || !newReminder.message.trim()) return;
    await protalkDb.from('reminders' as any).insert({
      status_trigger: newReminder.status_trigger,
      message: newReminder.message,
      media_url: newReminder.media_url || null,
      frequency_hours: newReminder.frequency_hours,
      max_sends: newReminder.max_sends,
      is_active: newReminder.is_active,
    });
    setNewReminder({ status_trigger: '', message: '', media_url: '', frequency_hours: 24, max_sends: 3, is_active: true });
    loadReminders();
  };

  const toggleReminderActive = async (id: string, isActive: boolean) => {
    await protalkDb.from('reminders' as any).update({ is_active: !isActive }).eq('id', id);
    loadReminders();
  };

  const deleteReminder = async (id: string) => {
    await protalkDb.from('reminders' as any).delete().eq('id', id);
    loadReminders();
  };

  const resendHistoryItems = async () => {
    if (historySelected.length === 0) return;
    setBroadcastSending(true);
    const itemsToResend = historyLogs.filter((l: any) => historySelected.includes(l.id));
    const crmData = appData.CRM || [];
    const msgText = historyEditMsg !== null ? historyEditMsg : itemsToResend[0]?.message_text || '';
    for (const item of itemsToResend) {
      const userData = crmData.find((u: any) => u.chat_id === item.chat_id) || { chat_id: item.chat_id, fio: item.fio };
      const resolvedMsg = replaceMacros(msgText, userData);
      try {
        await protalkDb.functions.invoke('send-broadcast', {
          body: { message: resolvedMsg, recipients: [{ chat_id: item.chat_id, fio: item.fio, telegram: item.telegram, username: item.username }] },
        });
      } catch (err) {
        console.error('Resend error for', item.chat_id, err);
      }
    }
    setHistorySelected([]); setHistoryEditMsg(null); setHistoryEditOpen(false);
    loadHistoryLogs();
    setBroadcastSending(false);
  };

  const executeCrmBulkDelete = () => { if (crmSelected.length > 0) setConfirmBulkDeleteOpen(true); };

  const confirmCrmBulkDelete = async () => {
    setConfirmBulkDeleteOpen(false);
    if (crmSelected.length === 0) return;
    for (const id of crmSelected) await protalkDb.from('crm' as any).delete().eq('id', id);
    setAppData({ ...appData, CRM: (appData.CRM || []).filter((r: any) => !crmSelected.includes(r.id)) });
    setCrmSelected([]); setCrmBulkAction(null);
    toast.success('Выбранные записи удалены');
  };

  const executeCrmBulkStatus = async () => {
    if (crmSelected.length === 0 || !crmBulkStatus) return;
    for (const id of crmSelected) await protalkDb.from('crm' as any).update({ status: crmBulkStatus }).eq('id', id);
    setAppData({ ...appData, CRM: (appData.CRM || []).map((r: any) => (crmSelected.includes(r.id) ? { ...r, status: crmBulkStatus } : r)) });
    setCrmSelected([]); setCrmBulkStatus(''); setCrmBulkAction(null);
  };

  const sendCrmBroadcast = async () => {
    if (!crmBroadcastMsg.trim() && !crmMediaUrl) return;
    setBroadcastSending(true); setBroadcastResult(null);
    const crmData = appData.CRM || [];
    const recipientsData = crmSelected
      .map((rowId: string) => crmData.find((u: any) => u.id === rowId))
      .filter((u: any) => u && u.chat_id)
      .map((u: any) => ({ chat_id: u.chat_id, fio: u.fio || null, telegram: u.telegram || null, username: u.telegram || null, ...u }));
    const saved = await insertRow('BROADCAST', {
      date_sent: new Date().toLocaleString('ru-RU'),
      message: crmBroadcastMsg.substring(0, 50) + (crmBroadcastMsg.length > 50 ? '...' : ''),
      chat_ids: `${crmSelected.length} recipients`,
      status: 'Отправляется...',
    });
    const { data, error } = await protalkDb.functions.invoke('send-broadcast', {
      body: { message: crmBroadcastMsg, recipients: recipientsData, media_url: crmMediaUrl || null, inline_buttons: crmInlineButtons.length > 0 ? crmInlineButtons : null, broadcast_id: saved?.id || null },
    });
    if (!error && data) setBroadcastResult(data.background ? { sent: -1, failed: 0, total: data.total } : { sent: data.sent, failed: data.failed, total: data.total });
    else setBroadcastResult({ sent: 0, failed: crmSelected.length, total: crmSelected.length });
    setBroadcastSending(false);
  };

  const insertCrmTextTag = (s: string, e: string) => {
    if (!crmMsgTextAreaRef.current) return;
    const start = crmMsgTextAreaRef.current.selectionStart; const end = crmMsgTextAreaRef.current.selectionEnd;
    setCrmBroadcastMsg(crmBroadcastMsg.substring(0, start) + s + crmBroadcastMsg.substring(start, end) + e + crmBroadcastMsg.substring(end));
  };
  const insertCrmVariable = (v: string) => {
    if (!crmMsgTextAreaRef.current) return;
    const start = crmMsgTextAreaRef.current.selectionStart;
    setCrmBroadcastMsg(crmBroadcastMsg.substring(0, start) + `{${v}}` + crmBroadcastMsg.substring(start));
    setCrmShowVarSelector(false);
  };
  const addCrmInlineButton = () => setCrmInlineButtons([...crmInlineButtons, { text: '', type: 'url', value: '', style: 'default', row: 0 }]);
  const removeCrmInlineButton = (idx: number) => setCrmInlineButtons(crmInlineButtons.filter((_, i) => i !== idx));
  const updateCrmInlineButton = (idx: number, f: string, val: any) => { const nb = [...crmInlineButtons]; (nb[idx] as any)[f] = val; setCrmInlineButtons(nb); };
  const saveCrmTemplate = async () => {
    if (!crmTemplateName.trim()) return;
    const { data } = (await protalkDb.from('message_templates' as any).insert({ name: crmTemplateName.trim(), message: crmBroadcastMsg, media_url: crmMediaUrl || null, inline_buttons: JSON.stringify(crmInlineButtons) }).select().single()) as { data: any };
    if (data) setTemplates((prev) => [data, ...prev]);
    setCrmTemplateName('');
  };
  const loadCrmTemplate = (id: string) => {
    const tpl = templates.find((t: any) => t.id === id);
    if (tpl) {
      setCrmBroadcastMsg(tpl.message || ''); setCrmMediaUrl(tpl.media_url || '');
      try { setCrmInlineButtons(JSON.parse(tpl.inline_buttons || '[]')); } catch { setCrmInlineButtons([]); }
      setCrmSelectedTemplate(id);
    }
  };

  const saveAccessRecord = async (tgId?: string, pages?: string[], superuser?: boolean, role?: string) => {
    const id = tgId || newAccessTgId.trim();
    if (!id) return;
    setAccessLoading(true);
    const isSu = superuser !== undefined ? superuser : newAccessSuperuser;
    const pgs = parseAllowedPages(pages || (isSu ? ALL_PAGES : newAccessPages));
    await protalkDb.from('user_access' as any).upsert({ telegram_id: id, allowed_pages: pgs, is_superuser: isSu, role_name: role || (isSu ? 'Суперюзер' : newAccessRole) }, { onConflict: 'telegram_id' }).select().single();
    await loadAccessRecords();
    if (!tgId) { setNewAccessTgId(''); setNewAccessPages([]); setNewAccessSuperuser(false); setNewAccessRole('Телеграм'); }
    setAccessLoading(false);
  };

  const deleteAccessRecord = async (id: string) => { await protalkDb.from('user_access' as any).delete().eq('id', id); await loadAccessRecords(); };
  const saveRolePreset = async () => {
    if (!newRoleName.trim()) return;
    await protalkDb.from('access_roles' as any).insert({ name: newRoleName.trim(), allowed_pages: parseAllowedPages(newRolePages), is_system: false });
    await loadRolePresets(); setNewRoleName(''); setNewRolePages([]);
  };
  const updateRolePreset = async (id: string, pages: string[]) => { await protalkDb.from('access_roles' as any).update({ allowed_pages: parseAllowedPages(pages) }).eq('id', id); await loadRolePresets(); setEditingPresetId(null); };
  const deleteRolePreset = async (id: string) => { await protalkDb.from('access_roles' as any).delete().eq('id', id); await loadRolePresets(); };
  const applyRolePreset = (roleName: string) => {
    const preset = rolePresets.find((r: any) => r.name === roleName);
    if (preset) { setNewAccessPages(parseAllowedPages(preset.allowed_pages)); setNewAccessRole(roleName); }
  };

  const saveTemplate = async () => {
    if (!templateName.trim()) return;
    const { data } = (await protalkDb.from('message_templates' as any).insert({ name: templateName.trim(), message: broadcastMsg, media_url: mediaUrl || null, inline_buttons: JSON.stringify(inlineButtons) }).select().single()) as { data: any };
    if (data) setTemplates((prev) => [data, ...prev]);
    setTemplateName('');
  };
  const loadTemplate = (id: string) => {
    const tpl = templates.find((t: any) => t.id === id);
    if (tpl) {
      setBroadcastMsg(tpl.message || ''); setMediaUrl(tpl.media_url || '');
      try { setInlineButtons(JSON.parse(tpl.inline_buttons || '[]')); } catch { setInlineButtons([]); }
      setSelectedTemplate(id);
    }
  };

  useEffect(() => {
    (async () => {
      const { CITIES: initialCities } = await import('@/greenlandConstants');
      const citiesWithIds = initialCities.map((c: any, i: number) => ({ ...c, id: `city-${i}` }));
      await seedInitialData(appData, citiesWithIds);
      const dbCities = await loadCities();
      if (dbCities.length > 0) onUpdateCities(dbCities);
    })();
  }, []);

  const handleTabDragStart = (e: React.DragEvent, tab: string) => { setDraggedTab(tab); e.dataTransfer.effectAllowed = 'move'; };
  const handleTabDragOver = (e: React.DragEvent, targetTab: string) => {
    e.preventDefault();
    if (!draggedTab || draggedTab === targetTab) return;
    const newOrder = [...tabOrder];
    const draggedIdx = newOrder.indexOf(draggedTab);
    const targetIdx = newOrder.indexOf(targetTab);
    newOrder.splice(draggedIdx, 1);
    newOrder.splice(targetIdx, 0, draggedTab);
    setTabOrder(newOrder);
  };

  const handleColumnResize = (e: React.MouseEvent, tab: string, colKey: string) => {
    e.preventDefault();
    const startX = e.pageX;
    const currentCols = columnConfigs[tab];
    const colIndex = currentCols.findIndex((c) => c.key === colKey);
    const startWidth = currentCols[colIndex].width;
    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(50, startWidth + (moveEvent.pageX - startX));
      setColumnConfigs((prev) => { const nc = [...prev[tab]]; nc[colIndex] = { ...nc[colIndex], width: newWidth }; return { ...prev, [tab]: nc }; });
    };
    const onMouseUp = () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp); };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  useEffect(() => { try { localStorage.setItem('gl_admin_col_configs', JSON.stringify(columnConfigs)); } catch {} }, [columnConfigs]);
  const toggleColumnVisibility = (tab: string, colKey: string) => {
    setColumnConfigs((prev) => ({ ...prev, [tab]: prev[tab].map((col) => (col.key === colKey ? { ...col, visible: !col.visible } : col)) }));
  };

  const handleEditRow = (row: any) => { setEditingRow({ ...row }); setIsEditModalOpen(true); };
  const handleSaveRowData = async (rowId: any, updatedData: any) => {
    await saveRow(activeTab, updatedData);
    const currentData = appData[activeTab] || [];
    const rowIndex = currentData.findIndex((r: any) => r.id === rowId);
    if (rowIndex >= 0) {
      const newData = [...currentData]; newData[rowIndex] = updatedData;
      setAppData({ ...appData, [activeTab]: newData });
    }
  };
  const handleDeleteRowData = async (rowId: any) => {
    await deleteRow(activeTab, rowId);
    setAppData({ ...appData, [activeTab]: (appData[activeTab] || []).filter((r: any) => r.id !== rowId) });
  };

  const filteredRecipients = useMemo(() => {
    const crmData = appData.CRM || [];
    if (!recipientFilter) return crmData;
    const low = recipientFilter.toLowerCase();
    return crmData.filter((u: any) => u.fio?.toLowerCase().includes(low) || u.chat_id?.includes(low) || u.telegram?.toLowerCase().includes(low));
  }, [appData.CRM, recipientFilter]);

  const toggleRecipient = (chatId: string) => setSelectedRecipients((prev) => (prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [...prev, chatId]));
  const toggleAllRecipients = () => {
    const ids = filteredRecipients.map((u: any) => u.chat_id);
    if (ids.every((id: string) => selectedRecipients.includes(id))) setSelectedRecipients((prev) => prev.filter((id) => !ids.includes(id)));
    else setSelectedRecipients((prev) => [...new Set([...prev, ...ids])]);
  };

  const insertTextTag = (s: string, e: string) => {
    if (!msgTextAreaRef.current) return;
    const start = msgTextAreaRef.current.selectionStart; const end = msgTextAreaRef.current.selectionEnd;
    setBroadcastMsg(broadcastMsg.substring(0, start) + s + broadcastMsg.substring(start, end) + e + broadcastMsg.substring(end));
  };
  const insertVariable = (v: string) => {
    if (!msgTextAreaRef.current) return;
    const start = msgTextAreaRef.current.selectionStart;
    setBroadcastMsg(broadcastMsg.substring(0, start) + `{${v}}` + broadcastMsg.substring(start));
    setShowVarSelector(false);
  };
  const addInlineButton = () => setInlineButtons([...inlineButtons, { text: '', type: 'url', value: '', style: 'default', row: 0 }]);
  const removeInlineButton = (idx: number) => setInlineButtons(inlineButtons.filter((_, i) => i !== idx));
  const updateInlineButton = (idx: number, f: string, val: any) => { const nb = [...inlineButtons]; (nb[idx] as any)[f] = val; setInlineButtons(nb); };

  const sendBroadcast = async () => {
    if (!broadcastMsg.trim() && !mediaUrl) return;
    if (selectedRecipients.length === 0) { toast.error('Выберите хотя бы одного получателя.'); return; }
    setBroadcastSending(true); setBroadcastResult(null);
    const saved = await insertRow('BROADCAST', { date_sent: new Date().toLocaleString('ru-RU'), message: broadcastMsg.substring(0, 50) + (broadcastMsg.length > 50 ? '...' : ''), chat_ids: `${selectedRecipients.length} recipients`, status: 'Отправляется...' });
    const crmData = appData.CRM || [];
    const recipientsData = selectedRecipients.map((chatId) => crmData.find((u: any) => u.chat_id === chatId) || { chat_id: chatId });
    try {
      const { data, error } = await protalkDb.functions.invoke('send-broadcast', {
        body: { message: broadcastMsg, recipients: recipientsData, media_url: mediaUrl || null, inline_buttons: inlineButtons.length > 0 ? inlineButtons : null, broadcast_id: saved?.id || null },
      });
      if (error) throw error;
      if (data.background) {
        setBroadcastResult({ sent: -1, failed: 0, total: data.total });
        setAppData({ ...appData, BROADCAST: [{ ...saved, status: '⏳ Отправляется в фоне...' }, ...(appData.BROADCAST || [])] });
      } else {
        setBroadcastResult({ sent: data.sent, failed: data.failed, total: data.total });
        setAppData({ ...appData, BROADCAST: [{ ...saved, status: `✅ ${data.sent} / ❌ ${data.failed}` }, ...(appData.BROADCAST || [])] });
      }
    } catch (err) {
      setBroadcastResult({ sent: 0, failed: selectedRecipients.length, total: selectedRecipients.length });
      toast.error('Ошибка при отправке рассылки: ' + (err instanceof Error ? err.message : 'Неизвестная ошибка'));
    } finally { setBroadcastSending(false); }
  };

  const autoSplitMessage = () => {
    const MAX = 4000;
    if (broadcastMsg.length <= MAX) return;
    const parts: string[] = [];
    let remaining = broadcastMsg;
    while (remaining.length > MAX) {
      let splitAt = remaining.lastIndexOf('\n', MAX);
      if (splitAt < MAX * 0.5) splitAt = MAX;
      parts.push(remaining.substring(0, splitAt).trim());
      remaining = remaining.substring(splitAt).trim();
    }
    if (remaining) parts.push(remaining);
    setBroadcastMsg(parts.join('\n✂️✂️✂️\n'));
  };

  const charCount = broadcastMsg.length;
  const maxChars = mediaUrl ? 1024 : 4096;
  const isOverLimit = charCount > maxChars;
  const handleFilterChange = (key: string, value: string) => { setFilters((prev) => ({ ...prev, [activeTab]: { ...prev[activeTab], [key]: value } })); setCurrentPage(1); };

  const getFilteredData = useMemo(() => {
    if (['MAP', 'RULES', 'HISTORY', 'REMINDERS', 'CONTRACTS', 'AI_SETTINGS', 'AUTOPILOT'].includes(activeTab)) return [];
    const tabData = appData[activeTab] || [];
    const currentFilters = filters[activeTab] || {};
    let result = tabData.filter((item: any) => Object.entries(currentFilters).every(([key, val]) => !val || String(item[key] || '').toLowerCase().includes(val.toLowerCase())));
    if (tableSortCol) {
      result = [...result].sort((a: any, b: any) => {
        const cmp = String(a[tableSortCol] ?? '').localeCompare(String(b[tableSortCol] ?? ''), undefined, { numeric: true });
        return tableSortDir === 'asc' ? cmp : -cmp;
      });
    }
    return result;
  }, [appData, activeTab, filters, tableSortCol, tableSortDir]);

  const totalPages = Math.max(1, Math.ceil(getFilteredData.length / rowsPerPage));
  const paginatedData = getFilteredData.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleMapClick = async (e: React.MouseEvent) => {
    if (draggingCityId || !mapContainerRef.current) return;
    const rect = mapContainerRef.current.getBoundingClientRect();
    const newCity: CityNode = { id: `city-${Date.now()}`, name: 'New Node', top: `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`, left: `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%` };
    onUpdateCities([...cities, newCity]);
    setEditingCity(newCity);
    await saveCities([newCity]);
  };
  const handleCityDragStart = (e: React.MouseEvent, id: string) => { e.stopPropagation(); setDraggingCityId(id); };
  const handleCityDragMove = (e: React.MouseEvent) => {
    if (!draggingCityId || !mapContainerRef.current) return;
    const rect = mapContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    onUpdateCities(cities.map((c) => (c.id === draggingCityId ? { ...c, top: `${y.toFixed(1)}%`, left: `${x.toFixed(1)}%` } : c)));
  };
  const handleCityDragEnd = () => {
    if (draggingCityId) { const mc = cities.find((c) => c.id === draggingCityId); if (mc) saveCities([mc]); }
    setDraggingCityId(null);
  };
  const handleDeleteCity = async (id: string) => { onUpdateCities(cities.filter((c) => c.id !== id)); if (editingCity?.id === id) setEditingCity(null); await deleteCityDb(id); };

  const previewMessages = useMemo(() => {
    const userData = previewRecipientId ? (appData.CRM || []).find((u: any) => u.chat_id === previewRecipientId) || {} : {};
    return replaceMacros(broadcastMsg, userData).split(/✂️✂️✂️|::/).map((s) => s.trim()).filter(Boolean).map((part) => {
      const buttons: EnhancedInlineButton[] = [];
      const cleanText = part.replace(/##INLINE:([\s\S]*?)##/g, (_, content) => {
        const rows = content.trim().includes('], [') ? content.trim().split(/\],\s*\[/) : [content.trim()];
        rows.forEach((rowContent: string, rowIdx: number) => {
          rowContent.replace(/^\[/, '').replace(/\]$/, '').split(';').forEach((col: string) => {
            const trimmed = col.trim();
            if (!trimmed) return;
            buttons.push({ text: trimmed.replace(/^(🔵|🟢|🔴)\s*/, '').replace(/\s*\((url|webapp):.+?\)$/, ''), type: 'callback', value: trimmed, style: 'default', row: rowIdx });
          });
        });
        return '';
      }).trim();
      return { text: cleanText, buttons };
    });
  }, [broadcastMsg, previewRecipientId, appData.CRM]);

  const getFilteredHistoryLogs = useMemo(() => {
    return historyLogs
      .filter((l: any) => {
        const q = !historyFilter || l.chat_id?.includes(historyFilter) || l.fio?.toLowerCase().includes(historyFilter.toLowerCase()) || l.message_text?.toLowerCase().includes(historyFilter.toLowerCase());
        if (!q) return false;
        if (historyFilters.chat_id && !l.chat_id?.includes(historyFilters.chat_id)) return false;
        if (historyFilters.fio && !l.fio?.toLowerCase().includes(historyFilters.fio.toLowerCase())) return false;
        if (historyFilters.status && !l.status?.toLowerCase().includes(historyFilters.status.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        const cmp = String(a[historySortCol] ?? '').localeCompare(String(b[historySortCol] ?? ''), undefined, { numeric: true });
        return historySortDir === 'asc' ? cmp : -cmp;
      });
  }, [historyLogs, historyFilter, historyFilters, historySortCol, historySortDir]);

  const filteredPartnerProfiles = useMemo(() => {
    if (!partnerSearch) return partnerProfiles;
    const low = partnerSearch.toLowerCase();
    return partnerProfiles.filter((pp: any) => pp.telegram_id?.includes(low) || pp.first_name?.toLowerCase().includes(low) || pp.last_name?.toLowerCase().includes(low) || pp.username?.toLowerCase().includes(low));
  }, [partnerProfiles, partnerSearch]);

  return (
    <div className="w-full bg-transparent border border-white/10 backdrop-blur-md rounded-3xl overflow-hidden flex flex-col relative animate-fadeIn shadow-2xl">
      <div className="md:hidden p-3.5 liquid-bubble-secondary border-b border-white/10 relative z-20">
        <label className="text-sm text-amber-300 font-semibold mb-2 block">Раздел штаба:</label>
        <select value={activeTab} onChange={(e) => { setActiveTab(e.target.value as AdminTab); setCurrentPage(1); }} className="w-full text-sm bg-zinc-950/70 border border-amber-400/30 rounded-xl p-3 text-white outline-none focus:border-amber-400 backdrop-blur-md">
          {tabOrder.map((tab) => <option key={tab} value={tab} className="bg-zinc-900 text-white">{TAB_LABELS[tab] || tab}</option>)}
        </select>
      </div>

      <div className="hidden md:flex liquid-bubble-secondary border-b border-white/10 p-3 items-center gap-2 flex-wrap relative z-20">
        {tabOrder.map((tab) => (
          <div key={tab} draggable onDragStart={(e) => handleTabDragStart(e, tab)} onDragOver={(e) => handleTabDragOver(e, tab)} className="relative group">
            <button
              onClick={() => { setActiveTab(tab as AdminTab); setCurrentPage(1); }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === tab ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.35)]' : 'liquid-bubble-secondary text-zinc-300 hover:text-white border border-white/10 hover:border-amber-400/30'
              }`}
            >
              <GripVertical size={14} className="opacity-0 group-hover:opacity-50 cursor-grab" />
              {TAB_LABELS[tab] || tab}
            </button>
          </div>
        ))}
      </div>

      <div className="flex-grow overflow-hidden flex flex-col p-4 md:p-6 relative">
        <div className="flex flex-wrap justify-between items-center mb-5 gap-4">
          <div className="flex items-center gap-3 md:gap-4 flex-wrap">
            <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent tracking-tight">{TAB_LABELS[activeTab] || activeTab}</h2>
            {syncing && <Loader2 size={16} className="animate-spin text-amber-400" />}
            <span className="text-sm text-amber-300 liquid-bubble-secondary px-3.5 py-1 rounded-full border border-amber-400/30 font-medium">
              {activeTab === 'MAP' ? `${cities.length} точек` : activeTab === 'RULES' ? `${accessRecords.length} правил` : `${getFilteredData.length} записей`}
            </span>
          </div>
          {activeTab !== 'MAP' && activeTab !== 'RULES' && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <button type="button" onClick={() => navigate('/system-admin')} className="liquid-bubble-secondary text-amber-300 hover:text-white px-3.5 py-2 rounded-xl text-sm font-semibold border border-amber-400/35 hover:border-amber-400/60 flex items-center gap-2 transition-all cursor-pointer shadow-md">
                <Database size={16} className="text-amber-400" />
                <span>База данных</span>
              </button>
              {activeTab === 'CRM' && (
                <div className="flex rounded-xl p-0.5 liquid-bubble-secondary border border-white/15">
                  <button type="button" onClick={() => setCrmViewMode('kanban')} className={`px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${crmViewMode === 'kanban' ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-sm' : 'text-zinc-300 hover:text-white'}`}><LayoutGrid size={15} /><span>Канбан</span></button>
                  <button type="button" onClick={() => setCrmViewMode('table')} className={`px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${crmViewMode === 'table' ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-sm' : 'text-zinc-300 hover:text-white'}`}><List size={15} /><span>Таблица</span></button>
                </div>
              )}
              <div className="relative">
                <button onClick={() => setShowColSettings(!showColSettings)} className={`p-2.5 rounded-xl border transition-all cursor-pointer ${showColSettings ? 'liquid-bubble-gold text-amber-950 border-amber-300 font-bold shadow-md' : 'liquid-bubble-secondary text-zinc-300 hover:text-white border-white/15 hover:border-amber-400/40'}`}><Settings size={18} /></button>
                {showColSettings && (
                  <div className="absolute right-0 top-full mt-2 w-64 liquid-bubble-plate border border-amber-400/30 rounded-2xl shadow-2xl z-50 p-4 max-h-72 overflow-y-auto backdrop-blur-xl">
                    <span className="liquid-bubble-glare" />
                    <h4 className="text-sm font-bold text-amber-300 mb-2">Отображаемые колонки</h4>
                    <div className="space-y-1">
                      {(columnConfigs[activeTab] || []).map((col) => (
                        <div key={col.key} className="flex items-center gap-2 p-1.5 hover:bg-amber-400/10 rounded-lg cursor-pointer" onClick={() => toggleColumnVisibility(activeTab, col.key)}>
                          {col.visible ? <Check size={15} className="text-amber-400" /> : <X size={15} className="text-zinc-500 opacity-50" />}
                          <span className={`text-sm ${col.visible ? 'text-zinc-100 font-medium' : 'text-zinc-500'}`}>{col.label}</span>
                        </div>
                      ))}
                    </div>
                    <button type="button" onClick={() => { localStorage.removeItem('gl_admin_col_configs'); setColumnConfigs(INITIAL_COLS); }} className="w-full mt-3 pt-2 border-t border-white/10 text-sm text-amber-300 hover:text-amber-200 text-left font-medium cursor-pointer">
                      Сбросить к колонкам BD ProTalk по умолчанию
                    </button>
                  </div>
                )}
              </div>
              <button onClick={() => refreshTab(activeTab)} className="p-2.5 liquid-bubble-secondary border border-white/15 rounded-xl text-zinc-300 hover:text-white hover:border-amber-400/40 transition-colors cursor-pointer">
                {syncing ? <Loader2 size={18} className="animate-spin text-amber-400" /> : <RefreshCw size={18} />}
              </button>
            </div>
          )}
        </div>

        {activeTab === 'RULES' && (
          <AdminRulesTab
            rolePresets={rolePresets} accessRecords={accessRecords} accessLoading={accessLoading}
            filteredPartnerProfiles={filteredPartnerProfiles} partnerSearch={partnerSearch} setPartnerSearch={setPartnerSearch}
            editingPresetId={editingPresetId} setEditingPresetId={setEditingPresetId}
            editingPresetPages={editingPresetPages} setEditingPresetPages={setEditingPresetPages}
            newRoleName={newRoleName} setNewRoleName={setNewRoleName} newRolePages={newRolePages} setNewRolePages={setNewRolePages}
            newAccessTgId={newAccessTgId} setNewAccessTgId={setNewAccessTgId} newAccessRole={newAccessRole} setNewAccessRole={setNewAccessRole}
            newAccessPages={newAccessPages} setNewAccessPages={setNewAccessPages} newAccessSuperuser={newAccessSuperuser} setNewAccessSuperuser={setNewAccessSuperuser}
            expandedUserId={expandedUserId} setExpandedUserId={setExpandedUserId} editingUserAccess={editingUserAccess} setEditingUserAccess={setEditingUserAccess}
            loadRolePresets={loadRolePresets} saveRolePreset={saveRolePreset} updateRolePreset={updateRolePreset}
            deleteRolePreset={deleteRolePreset} applyRolePreset={applyRolePreset} saveAccessRecord={saveAccessRecord} deleteAccessRecord={deleteAccessRecord}
          />
        )}

        {activeTab === 'BROADCAST' && (
          <AdminBroadcastTab
            appData={appData} recipientFilter={recipientFilter} setRecipientFilter={setRecipientFilter}
            filteredRecipients={filteredRecipients} selectedRecipients={selectedRecipients} toggleRecipient={toggleRecipient}
            toggleAllRecipients={toggleAllRecipients} msgTextAreaRef={msgTextAreaRef} broadcastMsg={broadcastMsg}
            setBroadcastMsg={setBroadcastMsg} insertTextTag={insertTextTag} showVarSelector={showVarSelector}
            setShowVarSelector={setShowVarSelector} columnConfigs={columnConfigs} insertVariable={insertVariable}
            isOverLimit={isOverLimit} autoSplitMessage={autoSplitMessage} charCount={charCount} maxChars={maxChars}
            mediaUrl={mediaUrl} setMediaUrl={setMediaUrl} inlineButtons={inlineButtons} addInlineButton={addInlineButton}
            updateInlineButton={updateInlineButton} removeInlineButton={removeInlineButton} previewRecipientId={previewRecipientId}
            setPreviewRecipientId={setPreviewRecipientId} previewMessages={previewMessages} selectedTemplate={selectedTemplate}
            loadTemplate={loadTemplate} templates={templates} templateName={templateName} setTemplateName={setTemplateName}
            saveTemplate={saveTemplate} broadcastResult={broadcastResult} broadcastSending={broadcastSending} sendBroadcast={sendBroadcast}
          />
        )}

        {activeTab === 'HISTORY' && (
          <AdminHistoryTab
            historyFilter={historyFilter} setHistoryFilter={setHistoryFilter} loadHistoryLogs={loadHistoryLogs}
            historySelected={historySelected} setHistorySelected={setHistorySelected} historyLogs={historyLogs}
            historyEditMsg={historyEditMsg} setHistoryEditMsg={setHistoryEditMsg} historyEditOpen={historyEditOpen}
            setHistoryEditOpen={setHistoryEditOpen} resendHistoryItems={resendHistoryItems} broadcastSending={broadcastSending}
            historyFilters={historyFilters} setHistoryFilters={setHistoryFilters} historyLoading={historyLoading}
            getFilteredHistoryLogs={getFilteredHistoryLogs} historySortCol={historySortCol}
            historySortDir={historySortDir} toggleHistorySort={toggleHistorySort}
          />
        )}

        {activeTab === 'REMINDERS' && (
          <AdminRemindersTab
            newReminder={newReminder} setNewReminder={setNewReminder} saveReminder={saveReminder}
            remindersLoading={remindersLoading} remindersList={remindersList}
            toggleReminderActive={toggleReminderActive} deleteReminder={deleteReminder}
          />
        )}

        {activeTab === 'KNOWLEDGE' && <AdminKnowledge />}
        {activeTab === 'AUTOPILOT' && <div className="flex-grow overflow-y-auto custom-scrollbar pb-6"><MemeAutopilotManager /></div>}

        {activeTab === 'MAP' ? (
          <AdminMapTab
            mapContainerRef={mapContainerRef} mapImage={mapImage} cities={cities} editingCity={editingCity}
            setEditingCity={setEditingCity} onUpdateCities={onUpdateCities} onUpdateMapImage={onUpdateMapImage}
            saveCities={saveCities} handleMapClick={handleMapClick} handleCityDragStart={handleCityDragStart}
            handleCityDragMove={handleCityDragMove} handleCityDragEnd={handleCityDragEnd} handleDeleteCity={handleDeleteCity}
          />
        ) : activeTab === 'CONTRACTS' ? (
          <AdminContractsTab contractUrlsLoading={contractUrlsLoading} contractUrlsList={contractUrlsList} saveContractUrl={saveContractUrl} />
        ) : activeTab === 'AI_SETTINGS' ? (
          <AdminAISettings />
        ) : activeTab === 'CRM' && crmViewMode === 'kanban' ? (
          <AdminCRMKanban crmData={appData.CRM || []} onEditRow={handleEditRow} onRefresh={() => refreshTab('CRM')} />
        ) : (
          !['BROADCAST', 'KNOWLEDGE', 'RULES', 'HISTORY', 'REMINDERS', 'AUTOPILOT'].includes(activeTab) && (
            <AdminDataTableView
              activeTab={activeTab} crmSelected={crmSelected} setCrmSelected={setCrmSelected} crmBulkAction={crmBulkAction}
              setCrmBulkAction={setCrmBulkAction} crmBulkStatus={crmBulkStatus} setCrmBulkStatus={setCrmBulkStatus}
              executeCrmBulkStatus={executeCrmBulkStatus} executeCrmBulkDelete={executeCrmBulkDelete}
              setShowBroadcastPopup={setShowBroadcastPopup} setBroadcastMsg={setBroadcastMsg} setSelectedRecipients={setSelectedRecipients}
              columnConfigs={columnConfigs} paginatedData={paginatedData} tableSortCol={tableSortCol} tableSortDir={tableSortDir}
              toggleTableSort={toggleTableSort} handleFilterChange={handleFilterChange} handleColumnResize={handleColumnResize}
              handleEditRow={handleEditRow} rowsPerPage={rowsPerPage} setRowsPerPage={setRowsPerPage} currentPage={currentPage}
              setCurrentPage={setCurrentPage} totalPages={totalPages} getFilteredData={getFilteredData}
            />
          )
        )}
      </div>

      <AdminModals
        isEditModalOpen={isEditModalOpen} editingRow={editingRow} activeTab={activeTab}
        setIsEditModalOpen={setIsEditModalOpen} setEditingRow={setEditingRow} handleSaveRowData={handleSaveRowData}
        handleDeleteRowData={handleDeleteRowData} showBroadcastPopup={showBroadcastPopup} setShowBroadcastPopup={setShowBroadcastPopup}
        setBroadcastResult={setBroadcastResult} crmSelected={crmSelected} insertCrmTextTag={insertCrmTextTag}
        crmShowVarSelector={crmShowVarSelector} setCrmShowVarSelector={setCrmShowVarSelector} columnConfigs={columnConfigs}
        insertCrmVariable={insertCrmVariable} crmBroadcastMsg={crmBroadcastMsg} setCrmBroadcastMsg={setCrmBroadcastMsg}
        crmMediaUrl={crmMediaUrl} setCrmMediaUrl={setCrmMediaUrl} crmMsgTextAreaRef={crmMsgTextAreaRef}
        crmSelectedTemplate={crmSelectedTemplate} loadCrmTemplate={loadCrmTemplate} templates={templates}
        crmTemplateName={crmTemplateName} setCrmTemplateName={setCrmTemplateName} saveCrmTemplate={saveCrmTemplate}
        crmInlineButtons={crmInlineButtons} addCrmInlineButton={addCrmInlineButton} updateCrmInlineButton={updateCrmInlineButton}
        removeCrmInlineButton={removeCrmInlineButton} crmPreviewRecipientId={crmPreviewRecipientId}
        setCrmPreviewRecipientId={setCrmPreviewRecipientId} appData={appData} broadcastResult={broadcastResult}
        broadcastSending={broadcastSending} sendCrmBroadcast={sendCrmBroadcast} confirmBulkDeleteOpen={confirmBulkDeleteOpen}
        confirmCrmBulkDelete={confirmCrmBulkDelete} setConfirmBulkDeleteOpen={setConfirmBulkDeleteOpen}
      />
    </div>
  );
};

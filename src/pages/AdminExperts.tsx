import React, { useState, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { protalkDb } from '@/integrations/protalk/client';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Loader2, Save, User, Search, ArrowRightLeft } from 'lucide-react';
import { useCRMAccess } from '@/hooks/useCRMAccess';
import { AccessDenied } from '@/components/crm/AccessDenied';
import Header from '@/components/Header';
import GlobalFooter from '@/components/GlobalFooter';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import GlassBubbleButton from '@/components/GlassBubbleButton';
import ExpertDeleteTransferModal from '@/components/admin/ExpertDeleteTransferModal';
import { formatExpertFullTitle, normalizeAssetUrl } from '@/utils/expertUtils';

type Expert = Record<string, any>;

const EDITABLE_FIELDS = [
  { key: 'pseudonym', label: 'Псевдоним' },
  { key: 'greeting', label: 'Обращение (Dr., Mr., Ms.)' },
  { key: 'real_name', label: 'ФИО эксперта' },
  { key: 'spheres', label: 'Сферы и ниши' },
  { key: 'tools', label: 'Инструменты и стек' },
  { key: 'cases', label: 'Кейсы и проекты' },
  { key: 'description', label: 'Описание' },
  { key: 'other_info', label: 'Дополнительная информация' },
  { key: 'photo_url', label: 'Фото (ссылка)' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'telegram_id', label: 'Telegram ID' },
  { key: 'status', label: 'Статус' }
];

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'Все статусы' },
  { value: 'active', label: 'Активные' },
  { value: 'pending', label: 'На проверке' },
  { value: 'archived', label: 'Архивные' }
];

const STATUS_BADGE_LABELS: Record<string, string> = {
  active: 'Активен',
  pending: 'На проверке',
  archived: 'В архиве'
};

const AdminExperts: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { hasAccess, accessLevel, isLoading: accessLoading } = useCRMAccess();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingExpert, setEditingExpert] = useState<Expert | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [expertForDeleteTransfer, setExpertForDeleteTransfer] = useState<Expert | null>(null);

  const { data: experts, isLoading } = useQuery({
    queryKey: ['admin-experts'],
    queryFn: async () => {
      const { data, error } = await protalkDb
        .from('sav_experts')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Expert[];
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, string | null> }) => {
      const { error } = await protalkDb.from('sav_experts').update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-experts'] });
      setEditingExpert(null);
      toast({ title: 'Изменения сохранены' });
    },
    onError: (err: any) =>
      toast({
        title: 'Не удалось сохранить',
        description: err.message
      })
  });

  const openEdit = useCallback((expert: Expert) => {
    setEditingExpert(expert);
    const form: Record<string, string> = {};
    EDITABLE_FIELDS.forEach((f) => {
      form[f.key] = expert[f.key] || '';
    });
    if (!form.status) form.status = 'active';
    setEditForm(form);
  }, []);

  const handleSave = () => {
    if (!editingExpert) return;
    const updates: Record<string, string | null> = {};
    EDITABLE_FIELDS.forEach((f) => {
      let val = editForm[f.key]?.trim() || null;
      if (f.key === 'photo_url' && val) {
        val = normalizeAssetUrl(val);
      }
      updates[f.key] = val;
    });
    updateMutation.mutate({ id: editingExpert.id, updates });
  };

  const handleQuickStatusChange = (expert: Expert, nextStatus: string) => {
    updateMutation.mutate({
      id: expert.id,
      updates: { status: nextStatus }
    });
  };

  const filteredExperts = useMemo(() => {
    const list = experts || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((exp) => {
      const st = String(exp.status || 'active').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        exp.pseudonym,
        exp.greeting,
        exp.real_name,
        exp.spheres,
        exp.tools,
        exp.telegram,
        exp.id
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [experts, statusFilter, searchQuery]);

  if (accessLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
      </div>
    );
  }
  if (!hasAccess || accessLevel !== 'admin') return <AccessDenied />;

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-white">
      <Header onLogoClick={() => navigate('/')} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 pb-16 space-y-6">
        {/* Top Title Section with Smoke Backdrop */}
        <div className="relative rounded-3xl bg-black/55 backdrop-blur-2xl border border-amber-400/35 p-5 sm:p-7 overflow-hidden shadow-2xl">
          <RealisticSmokeBackdrop speed="slow" opacity={0.45} className="-top-8 -left-8 w-[calc(100%+64px)] h-[140px]" />
          <Rivets />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <GlassBubbleButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/admin/crm')}
                >
                  <ArrowLeft className="w-4 h-4 text-amber-300" />
                  <span>Назад в центр управления</span>
                </GlassBubbleButton>
                <span className="px-3 py-1 rounded-full bg-black/65 border border-amber-400/40 text-sm text-amber-200 font-medium">
                  Всего профилей: {experts?.length || 0}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent pt-1">
                Управление реестром экспертов
              </h1>
              <p className="text-sm text-zinc-300">
                Модерация анкет, обновление компетенций, архивация и безопасная передача зависимостей базы данных.
              </p>
            </div>
          </div>
        </div>

        {/* Filter Bar (Mobile friendly: Dropdown + Search stacked cleanly, zero horizontal tab scroll) */}
        <div className="rounded-2xl bg-black/60 backdrop-blur-2xl border border-white/20 p-4 shadow-xl space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по псевдониму, ФИО, сферам или Telegram..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/70 border border-white/20 text-white placeholder:text-zinc-400 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="md:col-span-5">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Фильтр по статусу"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/75 border border-amber-400/40 text-amber-100 text-sm font-medium focus:outline-none focus:border-amber-300"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Experts List / Cards */}
        {isLoading ? (
          <div className="rounded-3xl bg-black/60 backdrop-blur-2xl border border-white/15 py-14 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
            <p className="text-sm text-zinc-300">Загрузка экспертов из базы данных...</p>
          </div>
        ) : filteredExperts.length === 0 ? (
          <div className="rounded-3xl bg-black/60 backdrop-blur-2xl border border-white/15 py-12 px-4 text-center space-y-2">
            <User className="w-10 h-10 text-amber-300 mx-auto opacity-80" />
            <div className="text-base font-semibold text-white">Эксперты не найдены</div>
            <p className="text-sm text-zinc-400">Попробуйте изменить фильтр статуса или поисковый запрос.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredExperts.map((expert) => {
              const photo = normalizeAssetUrl(expert.photo_url);
              const fullTitle = formatExpertFullTitle(expert);
              const statusKey = String(expert.status || 'active').toLowerCase();
              const statusLabel = STATUS_BADGE_LABELS[statusKey] || statusKey;

              return (
                <div
                  key={expert.id}
                  className="rounded-2xl bg-black/65 backdrop-blur-2xl border border-white/20 hover:border-amber-400/50 transition-all p-4 sm:p-5 shadow-xl relative overflow-hidden"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {photo ? (
                        <img
                          src={photo}
                          alt={fullTitle}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-amber-400/45 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black/75 border border-amber-400/35 flex items-center justify-center shrink-0">
                          <User className="w-6 h-6 text-amber-300" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base sm:text-lg font-bold text-amber-100 break-words">
                            {fullTitle}
                          </h2>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-sm font-medium border ${
                              statusKey === 'active'
                                ? 'bg-amber-400/15 border-amber-400/55 text-amber-200'
                                : statusKey === 'pending'
                                  ? 'bg-white/10 border-white/35 text-white'
                                  : 'bg-black/70 border-white/20 text-zinc-300'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        <p className="text-sm text-zinc-300 break-words leading-relaxed">
                          {expert.spheres || 'Сферы не заполнены'}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-400">
                          <span className="break-all">
                            Telegram: <strong className="text-amber-200 font-medium">{expert.telegram || '—'}</strong>
                          </span>
                          <span className="break-all">ID: {expert.id}</span>
                        </div>
                      </div>
                    </div>

                    {/* Controls stacked cleanly */}
                    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                      <select
                        value={statusKey}
                        onChange={(e) => handleQuickStatusChange(expert, e.target.value)}
                        aria-label={`Статус для ${fullTitle}`}
                        className="px-3 py-2 rounded-xl bg-black/75 border border-white/25 text-white text-sm focus:outline-none focus:border-amber-400"
                      >
                        <option value="active" className="bg-zinc-950 text-white">Активен</option>
                        <option value="pending" className="bg-zinc-950 text-white">На проверке</option>
                        <option value="archived" className="bg-zinc-950 text-white">Архив</option>
                      </select>

                      <div className="flex flex-wrap items-center gap-2">
                        <GlassBubbleButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openEdit(expert)}
                          className="flex-1 sm:flex-none justify-center"
                        >
                          <Pencil className="w-4 h-4 text-amber-300" />
                          <span>Изменить</span>
                        </GlassBubbleButton>

                        <GlassBubbleButton
                          type="button"
                          variant="gold"
                          size="sm"
                          onClick={() => setExpertForDeleteTransfer(expert)}
                          className="flex-1 sm:flex-none justify-center"
                        >
                          <ArrowRightLeft className="w-4 h-4" />
                          <span>Удалить / Передать</span>
                        </GlassBubbleButton>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Edit Dialog in Liquid Glass Apple style */}
      <Dialog open={!!editingExpert} onOpenChange={(open) => !open && setEditingExpert(null)}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[88vh] overflow-y-auto bg-black/90 backdrop-blur-3xl border border-amber-400/45 rounded-3xl p-5 sm:p-7 text-white shadow-2xl">
          <Rivets />
          <DialogHeader>
            <DialogTitle className="text-xl font-bold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent">
              Редактировать профиль эксперта
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            {EDITABLE_FIELDS.map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium text-amber-200/90 mb-1 block">{field.label}</label>
                {field.key === 'status' ? (
                  <select
                    value={editForm.status || 'active'}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/75 border border-white/25 text-white text-sm focus:outline-none focus:border-amber-400"
                  >
                    <option value="active" className="bg-zinc-950 text-white">Активен (active)</option>
                    <option value="pending" className="bg-zinc-950 text-white">На проверке (pending)</option>
                    <option value="archived" className="bg-zinc-950 text-white">В архиве (archived)</option>
                  </select>
                ) : ['spheres', 'cases', 'description', 'other_info'].includes(field.key) ? (
                  <Textarea
                    value={editForm[field.key] || ''}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    rows={3}
                    className="text-sm bg-black/70 border-white/20 text-white focus:border-amber-400"
                  />
                ) : (
                  <Input
                    value={editForm[field.key] || ''}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="text-sm bg-black/70 border-white/20 text-white focus:border-amber-400"
                  />
                )}
              </div>
            ))}
          </div>

          <DialogFooter className="gap-2 sm:gap-3 pt-2">
            <GlassBubbleButton type="button" variant="secondary" size="sm" onClick={() => setEditingExpert(null)}>
              Отмена
            </GlassBubbleButton>
            <GlassBubbleButton
              type="button"
              variant="gold"
              size="sm"
              onClick={handleSave}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Сохранить</span>
            </GlassBubbleButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Safe Dependency Transfer / Deletion Modal */}
      <ExpertDeleteTransferModal
        isOpen={!!expertForDeleteTransfer}
        expert={expertForDeleteTransfer}
        onClose={() => setExpertForDeleteTransfer(null)}
        onCompleted={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-experts'] });
        }}
      />

      <GlobalFooter />
    </div>
  );
};

export default AdminExperts;

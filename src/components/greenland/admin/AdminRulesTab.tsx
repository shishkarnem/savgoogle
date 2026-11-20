import React from 'react';
import { Search, Edit2, X, Save, Trash2, Users, Loader2, Shield, ChevronDown, ChevronUp } from 'lucide-react';
import { protalkDb } from '@/integrations/protalk/client';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { ALL_PAGES, PAGE_LABELS, parseAllowedPages } from './adminConstants';

interface AdminRulesTabProps {
  rolePresets: any[];
  accessRecords: any[];
  accessLoading: boolean;
  filteredPartnerProfiles: any[];
  partnerSearch: string;
  setPartnerSearch: (val: string) => void;
  editingPresetId: string | null;
  setEditingPresetId: (id: string | null) => void;
  editingPresetPages: string[];
  setEditingPresetPages: React.Dispatch<React.SetStateAction<string[]>>;
  newRoleName: string;
  setNewRoleName: (val: string) => void;
  newRolePages: string[];
  setNewRolePages: React.Dispatch<React.SetStateAction<string[]>>;
  newAccessTgId: string;
  setNewAccessTgId: (val: string) => void;
  newAccessRole: string;
  setNewAccessRole: (val: string) => void;
  newAccessPages: string[];
  setNewAccessPages: React.Dispatch<React.SetStateAction<string[]>>;
  newAccessSuperuser: boolean;
  setNewAccessSuperuser: (val: boolean) => void;
  expandedUserId: string | null;
  setExpandedUserId: (id: string | null) => void;
  editingUserAccess: any | null;
  setEditingUserAccess: (val: any | null) => void;
  loadRolePresets: () => Promise<void>;
  saveRolePreset: () => Promise<void>;
  updateRolePreset: (id: string, pages: string[]) => Promise<void>;
  deleteRolePreset: (id: string) => Promise<void>;
  applyRolePreset: (roleName: string) => void;
  saveAccessRecord: (tgId?: string, pages?: string[], superuser?: boolean, role?: string) => Promise<void>;
  deleteAccessRecord: (id: string) => Promise<void>;
}

export const AdminRulesTab: React.FC<AdminRulesTabProps> = ({
  rolePresets,
  accessRecords,
  accessLoading,
  filteredPartnerProfiles,
  partnerSearch,
  setPartnerSearch,
  editingPresetId,
  setEditingPresetId,
  editingPresetPages,
  setEditingPresetPages,
  newRoleName,
  setNewRoleName,
  newRolePages,
  setNewRolePages,
  newAccessTgId,
  setNewAccessTgId,
  newAccessRole,
  setNewAccessRole,
  newAccessPages,
  setNewAccessPages,
  newAccessSuperuser,
  setNewAccessSuperuser,
  expandedUserId,
  setExpandedUserId,
  editingUserAccess,
  setEditingUserAccess,
  loadRolePresets,
  saveRolePreset,
  updateRolePreset,
  deleteRolePreset,
  applyRolePreset,
  saveAccessRecord,
  deleteAccessRecord,
}) => (
  <div className="flex flex-col gap-5 overflow-y-auto custom-scrollbar pb-4">
    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <RealisticSmokeBackdrop speed="slow" opacity={0.2} className="-top-3 -left-3 w-[calc(100%+24px)] h-[60px]" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
          <Shield size={18} className="text-amber-400" /> Системные роли (контекст входа)
        </h3>
        <p className="text-sm text-zinc-300 mt-1">
          Эти роли автоматически присваиваются в зависимости от способа входа. Настройте доступные страницы для каждой.
        </p>
      </div>
      <div className="space-y-3 relative z-10">
        {rolePresets
          .filter((r: any) => r.is_system)
          .map((role: any) => {
            const rolePages = parseAllowedPages(role.allowed_pages);
            return (
              <div key={role.id} className="liquid-bubble-secondary rounded-xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="text-sm font-bold text-zinc-100">{role.name}</span>
                  <span className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/30 px-2.5 py-0.5 rounded-lg">
                    Системная
                  </span>
                  <span className="text-sm text-zinc-400 ml-auto">{role.description}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_PAGES.map((page) => {
                    const isActive = rolePages.includes(page);
                    return (
                      <button
                        key={page}
                        onClick={async () => {
                          const newPages = isActive ? rolePages.filter((p: string) => p !== page) : [...rolePages, page];
                          await protalkDb.from('access_roles' as any).update({ allowed_pages: newPages }).eq('id', role.id);
                          loadRolePresets();
                        }}
                        className={`px-3 py-1.5 text-sm rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-sm'
                            : 'liquid-bubble-secondary text-zinc-300 border-white/10 hover:border-amber-400/30'
                        }`}
                      >
                        {PAGE_LABELS[page] || page}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </div>
    </div>

    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
          <Shield size={18} className="text-amber-400" /> Пресеты ролей (для пользователей)
        </h3>
      </div>
      <div className="space-y-3 relative z-10">
        {rolePresets
          .filter((r: any) => !r.is_system)
          .map((role: any) => {
            const rolePages = parseAllowedPages(role.allowed_pages);
            return (
              <div key={role.id} className="liquid-bubble-secondary rounded-xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="text-sm font-bold text-zinc-100">{role.name}</span>
                  <span className="text-sm text-zinc-400">({rolePages.length} стр.)</span>
                  <div className="ml-auto flex gap-2">
                    {editingPresetId === role.id ? (
                      <>
                        <button
                          onClick={() => updateRolePreset(role.id, editingPresetPages)}
                          className="px-3 py-1.5 liquid-bubble-gold text-amber-950 text-sm rounded-xl font-bold border border-amber-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Save size={14} /> Сохранить
                        </button>
                        <button
                          onClick={() => setEditingPresetId(null)}
                          className="px-3 py-1.5 liquid-bubble-secondary text-zinc-200 border border-white/15 text-sm rounded-xl cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingPresetId(role.id);
                            setEditingPresetPages(rolePages);
                          }}
                          className="liquid-bubble-secondary text-zinc-300 hover:text-white p-2 rounded-xl border border-white/10 hover:border-amber-400/30 cursor-pointer"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => applyRolePreset(role.name)}
                          className="text-sm text-amber-300 hover:text-amber-200 underline cursor-pointer"
                        >
                          Применить
                        </button>
                        <button
                          onClick={() => deleteRolePreset(role.id)}
                          className="liquid-bubble-secondary text-zinc-300 hover:text-white p-2 rounded-xl border border-white/10 hover:border-amber-400/30 cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {editingPresetId === role.id ? (
                  <div className="flex flex-wrap gap-2">
                    {ALL_PAGES.map((page) => {
                      const isActive = editingPresetPages.includes(page);
                      return (
                        <button
                          key={page}
                          onClick={() =>
                            setEditingPresetPages((prev) => (isActive ? prev.filter((p) => p !== page) : [...prev, page]))
                          }
                          className={`px-3 py-1.5 text-sm rounded-xl border transition-all cursor-pointer ${
                            isActive
                              ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-sm'
                              : 'liquid-bubble-secondary text-zinc-300 border-white/10 hover:border-amber-400/30'
                          }`}
                        >
                          {PAGE_LABELS[page] || page}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {rolePages.map((page: string) => (
                      <span
                        key={page}
                        className="px-3 py-1 liquid-bubble-secondary border border-amber-400/30 text-amber-300 rounded-xl text-sm font-semibold"
                      >
                        {PAGE_LABELS[page] || page}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </div>
      <div className="flex flex-wrap gap-3 items-end pt-3 border-t border-white/10 relative z-10">
        <div className="flex-shrink-0">
          <label className="block text-sm font-medium text-zinc-300 mb-1.5">Новая роль</label>
          <input
            type="text"
            placeholder="Название"
            className="bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-2 text-sm text-white outline-none w-44 backdrop-blur-md"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_PAGES.map((page) => (
            <button
              key={page}
              onClick={() =>
                setNewRolePages((prev) => (prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]))
              }
              className={`px-3 py-1.5 text-sm rounded-xl border transition-all cursor-pointer ${
                newRolePages.includes(page)
                  ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-sm'
                  : 'liquid-bubble-secondary text-zinc-300 border-white/10 hover:border-amber-400/30'
              }`}
            >
              {PAGE_LABELS[page] || page}
            </button>
          ))}
        </div>
        <button
          onClick={saveRolePreset}
          disabled={!newRoleName.trim()}
          className="px-5 py-2.5 liquid-bubble-gold text-amber-950 border border-amber-300 text-sm rounded-xl font-bold disabled:opacity-50 cursor-pointer shadow-md"
        >
          Создать
        </button>
      </div>
    </div>

    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
          <Shield size={18} className="text-amber-400" /> Доступ по ID
        </h3>
      </div>
      <div className="flex flex-wrap gap-4 items-end relative z-10">
        <div className="flex-shrink-0">
          <label className="block text-sm font-medium text-zinc-300 mb-1.5">Telegram ID</label>
          <input
            type="text"
            placeholder="169262990"
            className="bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-2 text-sm text-white outline-none w-44 font-mono backdrop-blur-md"
            value={newAccessTgId}
            onChange={(e) => setNewAccessTgId(e.target.value)}
          />
        </div>
        <div className="flex-shrink-0">
          <label className="block text-sm font-medium text-zinc-300 mb-1.5">Роль</label>
          <select
            className="bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-2 text-sm text-white outline-none w-44 backdrop-blur-md"
            value={newAccessRole}
            onChange={(e) => {
              setNewAccessRole(e.target.value);
              applyRolePreset(e.target.value);
            }}
          >
            {rolePresets
              .filter((r: any) => !r.is_system)
              .map((r: any) => (
                <option key={r.id} value={r.name} className="bg-zinc-900 text-white">
                  {r.name}
                </option>
              ))}
            <option value="Телеграм" className="bg-zinc-900 text-white">
              Телеграм (по умолчанию)
            </option>
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_PAGES.map((page) => (
            <button
              key={page}
              onClick={() =>
                setNewAccessPages((prev) => (prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]))
              }
              className={`px-3 py-1.5 text-sm rounded-xl border transition-all cursor-pointer ${
                newAccessPages.includes(page)
                  ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-sm'
                  : 'liquid-bubble-secondary text-zinc-300 border-white/10 hover:border-amber-400/30'
              }`}
            >
              {PAGE_LABELS[page] || page}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newAccessSuperuser}
              onChange={(e) => setNewAccessSuperuser(e.target.checked)}
              className="rounded accent-amber-400"
            />
            <span>Суперюзер</span>
          </label>
        </div>
        <button
          onClick={() => saveAccessRecord()}
          disabled={!newAccessTgId.trim() || accessLoading}
          className="px-5 py-2.5 liquid-bubble-gold text-amber-950 font-bold rounded-xl border border-amber-300 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-md text-sm"
        >
          {accessLoading ? <Loader2 size={16} className="animate-spin text-amber-950" /> : <Save size={16} className="text-amber-950" />} Сохранить
        </button>
      </div>
    </div>

    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent flex items-center gap-2 mb-3">
          <Users size={18} className="text-amber-400" /> Пользователи из partner_profile
        </h3>
        <div className="relative mb-3">
          <input
            type="text"
            placeholder="Поиск по ID, имени, username..."
            className="w-full bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-3 py-2.5 pl-9 text-sm text-white outline-none backdrop-blur-md"
            value={partnerSearch}
            onChange={(e) => setPartnerSearch(e.target.value)}
          />
          <Search size={16} className="absolute left-3 top-3 text-zinc-400" />
        </div>
        <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar">
          {filteredPartnerProfiles.map((pp: any) => {
            const userAccess = accessRecords.find((a: any) => a.telegram_id === pp.telegram_id);
            const isExpanded = expandedUserId === pp.telegram_id;
            return (
              <div key={pp.id} className="rounded-xl border border-white/10 liquid-bubble-secondary overflow-hidden">
                <div
                  className="flex items-center gap-3 p-3 hover:bg-white/[0.04] cursor-pointer"
                  onClick={() => setExpandedUserId(isExpanded ? null : pp.telegram_id)}
                >
                  <div className="w-9 h-9 rounded-xl liquid-bubble-secondary border border-white/15 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {pp.photo_url ? <img src={pp.photo_url} alt="" className="w-full h-full object-cover" /> : <Users size={18} className="text-zinc-400" />}
                  </div>
                  <div className="flex-grow min-w-0">
                    <div className="text-sm font-bold text-zinc-100 truncate">
                      {pp.first_name} {pp.last_name}
                    </div>
                    <div className="text-sm text-zinc-400 truncate">
                      ID: {pp.telegram_id} {pp.username ? `| @${pp.username}` : ''} | {pp.rank}
                    </div>
                  </div>
                  {userAccess ? (
                    <span className="text-sm text-amber-300 font-semibold px-2.5 py-0.5 liquid-bubble-secondary border border-amber-400/30 rounded-lg">
                      {userAccess.role_name || 'Активен'}
                    </span>
                  ) : (
                    <span className="text-sm text-zinc-400">Телеграм</span>
                  )}
                  {isExpanded ? <ChevronUp size={16} className="text-zinc-400" /> : <ChevronDown size={16} className="text-zinc-400" />}
                </div>
                {isExpanded && (
                  <div className="p-4 liquid-bubble-plate border-t border-white/10 space-y-3 animate-fadeIn">
                    <div className="flex flex-wrap gap-3 items-center">
                      <label className="text-sm font-medium text-zinc-300">Роль:</label>
                      <select
                        className="bg-zinc-950/60 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-white outline-none"
                        value={editingUserAccess?.telegram_id === pp.telegram_id ? editingUserAccess.role_name : userAccess?.role_name || 'Телеграм'}
                        onChange={(e) => {
                          const preset = rolePresets.find((r: any) => r.name === e.target.value);
                          const presetPages = preset ? parseAllowedPages(preset.allowed_pages) : null;
                          const userPages = userAccess ? parseAllowedPages(userAccess.allowed_pages) : null;
                          setEditingUserAccess({
                            telegram_id: pp.telegram_id,
                            role_name: e.target.value,
                            allowed_pages: presetPages || userPages || ['home', 'profile'],
                            is_superuser: e.target.value === 'Суперюзер' || userAccess?.is_superuser || false,
                          });
                        }}
                      >
                        {rolePresets
                          .filter((r: any) => !r.is_system)
                          .map((r: any) => (
                            <option key={r.id} value={r.name} className="bg-zinc-900 text-white">
                              {r.name}
                            </option>
                          ))}
                        <option value="Телеграм" className="bg-zinc-900 text-white">
                          Телеграм
                        </option>
                      </select>
                      <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={
                            editingUserAccess?.telegram_id === pp.telegram_id
                              ? editingUserAccess.is_superuser
                              : userAccess?.is_superuser || false
                          }
                          onChange={(e) => {
                            const fallbackPages = editingUserAccess
                              ? parseAllowedPages(editingUserAccess.allowed_pages)
                              : userAccess
                              ? parseAllowedPages(userAccess.allowed_pages)
                              : ['home', 'profile'];
                            setEditingUserAccess({
                              telegram_id: pp.telegram_id,
                              role_name: editingUserAccess?.role_name || userAccess?.role_name || 'Телеграм',
                              allowed_pages: e.target.checked ? ALL_PAGES : fallbackPages,
                              is_superuser: e.target.checked,
                            });
                          }}
                          className="rounded accent-amber-400"
                        />
                        <span>Суперюзер</span>
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_PAGES.map((page) => {
                        const rawPages =
                          editingUserAccess?.telegram_id === pp.telegram_id
                            ? editingUserAccess.allowed_pages
                            : userAccess?.allowed_pages || ['home', 'profile'];
                        const currentPages = parseAllowedPages(rawPages);
                        const isActive = currentPages.includes(page);
                        return (
                          <button
                            key={page}
                            onClick={() => {
                              const newPages = isActive ? currentPages.filter((p: string) => p !== page) : [...currentPages, page];
                              setEditingUserAccess({
                                telegram_id: pp.telegram_id,
                                role_name: editingUserAccess?.role_name || userAccess?.role_name || 'Телеграм',
                                allowed_pages: newPages,
                                is_superuser: editingUserAccess?.is_superuser || userAccess?.is_superuser || false,
                              });
                            }}
                            className={`px-3 py-1.5 text-sm rounded-xl border transition-all cursor-pointer ${
                              isActive
                                ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-sm'
                                : 'liquid-bubble-secondary text-zinc-300 border-white/10 hover:border-amber-400/30'
                            }`}
                          >
                            {PAGE_LABELS[page] || page}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={async () => {
                          const data =
                            editingUserAccess?.telegram_id === pp.telegram_id
                              ? editingUserAccess
                              : {
                                  telegram_id: pp.telegram_id,
                                  role_name: userAccess?.role_name || 'Телеграм',
                                  allowed_pages: parseAllowedPages(userAccess?.allowed_pages || ['home', 'profile']),
                                  is_superuser: userAccess?.is_superuser || false,
                                };
                          await saveAccessRecord(data.telegram_id, parseAllowedPages(data.allowed_pages), data.is_superuser, data.role_name);
                          setEditingUserAccess(null);
                          setExpandedUserId(null);
                        }}
                        className="px-4 py-2 liquid-bubble-gold text-amber-950 text-sm font-bold rounded-xl border border-amber-300 flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <Save size={14} /> Сохранить
                      </button>
                      {userAccess && (
                        <button
                          onClick={async () => {
                            await deleteAccessRecord(userAccess.id);
                            setExpandedUserId(null);
                          }}
                          className="px-4 py-2 liquid-bubble-secondary text-zinc-300 hover:text-white border border-white/15 hover:border-amber-400/40 text-sm font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 size={14} /> Удалить доступ
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {filteredPartnerProfiles.length === 0 && <div className="text-center text-zinc-500 py-4 text-sm">Нет профилей</div>}
        </div>
      </div>
    </div>

    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-5 space-y-4 relative overflow-hidden backdrop-blur-md shadow-lg">
      <span className="liquid-bubble-glare" />
      <div className="relative z-10">
        <h3 className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent mb-3">
          Текущие правила доступа
        </h3>
        <div className="space-y-2">
          {accessRecords.map((rec: any) => {
            const pages = parseAllowedPages(rec.allowed_pages);
            return (
              <div key={rec.id} className="liquid-bubble-secondary rounded-xl border border-white/10 p-3.5 flex items-center gap-3 flex-wrap">
                <div className="flex-shrink-0">
                  <span className="text-sm font-bold text-zinc-400">ID:</span>
                  <span className="ml-1 text-sm font-mono text-zinc-100">{rec.telegram_id}</span>
                </div>
                {rec.role_name && (
                  <span className="px-3 py-1 liquid-bubble-secondary border border-amber-400/30 text-amber-300 rounded-xl text-sm font-semibold">
                    {rec.role_name}
                  </span>
                )}
                {rec.is_superuser && (
                  <span className="px-3 py-1 liquid-bubble-gold text-amber-950 border border-amber-300 rounded-xl text-sm font-bold">
                    Суперюзер
                  </span>
                )}
                <div className="flex-grow flex flex-wrap gap-1.5">
                  {pages.map((page: string) => (
                    <span key={page} className="px-2.5 py-0.5 liquid-bubble-secondary border border-white/15 text-zinc-200 rounded-lg text-sm font-medium">
                      {PAGE_LABELS[page] || page}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => deleteAccessRecord(rec.id)}
                  className="p-2 rounded-xl liquid-bubble-secondary border border-white/15 text-zinc-400 hover:text-white hover:border-amber-400/40 transition-colors cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
          {accessRecords.length === 0 && !accessLoading && (
            <div className="text-center text-zinc-500 py-8 text-sm italic">Нет записей о доступе. Добавьте первую запись выше.</div>
          )}
        </div>
      </div>
    </div>
  </div>
);

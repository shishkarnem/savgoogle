import React from 'react';
import {
  Sparkles, Send, RefreshCw, Clock, Users, Eye, Loader2,
  Bot, Sliders, Shield, FileText, Settings, X, Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { useMemeAutopilot } from './useMemeAutopilot';
import { AutopilotHudSection, AutopilotEditorTab, AutopilotHistoryTab } from './AutopilotPrimaryViews';
import { AutopilotQueueTab, AutopilotPromptsTab, AutopilotSettingsTab } from './AutopilotOperationsViews';

export const MemeAutopilotManager: React.FC = () => {
  const s = useMemeAutopilot();

  return (
    <div className="w-full space-y-6">
      <div className="rounded-2xl border border-amber-400/25 bg-zinc-950/70 backdrop-blur-2xl p-5 sm:p-7 shadow-2xl relative overflow-hidden">
        <RealisticSmokeBackdrop
          speed="slow"
          opacity={0.2}
          className="-top-3 -left-3 w-[calc(100%+24px)] h-[80px] pointer-events-none"
        />

        <div className="flex items-center justify-between gap-4 flex-wrap pb-5 border-b border-white/10 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Автопилот сатирических мемов и напоминаний
              </h2>
            </div>
            <p className="text-sm text-zinc-300 max-w-2xl leading-relaxed">
              Автоматическая генерация через бота ProTalk (функция 621) каждые 2 дня в 07:00 по Москве, моментальный тестовый
              предпросмотр администратору (ID: 169262990) и каскадная отправка в случайное рабочее время с 10:00 до 17:00 по
              Москве.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-white/5 border border-white/10">
              <span className="text-sm text-zinc-200 font-medium">Автопилот:</span>
              <Switch
                checked={s.config?.is_active === 1}
                onCheckedChange={s.handleToggleAutopilot}
                className="data-[state=checked]:bg-amber-400"
              />
              <span
                className={`text-sm font-semibold px-2.5 py-0.5 rounded-md ${
                  s.config?.is_active === 1 ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {s.config?.is_active === 1 ? 'Активен' : 'Пауза'}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={s.handleTriggerMorningCycle}
              disabled={s.isGenerating}
              className="text-sm bg-gradient-to-r from-amber-500/20 to-amber-400/10 hover:from-amber-500/30 hover:to-amber-400/20 text-amber-300 border-amber-400/40 gap-2 h-10 shadow-sm"
            >
              <RefreshCw className={`h-4 w-4 ${s.isGenerating ? 'animate-spin' : ''}`} />
              <span>Тест 07:00 (полный цикл)</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => s.handleSendTestEmail('both', 'shishkarnem@gmail.com')}
              disabled={s.isSendingTestEmail}
              className="text-sm bg-gradient-to-r from-amber-500/25 to-amber-400/15 hover:from-amber-500/35 hover:to-amber-400/25 text-amber-200 border border-amber-400/50 gap-2 h-10 px-4 shadow-md font-medium"
            >
              {s.isSendingTestEmail ? <Loader2 className="h-4 w-4 animate-spin text-amber-300" /> : <Mail className="h-4 w-4 text-amber-400" />}
              <span>{s.isSendingTestEmail ? 'Отправка...' : 'Тест Email (Клиенты + Партнеры)'}</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => s.setTestEmailDialogOpen(true)}
              disabled={s.isSendingTestEmail}
              className="text-sm bg-white/5 hover:bg-white/10 text-zinc-200 border-white/20 gap-1.5 h-10 px-3"
            >
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
              <span>Настроить...</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-5 text-sm relative z-10">
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Clock className="h-4 w-4 text-amber-400" />
              <span>Расписание генерации</span>
            </div>
            <div className="font-semibold text-zinc-100 text-sm">
              Раз в {s.config?.interval_days || 2} дня в {s.config?.generation_hour_msk || 7}:00 МСК
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Send className="h-4 w-4 text-amber-300" />
              <span>Окно отправки</span>
            </div>
            <div className="font-semibold text-zinc-100 text-sm">
              {s.config?.send_window_start_hour_msk || 10}:00 — {s.config?.send_window_end_hour_msk || 17}:00 МСК
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Shield className="h-4 w-4 text-amber-300" />
              <span>Админ для превью</span>
            </div>
            <div className="font-semibold text-amber-300 font-mono text-sm">
              ID: {s.config?.admin_telegram_id || '169262990'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Users className="h-4 w-4 text-amber-300" />
              <span>В очереди сегодня</span>
            </div>
            <div className="font-semibold text-zinc-100 text-sm">
              {s.queueItems.filter((i) => i.status === 'pending').length} получателей
            </div>
          </div>
        </div>
      </div>

      <AutopilotHudSection
        isSendingTestEmail={s.isSendingTestEmail}
        emailSendingStage={s.emailSendingStage}
        lastEmailTestResult={s.lastEmailTestResult}
        setLastEmailTestResult={s.setLastEmailTestResult}
        handleSendTestEmail={s.handleSendTestEmail}
        setPreviewHtmlToDisplay={s.setPreviewHtmlToDisplay}
        setEmailPreviewModalOpen={s.setEmailPreviewModalOpen}
        isGenerating={s.isGenerating}
        liveProgress={s.liveProgress}
        elapsedTimer={s.elapsedTimer}
        testResult={s.testResult}
        setTestResult={s.setTestResult}
        setSelectedPost={s.setSelectedPost}
        setActiveAudience={s.setActiveAudience}
        setCurrentTab={s.setCurrentTab}
        handleSendTestToAdmin={s.handleSendTestToAdmin}
        isSendingTest={s.isSendingTest}
      />

      {/* Mobile vertical bubble tabs */}
      <div className="sm:hidden flex flex-col gap-2 p-2 rounded-2xl bg-zinc-950/80 border border-white/15">
        {[
          { id: 'editor' as const, icon: Bot, label: 'Конструктор и предпросмотр' },
          { id: 'history' as const, icon: FileText, label: 'История постов', count: s.posts.length },
          { id: 'queue' as const, icon: Send, label: 'Очередь доставки', count: s.queueItems.length },
          { id: 'prompts' as const, icon: Sliders, label: 'Промпты нейросети' },
          { id: 'settings' as const, icon: Settings, label: 'Настройки рассылок (10:00-17:00)', domId: 'autopilot-settings-tab-btn-mobile' },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              id={t.domId}
              onClick={() => s.setCurrentTab(t.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                s.currentTab === t.id
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 shadow-md'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5 border border-white/10'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 text-amber-400 shrink-0" />
                <span>{t.label}</span>
              </div>
              {typeof t.count === 'number' && (
                <span className="text-sm px-2.5 py-0.5 rounded-full bg-white/10 text-amber-200 border border-white/10">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop flex-wrap tabs */}
      <div className="hidden sm:flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-zinc-950/80 border border-white/15">
        {[
          { id: 'editor' as const, icon: Bot, label: 'Конструктор и предпросмотр' },
          { id: 'history' as const, icon: FileText, label: `История постов (${s.posts.length})` },
          { id: 'queue' as const, icon: Send, label: `Очередь доставки (${s.queueItems.length})` },
          { id: 'prompts' as const, icon: Sliders, label: 'Промпты нейросети' },
          { id: 'settings' as const, icon: Settings, label: 'Настройки рассылок (10:00-17:00)', domId: 'autopilot-settings-tab-btn' },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              id={t.domId}
              onClick={() => s.setCurrentTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                s.currentTab === t.id
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 shadow-md'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="h-4 w-4 text-amber-400" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {s.currentTab === 'editor' && (
        <AutopilotEditorTab
          activeAudience={s.activeAudience}
          setActiveAudience={s.setActiveAudience}
          selectedPost={s.selectedPost}
          setSelectedPost={s.setSelectedPost}
          customPrompt={s.customPrompt}
          setCustomPrompt={s.setCustomPrompt}
          isGenerating={s.isGenerating}
          isRegeneratingImage={s.isRegeneratingImage}
          isSendingTest={s.isSendingTest}
          isSendingTestEmail={s.isSendingTestEmail}
          isScheduling={s.isScheduling}
          handleGeneratePost={s.handleGeneratePost}
          openEditModal={s.openEditModal}
          handleRegenerateImage={s.handleRegenerateImage}
          handleSendTestToAdmin={s.handleSendTestToAdmin}
          setTestEmailDialogOpen={s.setTestEmailDialogOpen}
          handleScheduleCascade={s.handleScheduleCascade}
        />
      )}

      {s.currentTab === 'history' && (
        <AutopilotHistoryTab
          posts={s.posts}
          selectedPost={s.selectedPost}
          activeAudience={s.activeAudience}
          isGenerating={s.isGenerating}
          handleGeneratePost={s.handleGeneratePost}
          setSelectedPost={s.setSelectedPost}
          setCurrentTab={s.setCurrentTab}
          handleDeletePost={s.handleDeletePost}
          openCreateModal={() => {
            s.setCreateAudience(s.activeAudience);
            s.setCreateTitle('');
            s.setCreateSubtitle('');
            s.setCreateText('');
            s.setCreateImageUrl('');
            s.setCreateImagePrompt('');
            s.setCreateDialogOpen(true);
          }}
        />
      )}

      {s.currentTab === 'queue' && (
        <AutopilotQueueTab
          queueAudience={s.queueAudience}
          setQueueAudience={s.setQueueAudience}
          queueStatusFilter={s.queueStatusFilter}
          setQueueStatusFilter={s.setQueueStatusFilter}
          queueChannelFilter={s.queueChannelFilter}
          setQueueChannelFilter={s.setQueueChannelFilter}
          audienceCounts={s.audienceCounts}
          queueStats={s.queueStats}
          queueItems={s.queueItems}
          isReschedulingQueue={s.isReschedulingQueue}
          isProcessingQueue={s.isProcessingQueue}
          handleRescheduleAll={s.handleRescheduleAll}
          handleProcessQueueNow={s.handleProcessQueueNow}
          handleOpenEditQueueModal={s.handleOpenEditQueueModal}
          handleDeleteQueueItem={s.handleDeleteQueueItem}
          handleDisableRecipient={s.handleDisableRecipient}
        />
      )}

      {s.currentTab === 'prompts' && (
        <AutopilotPromptsTab prompts={s.prompts} refetchPrompts={s.refetchPrompts} toast={s.toast} />
      )}

      {s.currentTab === 'settings' && (
        <AutopilotSettingsTab
          config={s.config}
          posts={s.posts}
          adminIdInput={s.adminIdInput}
          setAdminIdInput={s.setAdminIdInput}
          windowStartHour={s.windowStartHour}
          setWindowStartHour={s.setWindowStartHour}
          windowEndHour={s.windowEndHour}
          setWindowEndHour={s.setWindowEndHour}
          genHour={s.genHour}
          setGenHour={s.setGenHour}
          intervalDays={s.intervalDays}
          setIntervalDays={s.setIntervalDays}
          configSaveStatus={s.configSaveStatus}
          lastSavedAt={s.lastSavedAt}
          isPausingNight={s.isPausingNight}
          isClearingQueue={s.isClearingQueue}
          handleToggleAutopilot={s.handleToggleAutopilot}
          handlePauseNightQueue={s.handlePauseNightQueue}
          handleClearPendingQueue={s.handleClearPendingQueue}
          handleSaveSettings={s.handleSaveSettings}
          triggerRealtimeConfigSave={s.triggerRealtimeConfigSave}
          toast={s.toast}
        />
      )}

      {/* Edit Post Modal */}
      <Dialog open={s.editDialogOpen} onOpenChange={s.setEditDialogOpen}>
        <DialogContent className="max-w-2xl bg-zinc-950/90 backdrop-blur-3xl border border-white/20 text-zinc-100 shadow-2xl rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-3 border-b border-white/10">
            <DialogTitle className="text-lg font-bold text-amber-300">Редактирование панчлайнов и текста мема</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Заголовок-панчлайн 1 (H1)</Label>
              <Input
                value={s.editTitle}
                onChange={(e) => s.setEditTitle(e.target.value)}
                placeholder="Остроумный емкий заголовок-хук..."
                className="bg-zinc-900 border-white/15 text-sm h-10 rounded-xl text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Подзаголовок-панчлайн 2 (H2)</Label>
              <Input
                value={s.editSubtitle}
                onChange={(e) => s.setEditSubtitle(e.target.value)}
                placeholder="Ироничный вывод или контраст..."
                className="bg-zinc-900 border-white/15 text-sm h-10 rounded-xl text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Основной текст мема (Rich Markdown)</Label>
              <Textarea
                value={s.editText}
                onChange={(e) => s.setEditText(e.target.value)}
                rows={8}
                className="bg-zinc-900 border-white/15 text-sm rounded-xl resize-none leading-relaxed text-zinc-100"
              />
            </div>
          </div>
          <DialogFooter className="pt-3 border-t border-white/10 gap-2">
            <Button variant="outline" onClick={() => s.setEditDialogOpen(false)} className="rounded-xl border-white/15 text-sm">
              Отмена
            </Button>
            <Button onClick={s.handleSaveEdit} className="rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-sm font-medium">
              Сохранить изменения
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Manual Post Modal */}
      <Dialog open={s.createDialogOpen} onOpenChange={s.setCreateDialogOpen}>
        <DialogContent className="max-w-2xl bg-zinc-950/90 backdrop-blur-3xl border border-white/20 text-zinc-100 shadow-2xl rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-3 border-b border-white/10">
            <DialogTitle className="text-lg font-bold text-amber-300">Создать пост вручную</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Целевая аудитория</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => s.setCreateAudience('clients')}
                  className={`flex-1 h-10 rounded-xl text-sm ${
                    s.createAudience === 'clients' ? 'bg-amber-400/20 text-amber-300 border-amber-400/50' : 'bg-white/5 border-white/10 text-zinc-400'
                  }`}
                >
                  Клиенты (@SAV_AI_Sales_Bot)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => s.setCreateAudience('partners')}
                  className={`flex-1 h-10 rounded-xl text-sm ${
                    s.createAudience === 'partners' ? 'bg-amber-400/20 text-amber-300 border-amber-400/50' : 'bg-white/5 border-white/10 text-zinc-400'
                  }`}
                >
                  Партнеры (@SAVPartnerBot)
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm text-zinc-300">Заголовок-панчлайн 1 (H1)</Label>
                <Input
                  value={s.createTitle}
                  onChange={(e) => s.setCreateTitle(e.target.value)}
                  placeholder="Заголовок мема..."
                  className="bg-zinc-900 border-white/15 text-sm h-10 rounded-xl text-zinc-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm text-zinc-300">Подзаголовок-панчлайн 2 (H2)</Label>
                <Input
                  value={s.createSubtitle}
                  onChange={(e) => s.setCreateSubtitle(e.target.value)}
                  placeholder="Подзаголовок мема..."
                  className="bg-zinc-900 border-white/15 text-sm h-10 rounded-xl text-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Текст мема (Rich Markdown)</Label>
              <Textarea
                value={s.createText}
                onChange={(e) => s.setCreateText(e.target.value)}
                rows={7}
                placeholder="Сатирический текст мема без капслока..."
                className="bg-zinc-900 border-white/15 text-sm rounded-xl resize-none leading-relaxed text-zinc-100"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300">Ссылка на картинку 16:9 (необязательно)</Label>
              <Input
                value={s.createImageUrl}
                onChange={(e) => s.setCreateImageUrl(e.target.value)}
                placeholder="https://file.pro-talk.ru/tgf/..."
                className="bg-zinc-900 border-white/15 text-sm h-10 rounded-xl text-zinc-100 font-mono"
              />
            </div>
          </div>
          <DialogFooter className="pt-3 border-t border-white/10 gap-2">
            <Button variant="outline" onClick={() => s.setCreateDialogOpen(false)} className="rounded-xl border-white/15 text-sm">
              Отмена
            </Button>
            <Button
              onClick={s.handleCreatePostManual}
              disabled={s.isCreatingPost}
              className="rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-sm font-medium"
            >
              {s.isCreatingPost ? 'Создание...' : 'Создать пост'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Email Modal */}
      {s.testEmailDialogOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget && !s.isSendingTestEmail) s.setTestEmailDialogOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-amber-400/40 bg-zinc-950/95 backdrop-blur-3xl p-5 sm:p-6 text-zinc-100 shadow-[0_20px_70px_rgba(0,0,0,0.85)] overflow-hidden m-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <RealisticSmokeBackdrop speed="slow" opacity={0.2} className="-top-3 -left-3 w-[calc(100%+24px)] h-[80px] pointer-events-none" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10 relative z-10">
              <div className="text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
                <Mail className="h-5 w-5 text-amber-400" />
                <span>Тестирование рассылки на Email (SMTP)</span>
              </div>
              <button
                type="button"
                onClick={() => s.setTestEmailDialogOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 pt-3 relative z-10">
              <div className="space-y-2">
                <Label className="text-sm text-zinc-300 font-medium">Адрес электронной почты</Label>
                <Input
                  type="email"
                  value={s.testEmailInput}
                  onChange={(e) => s.setTestEmailInput(e.target.value)}
                  placeholder="shishkarnem@gmail.com"
                  className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl text-zinc-100 font-mono"
                />
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-sm text-zinc-400">Быстрый выбор:</span>
                  {['shishkarnem@gmail.com', 'rentropexpert@gmail.com'].map((email) => (
                    <button
                      key={email}
                      type="button"
                      onClick={() => s.setTestEmailInput(email)}
                      className="text-sm px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-amber-300 transition-all font-mono"
                    >
                      {email}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm text-zinc-300 font-medium">Какую аудиторию протестировать?</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'both' as const, title: 'Оба поста', sub: 'Клиенты + Партнеры' },
                    { id: 'clients' as const, title: 'Клиенты', sub: 'Кнопка «Хочу ИИ-бизнес»' },
                    { id: 'partners' as const, title: 'Партнеры', sub: 'Кнопка «ИИ-Партнер»' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => s.setTestEmailAudience(opt.id)}
                      className={`p-2.5 rounded-xl border text-sm font-medium text-left transition-all ${
                        s.testEmailAudience === opt.id
                          ? 'bg-amber-400/20 border-amber-400/50 text-amber-200 shadow-md'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
                      }`}
                    >
                      <div className="font-semibold">{opt.title}</div>
                      <div className="text-sm text-zinc-400 mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-end gap-2 relative z-10">
              <Button variant="outline" onClick={() => s.setTestEmailDialogOpen(false)} disabled={s.isSendingTestEmail} className="rounded-xl border-white/15 text-sm">
                Отмена
              </Button>
              <Button
                onClick={() => s.handleSendTestEmail()}
                disabled={s.isSendingTestEmail}
                className="rounded-xl bg-gradient-to-r from-amber-500/30 to-amber-400/20 hover:from-amber-500/40 hover:to-amber-400/30 text-amber-200 border border-amber-400/50 text-sm font-medium gap-2 shadow-lg shadow-amber-500/10"
              >
                {s.isSendingTestEmail ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Отправка через SMTP...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Отправить тестовое письмо</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Email Live Preview Modal */}
      <Dialog open={s.emailPreviewModalOpen} onOpenChange={s.setEmailPreviewModalOpen}>
        <DialogContent className="max-w-3xl bg-zinc-950/95 backdrop-blur-3xl border border-amber-400/35 text-zinc-100 shadow-2xl rounded-2xl p-5 sm:p-6 max-h-[90vh] flex flex-col">
          <DialogHeader className="pb-3 border-b border-white/10">
            <DialogTitle className="text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent flex items-center gap-2">
              <Eye className="h-5 w-5 text-amber-400" />
              <span>Предпросмотр шоколадного стимпанк-письма</span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto my-3 rounded-xl border border-white/15 bg-black/60 p-2">
            {s.previewHtmlToDisplay ? (
              <iframe title="Email Preview" srcDoc={s.previewHtmlToDisplay} className="w-full min-h-[580px] rounded-lg border-0 bg-transparent" sandbox="allow-same-origin" />
            ) : (
              <div className="p-8 text-center text-zinc-400 text-sm">Нет данных для предпросмотра</div>
            )}
          </div>
          <DialogFooter className="pt-3 border-t border-white/10">
            <Button variant="outline" onClick={() => s.setEmailPreviewModalOpen(false)} className="rounded-xl border-white/15 text-sm">
              Закрыть предпросмотр
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Queue Date Modal */}
      <Dialog open={s.editQueueDialogOpen} onOpenChange={s.setEditQueueDialogOpen}>
        <DialogContent className="max-w-md bg-zinc-950/90 backdrop-blur-3xl border border-white/20 text-zinc-100 shadow-2xl rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-3 border-b border-white/10">
            <DialogTitle className="text-lg font-bold text-amber-300">Изменить дату напоминания</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-3">
            {s.editQueueItem && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-1 text-sm">
                <div className="text-zinc-400">
                  Получатель: <span className="text-zinc-100 font-medium">{s.editQueueItem.recipient_name}</span>
                </div>
                <div className="text-zinc-400 font-mono text-sm">
                  Telegram ID: <span className="text-amber-300">{s.editQueueItem.telegram_id}</span>
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-sm text-zinc-300 font-medium">Новая дата и время отправки (МСК)</Label>
              <Input
                type="datetime-local"
                value={s.editQueueTime}
                onChange={(e) => s.setEditQueueTime(e.target.value)}
                className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl text-zinc-100 font-mono"
              />
              <p className="text-sm text-zinc-400">Случайная отправка происходит в рамках дневного окна 10:00-17:00 по Москве.</p>
            </div>
          </div>
          <DialogFooter className="pt-3 border-t border-white/10 gap-2">
            <Button variant="outline" onClick={() => s.setEditQueueDialogOpen(false)} className="rounded-xl border-white/15 text-sm">
              Отмена
            </Button>
            <Button
              onClick={s.handleSaveQueueDate}
              disabled={s.isUpdatingQueue}
              className="rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-sm font-medium"
            >
              {s.isUpdatingQueue ? 'Сохранение...' : 'Обновить дату'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MemeAutopilotManager;

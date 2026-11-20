import React from 'react';
import {
  Sparkles, Send, RefreshCw, Clock, Eye, Loader2,
  Image as ImageIcon, CheckCircle2, AlertCircle, Edit3,
  FileText, Trash2, X, Plus, Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import {
  MemePost,
  EmailTestResult,
  AutopilotLiveProgress,
  extractHooksForDisplay,
} from './autopilotTypes';

interface AutopilotHudProps {
  isSendingTestEmail: boolean;
  emailSendingStage: string;
  lastEmailTestResult: EmailTestResult | null;
  setLastEmailTestResult: (val: EmailTestResult | null) => void;
  handleSendTestEmail: (overrideAudience?: 'both' | 'clients' | 'partners', overrideEmail?: string) => void;
  setPreviewHtmlToDisplay: (html: string) => void;
  setEmailPreviewModalOpen: (open: boolean) => void;
  isGenerating: boolean;
  liveProgress?: AutopilotLiveProgress;
  elapsedTimer: number;
  testResult: { clientPost?: MemePost; partnerPost?: MemePost } | null;
  setTestResult: (val: { clientPost?: MemePost; partnerPost?: MemePost } | null) => void;
  setSelectedPost: (post: MemePost | null) => void;
  setActiveAudience: (audience: 'clients' | 'partners') => void;
  setCurrentTab: (tab: 'editor' | 'history' | 'queue' | 'prompts' | 'settings') => void;
  handleSendTestToAdmin: (overridePostId?: string) => void;
  isSendingTest: boolean;
}

export const AutopilotHudSection: React.FC<AutopilotHudProps> = ({
  isSendingTestEmail,
  emailSendingStage,
  lastEmailTestResult,
  setLastEmailTestResult,
  handleSendTestEmail,
  setPreviewHtmlToDisplay,
  setEmailPreviewModalOpen,
  isGenerating,
  liveProgress,
  elapsedTimer,
  testResult,
  setTestResult,
  setSelectedPost,
  setActiveAudience,
  setCurrentTab,
  handleSendTestToAdmin,
  isSendingTest,
}) => (
  <>
    {(isSendingTestEmail || lastEmailTestResult) && (
      <div
        id="autopilot-email-test-card"
        className="rounded-2xl border border-amber-400/40 bg-zinc-950/90 backdrop-blur-2xl p-5 sm:p-6 shadow-2xl relative overflow-hidden space-y-4 animate-in fade-in duration-300"
      >
        <RealisticSmokeBackdrop
          speed="slow"
          opacity={0.25}
          className="-top-3 -left-3 w-[calc(100%+24px)] h-[90px] pointer-events-none"
        />

        <div className="absolute top-3 left-3 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-900 border border-amber-900/60 shadow-inner" />
        <div className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-900 border border-amber-900/60 shadow-inner" />

        <div className="flex items-center justify-between gap-3 flex-wrap relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
              {isSendingTestEmail ? (
                <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
              ) : lastEmailTestResult?.success ? (
                <CheckCircle2 className="h-5 w-5 text-amber-300" />
              ) : (
                <AlertCircle className="h-5 w-5 text-amber-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                  {isSendingTestEmail
                    ? 'Выполняется тестирование рассылки на Email (SMTP:465)'
                    : lastEmailTestResult?.success
                    ? 'Тестовые письма на Email успешно отправлены'
                    : 'Ошибка отправки тестового письма'}
                </h3>
                <Badge variant="outline" className="border-amber-400/40 text-amber-300 bg-amber-400/10 text-sm">
                  {lastEmailTestResult?.audience === 'both'
                    ? 'Клиенты + Партнеры'
                    : lastEmailTestResult?.audience === 'partners'
                    ? 'Партнеры'
                    : 'Клиенты'}
                </Badge>
              </div>
              <p className="text-sm text-zinc-300 mt-0.5">
                {isSendingTestEmail
                  ? emailSendingStage || 'Отправка через защищенный почтовый шлюз mail.hosting.reg.ru:465...'
                  : lastEmailTestResult?.message || 'Письма переданы почтовому шлюзу'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                handleSendTestEmail(
                  (lastEmailTestResult?.audience as any) || 'both',
                  lastEmailTestResult?.targetEmail || 'shishkarnem@gmail.com'
                )
              }
              disabled={isSendingTestEmail}
              className="bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/35 text-sm h-9 gap-1.5 font-medium"
            >
              <RefreshCw className={`h-4 w-4 ${isSendingTestEmail ? 'animate-spin' : ''}`} />
              <span>Отправить повторно</span>
            </Button>

            {!isSendingTestEmail && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLastEmailTestResult(null)}
                className="text-zinc-400 hover:text-white h-9 w-9 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {!isSendingTestEmail && lastEmailTestResult?.success && (
          <div className="space-y-3 relative z-10">
            <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-zinc-400">Получатель: </span>
                  <span className="text-amber-300 font-mono font-medium">{lastEmailTestResult.targetEmail}</span>
                </div>
                <div>
                  <span className="text-zinc-400">Статус SMTP: </span>
                  <span className="text-zinc-200 font-medium">250 OK (Принято к доставке)</span>
                </div>
                <div>
                  <span className="text-zinc-400">Время отправки: </span>
                  <span className="text-zinc-200 font-mono">{lastEmailTestResult.sentAt}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(lastEmailTestResult.clientHtmlPreview ||
                lastEmailTestResult.audience === 'both' ||
                lastEmailTestResult.audience === 'clients') && (
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/30 text-amber-300 font-semibold">
                      👔 Письмо для Клиентов (кнопка «Хочу ИИ-бизнес»)
                    </span>
                    <span className="text-sm font-mono text-zinc-400">SMTP 250 OK</span>
                  </div>
                  <div className="text-sm font-medium text-zinc-200 line-clamp-1">
                    {lastEmailTestResult.clientPostTitle || 'Мем для клиентов SAV AI'}
                  </div>
                  {lastEmailTestResult.clientMessageId && (
                    <div className="text-sm font-mono text-zinc-400 truncate">
                      ID: <span className="text-zinc-300">{lastEmailTestResult.clientMessageId}</span>
                    </div>
                  )}
                  {lastEmailTestResult.clientHtmlPreview && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPreviewHtmlToDisplay(lastEmailTestResult.clientHtmlPreview || '');
                        setEmailPreviewModalOpen(true);
                      }}
                      className="w-full bg-white/10 hover:bg-white/15 text-zinc-100 border border-white/20 text-sm h-8 gap-1.5 mt-1 font-medium"
                    >
                      <Eye className="h-3.5 w-3.5 text-amber-300" />
                      <span>Предпросмотр письма Клиентам</span>
                    </Button>
                  )}
                </div>
              )}

              {(lastEmailTestResult.partnerHtmlPreview ||
                lastEmailTestResult.audience === 'both' ||
                lastEmailTestResult.audience === 'partners') && (
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/30 text-amber-300 font-semibold">
                      💼 Письмо для Партнеров (кнопка «✨ Твой ИИ-Партнер»)
                    </span>
                    <span className="text-sm font-mono text-zinc-400">SMTP 250 OK</span>
                  </div>
                  <div className="text-sm font-medium text-zinc-200 line-clamp-1">
                    {lastEmailTestResult.partnerPostTitle || 'Мем для партнеров SAV AI'}
                  </div>
                  {lastEmailTestResult.partnerMessageId && (
                    <div className="text-sm font-mono text-zinc-400 truncate">
                      ID: <span className="text-zinc-300">{lastEmailTestResult.partnerMessageId}</span>
                    </div>
                  )}
                  {lastEmailTestResult.partnerHtmlPreview && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPreviewHtmlToDisplay(lastEmailTestResult.partnerHtmlPreview || '');
                        setEmailPreviewModalOpen(true);
                      }}
                      className="w-full bg-white/10 hover:bg-white/15 text-zinc-100 border border-white/20 text-sm h-8 gap-1.5 mt-1 font-medium"
                    >
                      <Eye className="h-3.5 w-3.5 text-amber-300" />
                      <span>Предпросмотр письма Партнерам</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="absolute bottom-3 left-3 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-900 border border-amber-900/60 shadow-inner" />
        <div className="absolute bottom-3 right-3 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-900 border border-amber-900/60 shadow-inner" />
      </div>
    )}

    {(isGenerating || liveProgress?.isActive) && (
      <div
        id="autopilot-live-progress-card"
        className="rounded-2xl border border-amber-400/40 bg-zinc-950/90 backdrop-blur-2xl p-5 sm:p-6 shadow-2xl relative overflow-hidden space-y-4 animate-in fade-in duration-300"
      >
        <RealisticSmokeBackdrop
          speed="slow"
          opacity={0.25}
          className="-top-3 -left-3 w-[calc(100%+24px)] h-[90px] pointer-events-none"
        />

        <div className="flex items-center justify-between gap-3 flex-wrap relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
              <RefreshCw className="h-5 w-5 animate-spin" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Выполняется автосоздание сатирического бизнес-мема
              </h3>
              <p className="text-sm text-zinc-300">
                {liveProgress?.detail || 'Инициализация запроса и единого JSON сценария...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm font-mono text-amber-300 bg-amber-400/10 border border-amber-400/30 px-3 py-1 rounded-xl">
              Время: {elapsedTimer}с
            </span>
            <span className="text-sm font-semibold text-white bg-white/10 px-3 py-1 rounded-xl border border-white/15">
              {liveProgress?.percent || 30}%
            </span>
          </div>
        </div>

        <div className="w-full bg-zinc-900/90 h-3 rounded-full overflow-hidden border border-white/10 relative z-10">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-200 transition-all duration-500 shadow-lg shadow-amber-400/30"
            style={{
              width: `${Math.max(15, liveProgress?.percent || (elapsedTimer > 0 ? Math.min(90, elapsedTimer * 4) : 25))}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 relative z-10 text-sm">
          <div
            className={`p-3 rounded-xl border transition-all ${
              (liveProgress?.step || 1) >= 1
                ? 'border-amber-400/50 bg-amber-400/10 text-amber-200 font-semibold shadow-sm'
                : 'border-white/10 bg-white/[0.02] text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>1. Текст и промпт мема</span>
            </div>
            <p className="text-sm text-zinc-300 font-normal">Единый JSON: хуки H1/H2, сатира, без дублей</p>
          </div>

          <div
            className={`p-3 rounded-xl border transition-all ${
              (liveProgress?.step || 1) >= 2
                ? 'border-amber-400/50 bg-amber-400/10 text-amber-200 font-semibold shadow-sm'
                : 'border-white/10 bg-white/[0.02] text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <ImageIcon className="h-4 w-4 text-amber-400" />
              <span>2. Функция 621 (16:9)</span>
            </div>
            <p className="text-sm text-zinc-300 font-normal">Стимпанк робот в гоглах (1 раз, без бота)</p>
          </div>

          <div
            className={`p-3 rounded-xl border transition-all ${
              (liveProgress?.step || 1) >= 3
                ? 'border-amber-400/50 bg-amber-400/10 text-amber-200 font-semibold shadow-sm'
                : 'border-white/10 bg-white/[0.02] text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
              <span>3. Запись в базу BD ProTalk</span>
            </div>
            <p className="text-sm text-zinc-300 font-normal">Фиксация таблицы meme_posts, тест на 169262990</p>
          </div>
        </div>
      </div>
    )}

    {testResult && !isGenerating && (
      <div
        id="autopilot-test-result-hub"
        className="rounded-2xl border border-amber-400/40 bg-zinc-950/90 backdrop-blur-2xl p-5 sm:p-6 shadow-2xl relative overflow-hidden space-y-5 animate-in fade-in duration-300"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl border border-amber-400/40 bg-amber-400/20 text-amber-300">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Результат тестовой генерации мемов
              </h3>
              <p className="text-sm text-zinc-300">
                Посты сгенерированы в едином JSON запросе, иллюстрации 16:9 созданы через функцию 621 ровно 1 раз и
                зафиксированы в базе данных.
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setTestResult(null)} className="text-zinc-400 hover:text-white text-sm">
            <X className="h-4 w-4 mr-1" />
            <span>Скрыть результат</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(['clients', 'partners'] as const).map((aud) => {
            const p = aud === 'clients' ? testResult.clientPost : testResult.partnerPost;
            if (!p) return null;
            return (
              <div
                key={aud}
                className="rounded-2xl border border-white/15 bg-zinc-900/80 p-4 space-y-3.5 flex flex-col justify-between shadow-xl"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-lg border border-amber-400/40 bg-amber-400/15 text-amber-300 text-sm font-semibold">
                      {aud === 'clients' ? '🎯 Аудитория: Клиенты (@SAV_AI_Sales_Bot)' : '💼 Аудитория: Партнеры (@SAVPartnerBot)'}
                    </span>
                    <span className="text-sm text-zinc-400 font-mono">16:9 ф. 621</span>
                  </div>

                  {p.image_url && (
                    <div className="rounded-xl overflow-hidden aspect-video border border-white/10 relative group shadow-md">
                      <img src={p.image_url} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/70 text-sm font-mono text-amber-300 border border-amber-400/30">
                        Функция 621
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 className="text-base font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-100 bg-clip-text text-transparent">
                      {p.title}
                    </h4>
                    <p className="text-sm text-zinc-300 mt-2 line-clamp-4 leading-relaxed whitespace-pre-line">{p.text_rich}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center gap-2.5">
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedPost(p);
                      setActiveAudience(aud);
                      setCurrentTab('editor');
                    }}
                    className="flex-1 bg-white/10 hover:bg-white/20 text-white text-sm border border-white/15 h-9"
                  >
                    <Edit3 className="h-4 w-4 mr-1.5 text-amber-400" />
                    <span>В редактор</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleSendTestToAdmin(p.id)}
                    disabled={isSendingTest}
                    className="flex-1 bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 text-sm border border-amber-400/40 h-9 font-medium"
                  >
                    <Send className="h-4 w-4 mr-1.5" />
                    <span>Тест админу</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    )}
  </>
);

interface AutopilotEditorTabProps {
  activeAudience: 'clients' | 'partners';
  setActiveAudience: (audience: 'clients' | 'partners') => void;
  selectedPost: MemePost | null;
  setSelectedPost: (post: MemePost | null) => void;
  customPrompt: string;
  setCustomPrompt: (val: string) => void;
  isGenerating: boolean;
  isRegeneratingImage: boolean;
  isSendingTest: boolean;
  isSendingTestEmail: boolean;
  isScheduling: boolean;
  handleGeneratePost: () => void;
  openEditModal: () => void;
  handleRegenerateImage: () => void;
  handleSendTestToAdmin: () => void;
  setTestEmailDialogOpen: (open: boolean) => void;
  handleScheduleCascade: () => void;
}

export const AutopilotEditorTab: React.FC<AutopilotEditorTabProps> = ({
  activeAudience,
  setActiveAudience,
  selectedPost,
  setSelectedPost,
  customPrompt,
  setCustomPrompt,
  isGenerating,
  isRegeneratingImage,
  isSendingTest,
  isSendingTestEmail,
  isScheduling,
  handleGeneratePost,
  openEditModal,
  handleRegenerateImage,
  handleSendTestToAdmin,
  setTestEmailDialogOpen,
  handleScheduleCascade,
}) => {
  const hooksDisplay = extractHooksForDisplay(selectedPost, activeAudience);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap bg-zinc-950/70 p-4 rounded-2xl border border-white/10">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-sm text-zinc-300 font-medium">Аудитория:</span>
          <button
            onClick={() => {
              setActiveAudience('clients');
              setSelectedPost(null);
            }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${
              activeAudience === 'clients'
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-md'
                : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            Клиенты (Бот @SAV_AI_Sales_Bot)
          </button>
          <button
            onClick={() => {
              setActiveAudience('partners');
              setSelectedPost(null);
            }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${
              activeAudience === 'partners'
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-md'
                : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            Партнеры (Бот @SAVPartnerBot)
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] max-w-md">
          <Input
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Специфическая тема мема (опционально)..."
            className="bg-zinc-900/80 border-white/15 text-sm h-10 rounded-xl text-zinc-100"
          />
          <Button
            onClick={handleGeneratePost}
            disabled={isGenerating}
            className="bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-sm h-10 px-4 gap-2 shrink-0 font-medium"
          >
            <Sparkles className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{isGenerating ? 'Генерация...' : 'Сгенерировать'}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-base text-zinc-100">Управление текущим постом</h3>
              <Badge variant="outline" className="border-amber-400/40 text-amber-300 bg-amber-400/10 text-sm py-0.5 px-2.5">
                {selectedPost?.status === 'scheduled' ? 'В очереди' : selectedPost?.status === 'sent' ? 'Отправлен' : 'Черновик'}
              </Badge>
            </div>

            {selectedPost ? (
              <div className="space-y-4">
                <div>
                  <Label className="text-sm text-zinc-400">Заголовок темы (H1)</Label>
                  <div className="text-sm font-semibold text-zinc-200 mt-1">{hooksDisplay.h1}</div>
                </div>

                <div>
                  <Label className="text-sm text-zinc-400">Подзаголовок темы (H2)</Label>
                  <div className="text-sm font-medium text-zinc-300 mt-1">{hooksDisplay.h2}</div>
                </div>

                <div>
                  <Label className="text-sm text-zinc-400">Промпт стимпанк-робота (функция 621)</Label>
                  <p
                    className="text-sm text-zinc-300 italic bg-white/[0.02] p-3 rounded-xl border border-white/5 line-clamp-3 mt-1"
                    title={selectedPost.image_prompt || ''}
                  >
                    {selectedPost.image_prompt || 'Стимпанк робот в гоглах из медного металла...'}
                  </p>
                </div>

                <div className="pt-2 flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={openEditModal}
                      className="text-sm h-10 bg-white/5 hover:bg-white/10 border-white/15 text-zinc-200 gap-2 font-medium"
                    >
                      <Edit3 className="h-4 w-4 text-amber-400" />
                      <span>Правка текста</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRegenerateImage}
                      disabled={isRegeneratingImage}
                      className="text-sm h-10 bg-white/5 hover:bg-white/10 border-white/15 text-zinc-200 gap-2 font-medium"
                    >
                      <ImageIcon className={`h-4 w-4 text-amber-400 ${isRegeneratingImage ? 'animate-pulse' : ''}`} />
                      <span>{isRegeneratingImage ? 'Рисуем...' : 'Перерисовать 621'}</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Button
                      size="sm"
                      onClick={() => handleSendTestToAdmin()}
                      disabled={isSendingTest}
                      className="w-full text-sm bg-gradient-to-r from-amber-500/25 to-amber-400/15 hover:from-amber-500/35 hover:to-amber-400/25 text-amber-200 border border-amber-400/40 gap-2 h-11 shadow-lg font-medium"
                    >
                      <Send className="h-4 w-4 text-amber-400" />
                      <span>{isSendingTest ? 'Отправка...' : 'Тест в Telegram (169262990)'}</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setTestEmailDialogOpen(true)}
                      disabled={isSendingTestEmail}
                      className="w-full text-sm bg-white/5 hover:bg-white/10 text-zinc-100 border border-white/20 gap-2 h-11 font-medium"
                    >
                      <Mail className="h-4 w-4 text-amber-400" />
                      <span>{isSendingTestEmail ? 'Отправка...' : 'Тест на Email (SMTP)'}</span>
                    </Button>
                  </div>

                  <Button
                    size="sm"
                    onClick={handleScheduleCascade}
                    disabled={isScheduling}
                    className="w-full text-sm bg-white/10 hover:bg-white/15 text-zinc-100 border border-white/20 gap-2 h-11 font-medium"
                  >
                    <Clock className="h-4 w-4 text-amber-400" />
                    <span>{isScheduling ? 'Планирование...' : 'Запланировать каскад (10:00-17:00)'}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-zinc-400">
                <p>Нет выбранного поста.</p>
                <p className="text-sm text-zinc-500 mt-1">Нажмите кнопку «Сгенерировать» выше для создания нового поста.</p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-amber-400/30 bg-zinc-950/80 backdrop-blur-3xl p-5 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-sm font-mono text-zinc-300">
                  Живой предпросмотр в Telegram ({activeAudience === 'partners' ? '@SAVPartnerBot' : '@SAV_AI_Sales_Bot'})
                </span>
              </div>
              <span className="text-sm text-amber-300/80">Формат 16:9 • Rich Markdown</span>
            </div>

            <div className="max-w-md mx-auto rounded-2xl bg-zinc-900/90 border border-white/15 p-4 shadow-xl space-y-3.5">
              <div>
                <h3 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-100 bg-clip-text text-transparent leading-snug">
                  {hooksDisplay.h1}
                </h3>
              </div>

              {selectedPost?.image_url ? (
                <div className="relative rounded-xl overflow-hidden aspect-video border border-white/10 group shadow-md">
                  <img
                    src={selectedPost.image_url}
                    alt="Стимпанк робот мем"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md text-sm font-mono text-amber-300 border border-amber-400/30">
                    16:9 Функция 621
                  </div>
                </div>
              ) : (
                <div className="rounded-xl aspect-video bg-zinc-950/60 border border-dashed border-white/15 flex flex-col items-center justify-center text-zinc-400 text-sm">
                  <ImageIcon className="h-8 w-8 text-zinc-500 mb-1.5" />
                  <span>Генерация картинки стимпанк-робота...</span>
                </div>
              )}

              <div>
                <h4 className="text-sm font-semibold text-white/90 leading-tight">{hooksDisplay.h2}</h4>
              </div>

              <div className="text-sm text-zinc-100 leading-relaxed whitespace-pre-line space-y-2">
                {selectedPost ? (
                  hooksDisplay.cleanText || selectedPost.text_rich
                ) : (
                  <span className="text-zinc-500 italic">Текст поста еще не сгенерирован...</span>
                )}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                {activeAudience === 'clients' ? (
                  <>
                    <div className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500/25 to-amber-400/20 border border-amber-400/40 text-amber-200 text-sm font-semibold flex items-center justify-center gap-2 shadow-sm">
                      <span>🚀 Хочу ИИ-бизнес</span>
                    </div>
                    <div className="w-full py-2 px-3 rounded-lg bg-white/5 border border-white/10 text-zinc-300 text-sm flex items-center justify-center">
                      <span>🌐 Открыть SAV AI</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500/25 to-amber-400/20 border border-amber-400/40 text-amber-200 text-sm font-semibold flex items-center justify-center gap-2 shadow-sm">
                      <span>✨ Твой ИИ-Партнер</span>
                    </div>
                    <div className="w-full py-2 px-3 rounded-lg bg-white/5 border border-white/10 text-zinc-300 text-sm flex items-center justify-center">
                      <span>💼 Партнерский кабинет</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AutopilotHistoryTabProps {
  posts: MemePost[];
  selectedPost: MemePost | null;
  activeAudience: 'clients' | 'partners';
  isGenerating: boolean;
  handleGeneratePost: () => void;
  setSelectedPost: (post: MemePost | null) => void;
  setCurrentTab: (tab: 'editor' | 'history' | 'queue' | 'prompts' | 'settings') => void;
  handleDeletePost: (postId: string, e?: React.MouseEvent) => void;
  openCreateModal: () => void;
}

export const AutopilotHistoryTab: React.FC<AutopilotHistoryTabProps> = ({
  posts,
  selectedPost,
  activeAudience,
  isGenerating,
  handleGeneratePost,
  setSelectedPost,
  setCurrentTab,
  handleDeletePost,
  openCreateModal,
}) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-zinc-950/70 border border-white/10">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Архив и создание постов</h3>
          <p className="text-sm text-zinc-400">Управление готовыми сатирическими мемами и создание новых</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <Button
          size="sm"
          onClick={handleGeneratePost}
          disabled={isGenerating}
          className="text-sm bg-gradient-to-r from-amber-500/25 to-amber-400/15 hover:from-amber-500/35 hover:to-amber-400/25 text-amber-200 border border-amber-400/40 h-10 px-4 gap-2 font-medium"
          title="Сгенерировать единый пост на сегодня через ИИ ProTalk и функцию 621"
        >
          <Sparkles className={`h-4 w-4 text-amber-400 ${isGenerating ? 'animate-spin' : ''}`} />
          <span>{isGenerating ? 'Генерация...' : `Сгенерировать для ${activeAudience === 'partners' ? 'Партнеров' : 'Клиентов'}`}</span>
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={openCreateModal}
          className="text-sm bg-white/10 hover:bg-white/15 text-white border border-white/20 h-10 px-4 gap-2 font-medium"
        >
          <Plus className="h-4 w-4 text-amber-300" />
          <span>Создать пост вручную</span>
        </Button>
      </div>
    </div>

    <div className="rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-2xl p-4 sm:p-5 shadow-xl overflow-x-auto">
      <table className="w-full text-left text-sm text-zinc-300 min-w-[700px]">
        <thead>
          <tr className="border-b border-white/10 text-sm text-zinc-400">
            <th className="py-3 px-3">Дата создания</th>
            <th className="py-3 px-3">Аудитория</th>
            <th className="py-3 px-3">Заголовок / Мем</th>
            <th className="py-3 px-3 text-center">Картинка 16:9</th>
            <th className="py-3 px-3 text-center">Статус</th>
            <th className="py-3 px-3 text-center">Доставка</th>
            <th className="py-3 px-3 text-right">Действия</th>
          </tr>
        </thead>
        <tbody>
          {posts.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center text-zinc-400 text-sm">
                Нет сохраненных постов в истории
              </td>
            </tr>
          ) : (
            posts.map((post) => (
              <tr
                key={post.id}
                onClick={() => {
                  setSelectedPost(post);
                  setCurrentTab('editor');
                }}
                className={`border-b border-white/5 hover:bg-white/[0.03] transition-colors cursor-pointer ${
                  selectedPost?.id === post.id ? 'bg-amber-400/10' : ''
                }`}
              >
                <td className="py-3 px-3 text-sm text-zinc-400 font-mono">
                  {new Date(post.created_at).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </td>
                <td className="py-3 px-3">
                  <Badge
                    variant="outline"
                    className={`text-sm ${post.target_audience === 'partners' ? 'border-amber-400/40 text-amber-300' : 'border-white/20 text-zinc-200'}`}
                  >
                    {post.target_audience === 'partners' ? 'Партнеры' : 'Клиенты'}
                  </Badge>
                </td>
                <td className="py-3 px-3 font-medium text-zinc-200 max-w-[240px] truncate" title={post.title}>
                  {post.title}
                </td>
                <td className="py-3 px-3 text-center">
                  {post.image_url ? (
                    <img src={post.image_url} alt="" className="w-14 h-8 object-cover rounded mx-auto border border-white/10" />
                  ) : (
                    <span className="text-zinc-500">—</span>
                  )}
                </td>
                <td className="py-3 px-3 text-center">
                  <span
                    className={`text-sm px-2.5 py-0.5 rounded-full border ${
                      post.status === 'scheduled'
                        ? 'border-amber-400/40 text-amber-300 bg-amber-400/10'
                        : post.status === 'sent'
                        ? 'border-amber-400/60 text-amber-200 bg-amber-400/15'
                        : 'border-white/10 text-zinc-400'
                    }`}
                  >
                    {post.status}
                  </span>
                </td>
                <td className="py-3 px-3 text-center text-sm font-mono">
                  {post.recipients_sent > 0 && <span className="text-amber-300 font-bold">{post.recipients_sent}</span>}
                  {post.recipients_blocked > 0 && <span className="text-zinc-500 ml-1">({post.recipients_blocked} бл.)</span>}
                  {post.recipients_total === 0 && <span className="text-zinc-500">—</span>}
                </td>
                <td className="py-3 px-3 text-right">
                  <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPost(post);
                        setCurrentTab('editor');
                      }}
                      className="h-8 text-sm text-amber-300 hover:text-white px-2.5"
                    >
                      Выбрать
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => handleDeletePost(post.id, e)}
                      className="h-8 w-8 p-0 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 rounded-lg"
                      title="Удалить пост из истории"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

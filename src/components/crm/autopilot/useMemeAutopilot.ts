import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import {
  MemePost,
  MemeAutopilotConfig,
  DeliveryQueueItem,
  EmailTestResult,
  AutopilotLiveProgress,
  extractHooksForDisplay,
} from './autopilotTypes';

export function useMemeAutopilot() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [activeAudience, setActiveAudience] = useState<'clients' | 'partners'>('clients');
  const [currentTab, setCurrentTab] = useState<'editor' | 'history' | 'queue' | 'prompts' | 'settings'>('editor');
  const [selectedPost, setSelectedPost] = useState<MemePost | null>(null);
  const [editText, setEditText] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [isPausingNight, setIsPausingNight] = useState(false);
  const [isClearingQueue, setIsClearingQueue] = useState(false);

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createAudience, setCreateAudience] = useState<'clients' | 'partners'>('clients');
  const [createTitle, setCreateTitle] = useState('');
  const [createSubtitle, setCreateSubtitle] = useState('');
  const [createText, setCreateText] = useState('');
  const [createImageUrl, setCreateImageUrl] = useState('');
  const [createImagePrompt, setCreateImagePrompt] = useState('');
  const [isCreatingPost, setIsCreatingPost] = useState(false);

  const [editQueueItem, setEditQueueItem] = useState<DeliveryQueueItem | null>(null);
  const [editQueueDialogOpen, setEditQueueDialogOpen] = useState(false);
  const [editQueueTime, setEditQueueTime] = useState('');
  const [isUpdatingQueue, setIsUpdatingQueue] = useState(false);

  const [queueAudience, setQueueAudience] = useState<'client' | 'partner' | 'all'>('client');
  const [queueStatusFilter, setQueueStatusFilter] = useState<'all' | 'pending' | 'sent' | 'blocked' | 'failed'>('all');
  const [queueChannelFilter, setQueueChannelFilter] = useState<'all' | 'telegram' | 'email'>('all');
  const [isReschedulingQueue, setIsReschedulingQueue] = useState(false);

  const [testEmailDialogOpen, setTestEmailDialogOpen] = useState(false);
  const [testEmailInput, setTestEmailInput] = useState('shishkarnem@gmail.com');
  const [testEmailAudience, setTestEmailAudience] = useState<'both' | 'clients' | 'partners'>('both');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [emailSendingStage, setEmailSendingStage] = useState<string>('');
  const [lastEmailTestResult, setLastEmailTestResult] = useState<EmailTestResult | null>(null);
  const [emailPreviewModalOpen, setEmailPreviewModalOpen] = useState(false);
  const [previewHtmlToDisplay, setPreviewHtmlToDisplay] = useState('');

  const [configSaveStatus, setConfigSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [testResult, setTestResult] = useState<{ clientPost?: MemePost; partnerPost?: MemePost } | null>(null);
  const [elapsedTimer, setElapsedTimer] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [adminIdInput, setAdminIdInput] = useState('169262990');
  const [windowStartHour, setWindowStartHour] = useState<number | ''>(10);
  const [windowEndHour, setWindowEndHour] = useState<number | ''>(17);
  const [genHour, setGenHour] = useState<number | ''>(7);
  const [intervalDays, setIntervalDays] = useState<number | ''>(2);

  const { data: progressData } = useQuery<{
    success: boolean;
    progress: AutopilotLiveProgress;
  }>({
    queryKey: ['meme-autopilot-progress'],
    queryFn: async () => {
      const res = await fetch('/api/meme-autopilot/progress');
      return res.json();
    },
    refetchInterval: isGenerating ? 750 : false,
  });

  const liveProgress = progressData?.progress;

  useEffect(() => {
    if (isGenerating) {
      setElapsedTimer(0);
      timerRef.current = setInterval(() => {
        setElapsedTimer((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isGenerating]);

  const triggerRealtimeConfigSave = (partialUpdates: Partial<MemeAutopilotConfig>) => {
    setConfigSaveStatus('saving');
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch('/api/meme-autopilot/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partialUpdates),
        });
        const data = await res.json();
        if (data.success) {
          setConfigSaveStatus('saved');
          const timeStr = new Date().toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setLastSavedAt(timeStr);
          queryClient.invalidateQueries({ queryKey: ['meme-autopilot-config'] });
        }
      } catch {
        setConfigSaveStatus('idle');
      }
    }, 450);
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'settings' || tabParam === 'editor' || tabParam === 'history' || tabParam === 'queue' || tabParam === 'prompts') {
      setCurrentTab(tabParam);
    }
  }, [searchParams]);

  const { data: configData, refetch: refetchConfig } = useQuery<{ success: boolean; config: MemeAutopilotConfig }>({
    queryKey: ['meme-autopilot-config'],
    queryFn: async () => {
      const res = await fetch('/api/meme-autopilot/config');
      return res.json();
    },
  });
  const config = configData?.config;

  useEffect(() => {
    if (config) {
      setAdminIdInput(config.admin_telegram_id || '169262990');
      setWindowStartHour(config.send_window_start_hour_msk || 10);
      setWindowEndHour(config.send_window_end_hour_msk || 17);
      setGenHour(config.generation_hour_msk || 7);
      setIntervalDays(config.interval_days || 2);
    }
  }, [config]);

  const { data: postsData, refetch: refetchPosts, isLoading: isLoadingPosts } = useQuery<{
    success: boolean;
    posts: MemePost[];
  }>({
    queryKey: ['meme-autopilot-posts', activeAudience],
    queryFn: async () => {
      const res = await fetch(`/api/meme-autopilot/posts?audience=${activeAudience}`);
      return res.json();
    },
  });
  const posts = postsData?.posts || [];

  const { data: queueData, refetch: refetchQueue } = useQuery<{
    success: boolean;
    queue: DeliveryQueueItem[];
    stats: { status: string; count: number }[];
    audienceCounts?: { client: number; partner: number; all: number };
  }>({
    queryKey: ['meme-autopilot-queue', queueAudience, queueStatusFilter, queueChannelFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (queueAudience !== 'all') params.append('recipientType', queueAudience);
      if (queueStatusFilter !== 'all') params.append('status', queueStatusFilter);
      if (queueChannelFilter !== 'all') params.append('channel', queueChannelFilter);
      const res = await fetch(`/api/meme-autopilot/queue?${params.toString()}`);
      return res.json();
    },
    refetchInterval: 15000,
  });
  const queueItems = queueData?.queue || [];
  const queueStats = queueData?.stats || [];
  const audienceCounts = queueData?.audienceCounts || { client: 0, partner: 0, all: 0 };

  const { data: promptsData, refetch: refetchPrompts } = useQuery<{ success: boolean; prompts: any[] }>({
    queryKey: ['meme-autopilot-prompts'],
    queryFn: async () => {
      const res = await fetch('/api/meme-autopilot/prompts');
      return res.json();
    },
  });
  const prompts = promptsData?.prompts || [];

  useEffect(() => {
    if (posts.length > 0 && !selectedPost) {
      setSelectedPost(posts[0]);
    } else if (posts.length > 0 && selectedPost) {
      const updated = posts.find((p) => p.id === selectedPost.id);
      if (updated) setSelectedPost(updated);
    }
  }, [posts]);

  const handleToggleAutopilot = async (checked: boolean) => {
    try {
      await fetch('/api/meme-autopilot/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: checked ? 1 : 0 }),
      });
      refetchConfig();
      toast({
        title: checked ? 'Автопилот включен' : 'Автопилот на паузе',
        description: checked ? 'Генерация мемов запускается каждые 2 дня в 07:00 МСК' : 'Автоматические рассылки приостановлены',
      });
    } catch {
      toast({ title: 'Ошибка изменения настроек' });
    }
  };

  const handleSaveSettings = async () => {
    try {
      const res = await fetch('/api/meme-autopilot/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admin_telegram_id: adminIdInput.trim() || '169262990',
          send_window_start_hour_msk: Number(windowStartHour),
          send_window_end_hour_msk: Number(windowEndHour),
          generation_hour_msk: Number(genHour),
          interval_days: Number(intervalDays),
        }),
      });
      const data = await res.json();
      if (data.success) {
        refetchConfig();
        toast({
          title: 'Настройки рассылок сохранены',
          description: `Окно: ${windowStartHour}:00-${windowEndHour}:00 МСК, тест: ${adminIdInput}`,
        });
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      toast({ title: 'Ошибка сохранения настроек', description: err.message });
    }
  };

  const handlePauseNightQueue = async () => {
    setIsPausingNight(true);
    try {
      const res = await fetch('/api/meme-autopilot/pause-night-queue', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        refetchConfig();
        refetchQueue();
        toast({
          title: 'Ночная отправка заблокирована',
          description: `Автопилот выключен. Перенесено ${data.rescheduledCount} сообщений на 10:00 - 17:00 МСК.`,
        });
      }
    } catch {
      toast({ title: 'Ошибка переноса очереди' });
    } finally {
      setIsPausingNight(false);
    }
  };

  const handleClearPendingQueue = async () => {
    setIsClearingQueue(true);
    try {
      const res = await fetch('/api/meme-autopilot/clear-pending-queue', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        refetchQueue();
        refetchPosts();
        toast({
          title: 'Очередь очищена',
          description: 'Все ожидающие отправки сообщения удалены из очереди.',
        });
      }
    } catch {
      toast({ title: 'Ошибка очистки очереди' });
    } finally {
      setIsClearingQueue(false);
    }
  };

  const handleGeneratePost = async () => {
    setIsGenerating(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/meme-autopilot/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_audience: activeAudience,
          customTopic: customPrompt.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success && data.post) {
        setSelectedPost(data.post);
        setTestResult((prev) => ({
          ...prev,
          [activeAudience === 'partners' ? 'partnerPost' : 'clientPost']: data.post,
        }));
        setCustomPrompt('');
        refetchPosts();
        toast({
          title: 'Пост сгенерирован',
          description: 'Создан единый JSON (текст, хуки, промпт 16:9) и иллюстрация через функцию 621',
        });
      } else {
        throw new Error(data.error || 'Ошибка генерации');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка генерации', description: err.message });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateImage = async () => {
    if (!selectedPost) return;
    setIsRegeneratingImage(true);
    try {
      const res = await fetch('/api/meme-autopilot/regenerate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: selectedPost.id }),
      });
      const data = await res.json();
      if (data.success && data.imageUrl) {
        setSelectedPost((prev) => (prev ? { ...prev, image_url: data.imageUrl } : null));
        refetchPosts();
        toast({
          title: 'Мем перерисован',
          description: 'Функция 621 сгенерировала новое стимпанк-изображение формата 16:9',
        });
      } else {
        throw new Error(data.error || 'Не удалось получить картинку');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка генерации картинки', description: err.message });
    } finally {
      setIsRegeneratingImage(false);
    }
  };

  const handleSendTestToAdmin = async (overridePostId?: string) => {
    const postIdToSend = overridePostId || selectedPost?.id;
    if (!postIdToSend) return;
    setIsSendingTest(true);
    try {
      const res = await fetch('/api/meme-autopilot/send-test-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: postIdToSend,
          adminTelegramId: config?.admin_telegram_id || '169262990',
        }),
      });
      const data = await res.json();
      if (data.success) {
        refetchPosts();
        toast({
          title: 'Тест отправлен администратору',
          description: `Пост и мем 16:9 доставлены в Telegram на ID ${config?.admin_telegram_id || '169262990'}`,
        });
      } else {
        throw new Error(data.error || 'Ошибка отправки в Telegram');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка отправки теста', description: err.message });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleScheduleCascade = async () => {
    if (!selectedPost) return;
    setIsScheduling(true);
    try {
      const res = await fetch('/api/meme-autopilot/schedule-cascade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: selectedPost.id }),
      });
      const data = await res.json();
      if (data.success) {
        refetchPosts();
        refetchQueue();
        toast({
          title: 'Каскадная доставка запланирована',
          description: `В очередь добавлено ${data.queuedCount} получателей на интервал 10:00-17:00 МСК`,
        });
      } else {
        throw new Error(data.error || 'Ошибка планирования');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка добавления в очередь', description: err.message });
    } finally {
      setIsScheduling(false);
    }
  };

  const handleTriggerMorningCycle = async () => {
    setIsGenerating(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/meme-autopilot/trigger-morning-cycle', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setTestResult({
          clientPost: data.clientPost,
          partnerPost: data.partnerPost,
        });
        if (data.clientPost && activeAudience === 'clients') setSelectedPost(data.clientPost);
        else if (data.partnerPost && activeAudience === 'partners') setSelectedPost(data.partnerPost);
        else if (data.clientPost) setSelectedPost(data.clientPost);

        refetchPosts();
        refetchQueue();
        refetchConfig();
        toast({
          title: 'Утренний цикл выполнен',
          description: 'Сгенерированы оба поста через функцию 621, отправлены тесты на 169262990 и включена каскадная очередь',
        });
      } else {
        throw new Error(data.error || 'Ошибка запуска цикла');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка выполнения цикла', description: err.message });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleProcessQueueNow = async () => {
    setIsProcessingQueue(true);
    try {
      const res = await fetch('/api/meme-autopilot/process-queue', { method: 'POST' });
      const data = await res.json();
      refetchQueue();
      refetchPosts();
      toast({
        title: 'Очередь обработана',
        description: `Отправлено: ${data.sent}, заблокировано: ${data.blocked}, ошибок: ${data.failed}`,
      });
    } catch {
      toast({ title: 'Ошибка отправки очереди' });
    } finally {
      setIsProcessingQueue(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedPost) return;
    try {
      await fetch(`/api/meme-autopilot/posts/${selectedPost.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          subtitle: editSubtitle.trim(),
          text_rich: editText.trim(),
        }),
      });
      setSelectedPost((prev) =>
        prev
          ? {
              ...prev,
              title: editTitle.trim(),
              subtitle: editSubtitle.trim(),
              text_rich: editText.trim(),
            }
          : null
      );
      setEditDialogOpen(false);
      refetchPosts();
      queryClient.invalidateQueries({ queryKey: ['meme-autopilot-posts'] });
      toast({ title: 'Пост сохранен', description: 'Заголовки-панчлайны и текст успешно обновлены' });
    } catch {
      toast({ title: 'Ошибка сохранения поста' });
    }
  };

  const openEditModal = () => {
    if (!selectedPost) return;
    const hooks = extractHooksForDisplay(selectedPost, activeAudience);
    setEditTitle(hooks.h1);
    setEditSubtitle(hooks.h2);
    setEditText(hooks.cleanText || selectedPost.text_rich || '');
    setEditDialogOpen(true);
  };

  const handleCreatePostManual = async () => {
    if (!createText.trim()) {
      toast({ title: 'Заполните текст мема' });
      return;
    }
    setIsCreatingPost(true);
    try {
      const res = await fetch('/api/meme-autopilot/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_audience: createAudience,
          title:
            createTitle.trim() ||
            (createAudience === 'partners' ? 'Хроники партнерского спокойствия' : 'Утро доброе, бизнес непобедимый'),
          subtitle:
            createSubtitle.trim() ||
            (createAudience === 'partners'
              ? 'Автоматизация продаж на ваш баланс'
              : 'Легкость и прибыль от внедрения ИИ-продавца SAV AI'),
          text_rich: createText.trim(),
          image_url: createImageUrl.trim() || null,
          image_prompt: createImagePrompt.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.success && data.post) {
        setCreateDialogOpen(false);
        setCreateTitle('');
        setCreateSubtitle('');
        setCreateText('');
        setCreateImageUrl('');
        setCreateImagePrompt('');
        refetchPosts();
        setSelectedPost(data.post);
        setActiveAudience(createAudience);
        setCurrentTab('editor');
        toast({ title: 'Пост успешно создан', description: 'Пост сохранен в базе данных и открыт в предпросмотре' });
      } else {
        throw new Error(data.error || 'Ошибка создания поста');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка создания', description: err.message });
    } finally {
      setIsCreatingPost(false);
    }
  };

  const handleDeletePost = async (postId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/meme-autopilot/posts/${postId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        refetchPosts();
        if (selectedPost?.id === postId) setSelectedPost(null);
        toast({ title: 'Пост удален из базы данных' });
      } else {
        throw new Error(data.error || 'Не удалось удалить пост');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка удаления', description: err.message });
    }
  };

  const handleOpenEditQueueModal = (item: DeliveryQueueItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditQueueItem(item);
    try {
      const d = new Date(item.next_send_at || item.scheduled_time || Date.now());
      const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setEditQueueTime(iso);
    } catch {
      setEditQueueTime('');
    }
    setEditQueueDialogOpen(true);
  };

  const handleSaveQueueDate = async () => {
    if (!editQueueItem || !editQueueTime) return;
    setIsUpdatingQueue(true);
    try {
      const targetIso = new Date(editQueueTime).toISOString();
      const res = await fetch(`/api/meme-autopilot/queue/${editQueueItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduled_time: targetIso,
          next_send_at: targetIso,
          status: 'pending',
        }),
      });
      const data = await res.json();
      if (data.success) {
        refetchQueue();
        setEditQueueDialogOpen(false);
        toast({
          title: 'Дата напоминания обновлена',
          description: `Отправка запланирована на ${new Date(targetIso).toLocaleString('ru-RU')}`,
        });
      } else {
        throw new Error(data.error || 'Ошибка обновления даты');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка обновления даты', description: err.message });
    } finally {
      setIsUpdatingQueue(false);
    }
  };

  const handleDeleteQueueItem = async (itemId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/meme-autopilot/queue/${itemId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        refetchQueue();
        toast({ title: 'Сообщение удалено из очереди' });
      } else {
        throw new Error(data.error || 'Ошибка удаления');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка удаления', description: err.message });
    }
  };

  const handleDisableRecipient = async (itemId: string, _recipientName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/meme-autopilot/queue/${itemId}/disable`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        refetchQueue();
        toast({ title: 'Получатель полностью отключен', description: data.message });
      } else {
        throw new Error(data.error || 'Ошибка отключения');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка отключения', description: err.message });
    }
  };

  const handleRescheduleAll = async (targetDay: 'today' | 'tomorrow') => {
    setIsReschedulingQueue(true);
    try {
      const res = await fetch('/api/meme-autopilot/queue/reschedule-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetDay, recipientType: queueAudience }),
      });
      const data = await res.json();
      if (data.success) {
        refetchQueue();
        toast({
          title: `Очередь перенесена на ${targetDay === 'today' ? 'сегодня' : 'завтра'}`,
          description: `Перенесено ${data.rescheduledCount} сообщений (10:00 - 17:00 МСК, случайное время, до 5 в минуту)`,
        });
      } else {
        throw new Error(data.error || 'Ошибка переноса даты');
      }
    } catch (err: any) {
      toast({ title: 'Ошибка переноса', description: err.message });
    } finally {
      setIsReschedulingQueue(false);
    }
  };

  const handleSendTestEmail = async (overrideAudience?: 'both' | 'clients' | 'partners', overrideEmail?: string) => {
    const audienceToUse = overrideAudience || testEmailAudience;
    const emailToUse = (overrideEmail || testEmailInput || 'shishkarnem@gmail.com').trim();
    setIsSendingTestEmail(true);
    setTestEmailDialogOpen(false);

    setEmailSendingStage(`Подключение к почтовому серверу SMTP (mail.hosting.reg.ru:465 SSL)...`);
    const timer1 = setTimeout(() => {
      setEmailSendingStage(`Сборка HTML-шаблона SAV AI и подготовка письма на ${emailToUse}...`);
    }, 1100);
    const timer2 = setTimeout(() => {
      setEmailSendingStage(
        `Отправка тестового письма (${audienceToUse === 'both' ? 'Клиенты + Партнеры' : audienceToUse}) на ${emailToUse}...`
      );
    }, 2200);

    try {
      const res = await fetch('/api/meme-autopilot/send-test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: audienceToUse !== 'both' ? selectedPost?.id : undefined,
          email: emailToUse,
          audience: audienceToUse,
        }),
      });
      clearTimeout(timer1);
      clearTimeout(timer2);
      const data = await res.json();

      if (data.success || data.clientSuccess || data.partnerSuccess) {
        toast({
          title: data.success ? 'Тестовые письма отправлены' : 'Результат тестирования Email',
          description: data.message || `Доставлено на ${emailToUse}`,
        });
        const chosenHtml = data.htmlPreview || data.clientHtmlPreview || data.partnerHtmlPreview || '';
        setLastEmailTestResult({
          success: Boolean(data.success),
          message: data.message || `Тестовые письма успешно доставлены на ${emailToUse}`,
          messageId: data.messageId || data.clientMessageId || data.partnerMessageId || 'SMTP_250_OK',
          clientMessageId: data.clientMessageId,
          partnerMessageId: data.partnerMessageId,
          clientHtmlPreview: data.clientHtmlPreview,
          partnerHtmlPreview: data.partnerHtmlPreview,
          clientPostTitle: data.clientPost?.title,
          partnerPostTitle: data.partnerPost?.title,
          clientSuccess: data.clientSuccess ?? true,
          partnerSuccess: data.partnerSuccess ?? true,
          targetEmail: emailToUse,
          audience: audienceToUse,
          postTitle: data.post?.title || data.clientPost?.title || data.partnerPost?.title || 'Тестовый мем SAV AI',
          htmlPreview: chosenHtml,
          results: data.results,
          sentAt: new Date().toLocaleTimeString('ru-RU'),
        });
        if (chosenHtml) setPreviewHtmlToDisplay(chosenHtml);
      } else {
        throw new Error(data.error || 'Не удалось отправить тестовое письмо');
      }
    } catch (err: any) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      toast({ title: 'Ошибка отправки email', description: err.message });
      setLastEmailTestResult({
        success: false,
        message: err.message || 'Ошибка отправки email',
        targetEmail: emailToUse,
        audience: audienceToUse,
        sentAt: new Date().toLocaleTimeString('ru-RU'),
      });
    } finally {
      setIsSendingTestEmail(false);
      setEmailSendingStage('');
    }
  };

  return {
    activeAudience,
    setActiveAudience,
    currentTab,
    setCurrentTab,
    selectedPost,
    setSelectedPost,
    editText,
    setEditText,
    editTitle,
    setEditTitle,
    editSubtitle,
    setEditSubtitle,
    editDialogOpen,
    setEditDialogOpen,
    customPrompt,
    setCustomPrompt,
    isGenerating,
    isRegeneratingImage,
    isSendingTest,
    isScheduling,
    isProcessingQueue,
    isPausingNight,
    isClearingQueue,
    createDialogOpen,
    setCreateDialogOpen,
    createAudience,
    setCreateAudience,
    createTitle,
    setCreateTitle,
    createSubtitle,
    setCreateSubtitle,
    createText,
    setCreateText,
    createImageUrl,
    setCreateImageUrl,
    createImagePrompt,
    setCreateImagePrompt,
    isCreatingPost,
    editQueueItem,
    editQueueDialogOpen,
    setEditQueueDialogOpen,
    editQueueTime,
    setEditQueueTime,
    isUpdatingQueue,
    queueAudience,
    setQueueAudience,
    queueStatusFilter,
    setQueueStatusFilter,
    queueChannelFilter,
    setQueueChannelFilter,
    isReschedulingQueue,
    testEmailDialogOpen,
    setTestEmailDialogOpen,
    testEmailInput,
    setTestEmailInput,
    testEmailAudience,
    setTestEmailAudience,
    isSendingTestEmail,
    emailSendingStage,
    lastEmailTestResult,
    setLastEmailTestResult,
    emailPreviewModalOpen,
    setEmailPreviewModalOpen,
    previewHtmlToDisplay,
    setPreviewHtmlToDisplay,
    configSaveStatus,
    lastSavedAt,
    testResult,
    setTestResult,
    elapsedTimer,
    adminIdInput,
    setAdminIdInput,
    windowStartHour,
    setWindowStartHour,
    windowEndHour,
    setWindowEndHour,
    genHour,
    setGenHour,
    intervalDays,
    setIntervalDays,
    liveProgress,
    config,
    posts,
    isLoadingPosts,
    queueItems,
    queueStats,
    audienceCounts,
    prompts,
    refetchPrompts,
    triggerRealtimeConfigSave,
    handleToggleAutopilot,
    handleSaveSettings,
    handlePauseNightQueue,
    handleClearPendingQueue,
    handleGeneratePost,
    handleRegenerateImage,
    handleSendTestToAdmin,
    handleScheduleCascade,
    handleTriggerMorningCycle,
    handleProcessQueueNow,
    handleSaveEdit,
    openEditModal,
    handleCreatePostManual,
    handleDeletePost,
    handleOpenEditQueueModal,
    handleSaveQueueDate,
    handleDeleteQueueItem,
    handleDisableRecipient,
    handleRescheduleAll,
    handleSendTestEmail,
    toast,
  };
}

import React, { useState, useEffect, useCallback } from "react";
import { Globe, Check, HelpCircle, Save, Database, Copy, CheckCircle2, Eye, EyeOff } from "lucide-react";
import Rivets from "../Rivets";

export const SystemAdminProxySection: React.FC = () => {
  const [proxyType, setProxyType] = useState<"dialog_ai" | "custom_cloudflare" | "direct">("dialog_ai");
  const [customProxyUrl, setCustomProxyUrl] = useState("");
  const [botToken, setBotToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [botUsername, setBotUsername] = useState("@SAV_AIbot");
  const [maskedToken, setMaskedToken] = useState("");
  const [isTokenConfigured, setIsTokenConfigured] = useState(false);
  const [adminId, setAdminId] = useState("169262990");
  const [showCfHelp, setShowCfHelp] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [copiedCfCode, setCopiedCfCode] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/bot-settings");
      const data = await res.json();
      if (data.success || data.proxyType) {
        setProxyType(data.proxyType || "dialog_ai");
        if (data.proxyType === "custom_cloudflare") {
          setCustomProxyUrl(data.apiBaseUrl || "");
        }
        if (data.botUsername) setBotUsername(data.botUsername);
        setMaskedToken(data.maskedToken || "");
        setIsTokenConfigured(Boolean(data.isTokenConfigured));
        if (data.adminTelegramId) setAdminId(data.adminTelegramId);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    setIsSaving(true);
    setStatusMsg("");
    try {
      const cleanedToken = botToken.trim();
      const res = await fetch("/api/admin/bot-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proxyType,
          apiBaseUrl: customProxyUrl.trim(),
          botToken: cleanedToken && !cleanedToken.includes("•") ? cleanedToken : undefined,
          botUsername: botUsername.trim(),
          adminTelegramId: adminId.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        const verifiedNote = data.telegramVerification?.ok
          ? ` Проверка Telegram пройдена (${data.telegramVerification.username || botUsername}).`
          : data.telegramVerification?.error
            ? ` Проверка шлюза: ${data.telegramVerification.error}.`
            : "";
        setStatusMsg(`${data.message || "Настройки прокси-шлюза и Telegram бота успешно сохранены!"}${verifiedNote}`);
        setBotToken("");
        setShowToken(false);
        if (data.config) {
          setIsTokenConfigured(Boolean(data.config.isTokenConfigured));
          setMaskedToken(data.config.maskedToken || "");
          if (data.config.botUsername) setBotUsername(data.config.botUsername);
          if (data.config.adminTelegramId) setAdminId(data.config.adminTelegramId);
          if (data.config.proxyType) setProxyType(data.config.proxyType);
        }
        await loadSettings();
      } else {
        setStatusMsg(`Ошибка сохранения: ${data.error || "Неизвестная ошибка"}`);
      }
    } catch (e: any) {
      setStatusMsg(`Ошибка соединения: ${e.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTriggerBackup = async () => {
    setIsBackingUp(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/backup/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Тестовая ручная отправка из панели управления" })
      });
      const data = await res.json();
      if (data.success) {
        const sizeInfo = data.fileSizeBytes ? `, размер ${(data.fileSizeBytes / 1024).toFixed(1)} KB` : "";
        setStatusMsg(
          `Резервная копия базы данных (${data.filename}) успешно отправлена администратору в Telegram (Chat ID: ${adminId})! Таблиц: ${data.tablesCount}, строк: ${data.totalRows}${sizeInfo}.`
        );
      } else {
        setStatusMsg(`Не удалось отправить бэкап в Telegram: ${data.error || "Проверьте токен бота и доступность шлюза"}`);
      }
    } catch (e: any) {
      setStatusMsg(`Сбой запроса: ${e.message}`);
    } finally {
      setIsBackingUp(false);
    }
  };

  const getFullExampleUrl = () => {
    const tokenDisplay = isTokenConfigured ? (maskedToken || "<Токен сохранен>") : "<Токен не задан>";
    if (proxyType === "dialog_ai") {
      return `https://eu1.account.dialog.ai.atiks.org/bot${tokenDisplay}/sendMessage`;
    }
    if (proxyType === "custom_cloudflare") {
      const base = customProxyUrl.replace(/\/+$/, "") || "https://your-worker.workers.dev";
      return `${base}/bot${tokenDisplay}/sendMessage`;
    }
    return `https://api.telegram.org/bot${tokenDisplay}/sendMessage`;
  };

  const cfWorkerCode = `export default {
  async fetch(request) {
    const url = new URL(request.url);
    url.hostname = 'api.telegram.org';
    const newReq = new Request(url, request);
    return fetch(newReq);
  }
};`;

  const copyCodeToClipboard = () => {
    navigator.clipboard.writeText(cfWorkerCode);
    setCopiedCfCode(true);
    setTimeout(() => setCopiedCfCode(false), 2500);
  };

  return (
    <div className="relative overflow-hidden rounded-3xl backdrop-blur-2xl bg-transparent border border-white/20 p-5 md:p-8 shadow-2xl transition-all space-y-6">
      <Rivets />

      {/* Header */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/15 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl backdrop-blur-md bg-black/30 border border-amber-400/40 text-amber-300 shadow-sm shrink-0">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-100 bg-clip-text text-transparent text-smoke-anim">
              Шлюз и проксирование Telegram Bot Api
            </h2>
            <p className="text-sm text-white/80 mt-0.5">
              Антиблокировочная система проксирования запросов и автобэкап базы данных в 06:00 МСК
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCfHelp(!showCfHelp)}
          className="flex items-center gap-2 text-sm text-amber-200 backdrop-blur-md bg-transparent hover:bg-white/[0.06] border border-amber-400/40 px-4 py-2.5 rounded-xl transition-all self-start md:self-auto"
        >
          <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>Инструкция по Cloudflare Worker</span>
        </button>
      </div>

      {/* Cloudflare Worker Guide Modal/Panel */}
      {showCfHelp && (
        <div className="relative z-10 rounded-2xl backdrop-blur-xl bg-black/40 border border-amber-400/35 p-5 text-sm space-y-3.5 text-white/90 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-300 text-base">Инструкция: создание собственного бесплатного Cloudflare Worker прокси</span>
            <button
              type="button"
              onClick={copyCodeToClipboard}
              className="flex items-center gap-1.5 text-sm text-amber-200 bg-transparent border border-amber-400/40 px-3 py-1.5 rounded-lg hover:bg-white/[0.06] transition"
            >
              {copiedCfCode ? <Check className="w-4 h-4 text-amber-300" /> : <Copy className="w-4 h-4 text-amber-300" />}
              <span>{copiedCfCode ? "Скопировано" : "Копировать код воркера"}</span>
            </button>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-white/80 leading-relaxed text-sm">
            <li>Зарегистрируйтесь или войдите на <a href="https://dash.cloudflare.com/" target="_blank" rel="noreferrer" className="text-amber-300 underline font-medium">dash.cloudflare.com</a></li>
            <li>Перейдите в раздел Build → Compute → Workers & Pages → Create Application, выберите шаблон Hello World и нажмите Deploy.</li>
            <li>В настройках созданного воркера нажмите Edit Code в правом верхнем углу, вставьте код ниже и нажмите Deploy:</li>
          </ol>

          <pre className="backdrop-blur-md bg-black/60 p-4 rounded-xl border border-white/15 font-mono text-sm text-amber-200 overflow-x-auto select-all leading-relaxed">
{cfWorkerCode}
          </pre>

          <p className="text-sm text-white/80">
            После деплоя скопируйте полученный адрес (например, <code className="text-amber-300 bg-black/40 px-1.5 py-0.5 rounded border border-white/15">https://my-proxy.my-subdomain.workers.dev</code>) и вставьте его в поле ниже.
          </p>
        </div>
      )}

      {/* Preset Selector */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => setProxyType("dialog_ai")}
          className={`cursor-pointer p-5 rounded-2xl border transition-all backdrop-blur-xl ${
            proxyType === "dialog_ai"
              ? "bg-black/40 border-amber-400/70 shadow-lg shadow-amber-500/10"
              : "bg-black/25 border-white/15 hover:bg-black/35 hover:border-white/30"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-base text-white">Готовый прокси-шлюз</span>
            {proxyType === "dialog_ai" && <Check className="w-5 h-5 text-amber-300 shrink-0" />}
          </div>
          <p className="text-sm text-white/80 mb-3 leading-relaxed">
            Выделенный европейский шлюз высокой доступности. Работает в РФ без блокировок.
          </p>
          <code className="text-sm text-amber-300 font-mono break-all block backdrop-blur-md bg-black/40 p-2.5 rounded-lg border border-white/15">
            https://eu1.account.dialog.ai.atiks.org
          </code>
        </div>

        <div
          onClick={() => setProxyType("custom_cloudflare")}
          className={`cursor-pointer p-5 rounded-2xl border transition-all backdrop-blur-xl ${
            proxyType === "custom_cloudflare"
              ? "bg-black/40 border-amber-400/70 shadow-lg shadow-amber-500/10"
              : "bg-black/25 border-white/15 hover:bg-black/35 hover:border-white/30"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-base text-white">Свой Cloudflare Worker</span>
            {proxyType === "custom_cloudflare" && <Check className="w-5 h-5 text-amber-300 shrink-0" />}
          </div>
          <p className="text-sm text-white/80 mb-3 leading-relaxed">
            Персональный бесплатный воркер Cloudflare для приватного проксирования.
          </p>
          <span className="text-sm text-amber-300 font-mono block backdrop-blur-md bg-black/40 p-2.5 rounded-lg border border-white/15">
            Пользовательский шлюз
          </span>
        </div>

        <div
          onClick={() => setProxyType("direct")}
          className={`cursor-pointer p-5 rounded-2xl border transition-all backdrop-blur-xl ${
            proxyType === "direct"
              ? "bg-black/40 border-amber-400/70 shadow-lg shadow-amber-500/10"
              : "bg-black/25 border-white/15 hover:bg-black/35 hover:border-white/30"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-base text-white">Прямое подключение</span>
            {proxyType === "direct" && <Check className="w-5 h-5 text-amber-300 shrink-0" />}
          </div>
          <p className="text-sm text-white/80 mb-3 leading-relaxed">
            Стандартные эндпоинты Telegram без промежуточных прокси.
          </p>
          <code className="text-sm text-white/90 font-mono break-all block backdrop-blur-md bg-black/40 p-2.5 rounded-lg border border-white/15">
            https://api.telegram.org
          </code>
        </div>
      </div>

      {/* Custom Cloudflare URL input */}
      {proxyType === "custom_cloudflare" && (
        <div className="relative z-10 space-y-2 backdrop-blur-xl bg-black/35 p-4 rounded-2xl border border-white/15">
          <label className="text-sm font-semibold text-white">
            Адрес вашего развернутого Cloudflare Worker:
          </label>
          <input
            type="text"
            value={customProxyUrl}
            onChange={(e) => setCustomProxyUrl(e.target.value)}
            placeholder="https://my-proxy.my-subdomain.workers.dev"
            className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-amber-400/70 transition"
          />
        </div>
      )}

      {/* Target URL Preview */}
      <div className="relative z-10 backdrop-blur-xl bg-black/40 border border-white/15 rounded-2xl p-4 space-y-1.5">
        <span className="text-sm text-white/70 font-semibold block">
          Итоговый адрес выполнения запросов:
        </span>
        <div className="font-mono text-sm text-amber-300 break-all select-all font-semibold">
          {getFullExampleUrl()}
        </div>
      </div>

      {/* Bot Token, Username, and Admin Telegram ID */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-white flex flex-wrap items-center justify-between gap-2">
            <span>Токен Telegram-бота:</span>
            {isTokenConfigured && maskedToken && (
              <span className="text-sm text-amber-300 font-mono bg-black/40 px-2.5 py-0.5 rounded-lg border border-amber-400/35">
                {maskedToken}
              </span>
            )}
          </label>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder={isTokenConfigured ? "Введите новый токен или оставьте пустым" : "7656117989:AAFg..."}
              className="w-full backdrop-blur-md bg-black/35 border border-white/20 rounded-xl pl-4 pr-11 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-400/70 transition"
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              title={showToken ? "Скрыть токен" : "Показать токен"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-amber-300 transition p-1"
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-sm text-white/70 leading-relaxed">
            Токен сохраняется в российской базе данных BD ProTalk и синхронизируется с сервером бэкапов.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-white">
            Имя / Юзернейм бота:
          </label>
          <input
            type="text"
            value={botUsername}
            onChange={(e) => setBotUsername(e.target.value)}
            placeholder="@SAV_AIbot"
            className="w-full backdrop-blur-md bg-black/35 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-400/70 transition"
          />
          <p className="text-sm text-white/70 leading-relaxed">
            Используется для формирования прямых ссылок на консультации и аудит.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-white">
            Telegram ID администратора (бэкап в 06:00 МСК):
          </label>
          <input
            type="text"
            value={adminId}
            onChange={(e) => setAdminId(e.target.value)}
            placeholder="169262990"
            className="w-full backdrop-blur-md bg-black/35 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-400/70 transition"
          />
          <p className="text-sm text-white/70 leading-relaxed">
            На этот идентификатор бот отправляет ежедневный автобэкап базы и заявки.
          </p>
        </div>
      </div>

      {/* Status Feedback Message */}
      {statusMsg && (
        <div className="relative z-10 p-4 backdrop-blur-xl bg-black/40 border border-amber-400/50 rounded-2xl text-sm text-amber-200 flex items-start gap-3 shadow-lg">
          <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <span className="leading-relaxed break-words">{statusMsg}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/15">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2.5 backdrop-blur-md bg-transparent hover:bg-white/[0.08] border border-amber-400/60 text-amber-200 px-6 py-3 rounded-2xl text-sm font-bold shadow-lg transition-all"
        >
          <Save className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{isSaving ? "Сохранение конфигурации..." : "Сохранить конфигурацию"}</span>
        </button>

        <button
          type="button"
          onClick={handleTriggerBackup}
          disabled={isBackingUp}
          className="flex items-center gap-2.5 backdrop-blur-md bg-transparent hover:bg-white/[0.08] border border-white/25 text-white px-5 py-3 rounded-2xl text-sm font-semibold transition-all"
        >
          <Database className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{isBackingUp ? "Сжатие и отправка архива..." : "Тестовый запуск бэкапа в Telegram"}</span>
        </button>
      </div>
    </div>
  );
};
export default SystemAdminProxySection;

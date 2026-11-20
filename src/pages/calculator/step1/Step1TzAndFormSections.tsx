import React from 'react';
import {
  User,
  Building2,
  Package,
  MapPin,
  Users,
  Banknote,
  Tag,
  Sparkles,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  FileText,
  UploadCloud,
  FileCheck,
  ExternalLink,
  Bot,
  Send,
  Link2,
  X
} from 'lucide-react';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import AudioField from '@/components/AudioField';
import MiniAudioField from '@/components/MiniAudioField';
import { CitySearchSelect } from '@/components/CitySearchSelect';
import { CONTACT_TYPES } from '@/constants/contactTypes';
import { SALARY_PRESETS, Step1FormData, UploadedStep1File } from './step1Constants';

interface Step1TzAndFormSectionsProps {
  formData: Step1FormData;
  setFormData: React.Dispatch<React.SetStateAction<Step1FormData>>;
  tzViewMode: 'edit' | 'markdown';
  setTzViewMode: React.Dispatch<React.SetStateAction<'edit' | 'markdown'>>;
  aiVoiceText: string;
  setAiVoiceText: React.Dispatch<React.SetStateAction<string>>;
  isAiProcessing: boolean;
  aiParsedSummary: string | null;
  uploadedFile: UploadedStep1File | null;
  setUploadedFile: React.Dispatch<React.SetStateAction<UploadedStep1File | null>>;
  isUploadingDoc: boolean;
  isRecognizingDoc: boolean;
  isRecognizingDocTz: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setIsGoogleDocModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleRecognizeDocTz: () => void;
  handleProcessVoiceWithAI: (text: string) => void;
  handleGenerateDetailedTz: () => void;
  citiesWithSalary: Array<{ id: string | number; name: string; avg_salary: number | null }>;
  citiesLoading: boolean;
  handleCitySelect: (cityName: string, avgSalary: number | null) => void;
  isContactValid: boolean;
  parsedEmployees: number;
  parsedSalary: number;
  currentMonthlyFot: number;
  currentAnnualFot: number;
  isPromoChecking: boolean;
  promoResult: any;
  handlePromoChange: (raw: string) => void;
  updateLead: (patch: Record<string, any>) => void;
}

export const Step1TzAndFormSections: React.FC<Step1TzAndFormSectionsProps> = ({
  formData,
  setFormData,
  tzViewMode,
  setTzViewMode,
  aiVoiceText,
  setAiVoiceText,
  isAiProcessing,
  aiParsedSummary,
  uploadedFile,
  setUploadedFile,
  isUploadingDoc,
  isRecognizingDoc,
  isRecognizingDocTz,
  fileInputRef,
  handleFileUpload,
  setIsGoogleDocModalOpen,
  handleRecognizeDocTz,
  handleProcessVoiceWithAI,
  handleGenerateDetailedTz,
  citiesWithSalary,
  citiesLoading,
  handleCitySelect,
  isContactValid,
  parsedEmployees,
  parsedSalary,
  currentMonthlyFot,
  currentAnnualFot,
  isPromoChecking,
  promoResult,
  handlePromoChange,
  updateLead
}) => {
  return (
    <>
      <div className="w-full mb-6 relative">
        <div className="rounded-2xl liquid-bubble-plate border border-amber-400/35 p-4 sm:p-6 shadow-2xl space-y-4 relative overflow-hidden">
          <span className="liquid-bubble-glare" />
          <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
          <Rivets />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-400/20 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                Техническое задание и параметры проекта
              </h3>
            </div>
            <span className="liquid-bubble-secondary relative overflow-hidden text-sm font-mono text-amber-300 px-3 py-1 rounded-full border border-amber-400/30 shrink-0 shadow-sm">
              <span className="liquid-bubble-glare" />
              <span className="relative z-10">Голос, текст или документ</span>
            </span>
          </div>

          <div className="space-y-2 relative z-10">
            <AudioField
              value={formData.functionality}
              viewMode={tzViewMode}
              onViewModeChange={setTzViewMode}
              onChange={(text) => {
                setFormData((prev) => ({
                  ...prev,
                  functionality: text,
                  product: !prev.product || prev.product === prev.functionality ? text : prev.product
                }));
                setAiVoiceText(text);
                sessionStorage.setItem('sav-calculator-tz', text);
                sessionStorage.setItem('sav-calculator-dictation', text);
                sessionStorage.setItem('sav-business-description', text);
                localStorage.setItem('sav_calculator_tz', text);
                localStorage.setItem('sav_calculator_tz_updated_at', String(Date.now()));
                updateLead({
                  functionality: text,
                  product:
                    !formData.product || formData.product === formData.functionality
                      ? text
                      : formData.product
                });
              }}
              placeholder="Например: Меня зовут Виктор, компания Альфа-Трейд, продаем металлопрокат в Москве. Контакт @victor_alfa. Автоматизируем отдел продаж из 3 менеджеров с зарплатой 80 000 руб. Нужно автономное веб-приложение на базе ИИ-агентов для квалификации лидов, автодожима в CRM и аудита договоров..."
              label="Расскажите про вашу компанию и продукт"
            />
          </div>

          <div className="p-3 sm:p-4 rounded-xl liquid-bubble-secondary border border-amber-400/35 relative overflow-hidden space-y-2.5 shadow-md">
            <span className="liquid-bubble-glare" />
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                  {isUploadingDoc ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  ) : uploadedFile ? (
                    <FileCheck className="w-4 h-4 text-amber-300" />
                  ) : (
                    <UploadCloud className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {uploadedFile
                      ? `Файл прикреплен: ${uploadedFile.name}`
                      : 'Прикрепить готовый документ ТЗ (PDF, DOCX, TXT, XLS)'}
                  </div>
                  <div className="text-sm text-amber-200/70">
                    Файл загружается в защищенную галерею для автоанализа нейросетью
                  </div>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileUpload}
                accept=".pdf,.docx,.doc,.txt,.rtf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.zip"
                className="hidden"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingDoc}
                  className="liquid-bubble-secondary relative overflow-hidden flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-amber-400/35 text-sm text-amber-200 hover:text-white font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02] active:scale-95"
                >
                  <span className="liquid-bubble-glare" />
                  <UploadCloud className="w-3.5 h-3.5 text-amber-400 relative z-10" />
                  <span className="relative z-10">{uploadedFile ? 'Заменить файл' : 'Выбрать файл'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsGoogleDocModalOpen(true)}
                  disabled={isUploadingDoc || isRecognizingDocTz}
                  className="liquid-bubble-secondary relative overflow-hidden flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-amber-400/35 text-sm text-amber-200 hover:text-white font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02] active:scale-95"
                  title="Подключить Google Docs, Google Sheets или файл по ссылке"
                >
                  <span className="liquid-bubble-glare" />
                  <Link2 className="w-3.5 h-3.5 text-amber-400 relative z-10" />
                  <span className="relative z-10">Ссылка на Google Docs / файл</span>
                </button>

                {uploadedFile && (
                  <>
                    <button
                      type="button"
                      onClick={handleRecognizeDocTz}
                      disabled={isRecognizingDocTz || isRecognizingDoc}
                      className="liquid-bubble-gold relative overflow-hidden flex-1 sm:flex-none px-3.5 py-2 rounded-xl font-medium text-amber-950 border border-amber-400/45 shadow-[0_0_12px_rgba(231,199,104,0.35)] active:scale-95 hover:scale-[1.02] transition-all flex items-center justify-center gap-1.5 text-sm cursor-pointer disabled:opacity-50"
                    >
                      <span className="liquid-bubble-glare" />
                      {isRecognizingDocTz ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin relative z-10" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-amber-950 relative z-10" />
                      )}
                      <span className="relative z-10">
                        {isRecognizingDocTz ? 'Распознавание ТЗ...' : 'Распознать и заполнить ТЗ'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setUploadedFile(null);
                        setFormData((prev) => ({
                          ...prev,
                          uploadedDocUrl: '',
                          uploadedDocName: ''
                        }));
                      }}
                      className="liquid-bubble-secondary relative overflow-hidden px-3 py-2 rounded-xl border border-white/20 text-zinc-300 hover:text-white transition-all text-sm flex items-center justify-center gap-1 cursor-pointer hover:scale-[1.02] active:scale-95"
                      title="Удалить прикрепленный файл"
                    >
                      <span className="liquid-bubble-glare" />
                      <X className="w-3.5 h-3.5 relative z-10" />
                      <span className="relative z-10">Удалить</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {uploadedFile && (
              <div className="pt-2 border-t border-white/10 flex items-center gap-2 overflow-hidden text-sm relative z-10">
                <span className="text-amber-200/80 shrink-0">Ссылка на файл:</span>
                <a
                  href={uploadedFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:text-amber-200 underline truncate flex items-center gap-1 font-mono"
                >
                  <span className="truncate">{uploadedFile.url}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 relative z-10">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleProcessVoiceWithAI(formData.functionality || aiVoiceText)}
                disabled={isAiProcessing || (!formData.functionality.trim() && !aiVoiceText.trim() && !uploadedFile)}
                className="liquid-bubble-gold relative overflow-hidden px-4 py-2 rounded-xl font-bold text-amber-950 border border-amber-400/45 shadow-[0_0_15px_rgba(231,199,104,0.4)] hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 text-sm cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                <span className="liquid-bubble-glare" />
                {isAiProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                ) : (
                  <Bot className="w-4 h-4 text-amber-950 relative z-10" />
                )}
                <span className="relative z-10">🤖 ИИ-заполнение калькулятора</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateDetailedTz}
                disabled={isAiProcessing}
                className="liquid-bubble-secondary relative overflow-hidden px-4 py-2 rounded-xl font-semibold text-amber-200 hover:text-white border border-amber-400/40 transition-all flex items-center gap-2 text-sm cursor-pointer shadow-[0_0_12px_rgba(231,199,104,0.2)] hover:scale-[1.02] active:scale-95"
              >
                <span className="liquid-bubble-glare" />
                <Sparkles className="w-4 h-4 text-amber-400 relative z-10" />
                <span className="relative z-10">✨ ИИ: Составить подробное ТЗ</span>
              </button>
            </div>
          </div>

          {aiParsedSummary && !isAiProcessing && (
            <div className="liquid-bubble-plate relative overflow-hidden flex items-start gap-2.5 text-sm text-zinc-200 border border-amber-400/35 p-3 rounded-xl">
              <span className="liquid-bubble-glare" />
              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 relative z-10" />
              <div className="relative z-10">
                <span className="text-amber-300 font-semibold">ИИ распознал параметры: </span>
                <span>{aiParsedSummary}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full items-start">
        <div className="lg:col-span-7 rounded-2xl liquid-bubble-plate border border-amber-400/35 p-5 sm:p-6 shadow-2xl relative space-y-4 overflow-hidden">
          <span className="liquid-bubble-glare" />
          <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
          <Rivets />
          <div className="relative z-10 mb-2">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-400" />
              <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                Реквизиты проекта и контакты для связи
              </span>
            </h3>
            <p className="text-sm text-zinc-300 mt-0.5">
              Укажите контактное лицо, название компании, сферу деятельности и контакт для КП
            </p>
          </div>

          <div className="space-y-1.5 relative z-10">
            <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span>ФИО контактного лица *</span>
            </label>
            <MiniAudioField
              value={formData.fullName}
              onChange={(val) => {
                setFormData((prev) => ({ ...prev, fullName: val }));
                updateLead({ full_name: val });
              }}
              placeholder="Например: Иван Васильев"
            />
          </div>

          <div className="space-y-1.5 relative z-10">
            <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Компания или название проекта *</span>
            </label>
            <MiniAudioField
              value={formData.company}
              onChange={(val) => {
                setFormData((prev) => ({ ...prev, company: val }));
                sessionStorage.setItem('sav-company-name', val);
                updateLead({ project: val });
              }}
              placeholder="Например: ООО МеталлПром"
            />
          </div>

          <div className="space-y-1.5 relative z-10">
            <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-amber-400" />
              <span>Продукт или услуга *</span>
            </label>
            <MiniAudioField
              value={formData.product}
              onChange={(val) => {
                setFormData((prev) => ({ ...prev, product: val }));
                updateLead({ product: val });
              }}
              placeholder="Например: Оптовая продажа металлопроката и крепежа"
            />
          </div>

          <div className="space-y-1.5 relative z-10">
            <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>Город присутствия со средней зарплатой *</span>
            </label>
            <CitySearchSelect
              cities={citiesWithSalary}
              value={formData.city}
              onChange={handleCitySelect}
              isLoading={citiesLoading}
              placeholder="Выберите или начните ввод города из базы..."
            />
          </div>

          <div className="p-4 rounded-xl liquid-bubble-plate border border-amber-400/35 space-y-3 relative overflow-hidden shadow-lg">
            <span className="liquid-bubble-glare" />
            <div className="flex items-center justify-between relative z-10">
              <label className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-amber-400" />
                <span>Контакт для бесплатного аудита *</span>
              </label>
              <span className="liquid-bubble-secondary relative overflow-hidden text-sm text-amber-300/90 font-mono px-2 py-0.5 rounded-full border border-amber-400/30">
                <span className="liquid-bubble-glare" />
                <span className="relative z-10">Обязательно</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 relative z-10">
              {CONTACT_TYPES.map((ct) => {
                const Icon = ct.icon;
                const isSelected = formData.contactType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, contactType: ct.id }))}
                    className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-sm font-medium transition-all cursor-pointer relative overflow-hidden hover:scale-[1.02] active:scale-95 ${
                      isSelected
                        ? 'liquid-bubble-gold border-amber-400 text-amber-950 shadow-[0_0_12px_rgba(231,199,104,0.4)] font-bold'
                        : 'liquid-bubble-secondary border-white/10 text-zinc-300 hover:text-white hover:border-amber-400/30'
                    }`}
                  >
                    <span className="liquid-bubble-glare" />
                    <Icon className={`w-4 h-4 relative z-10 ${isSelected ? 'text-amber-950' : 'text-zinc-300'}`} />
                    <span className="relative z-10">{ct.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 relative z-10">
              <input
                type="text"
                value={formData.contactValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData((prev) => ({ ...prev, contactValue: val }));
                  updateLead({ phone: val });
                }}
                placeholder={(CONTACT_TYPES.find((c) => c.id === formData.contactType) || CONTACT_TYPES[0]).placeholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/15 focus:border-amber-300 text-white font-mono text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 transition-all placeholder:font-sans placeholder:text-zinc-500"
              />
              {!isContactValid && formData.contactValue.length > 0 && (
                <div className="text-sm text-amber-300/80">
                  Пожалуйста, укажите корректный контакт для связи
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-1 relative z-10">
              <label className="text-sm font-semibold text-amber-200 flex items-center justify-between">
                <span>Комментарий или задачи автоматизации</span>
                <span className="text-sm text-amber-200/60 font-sans">Опционально</span>
              </label>
              <textarea
                rows={3}
                value={formData.comment}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData((prev) => ({ ...prev, comment: val }));
                  sessionStorage.setItem('sav-calculator-comment', val);
                }}
                placeholder="Опишите ваши ключевые пожелания или текущие сложности в отделе продаж..."
                className="w-full p-3 rounded-xl border border-white/20 bg-black/70 text-white placeholder-white/40 text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all resize-y leading-relaxed"
              />
            </div>

            <div className="pt-2 border-t border-amber-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm text-amber-200/90 relative z-10">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span>
                  Прямой контакт руководителя:{' '}
                  <a
                    href="https://t.me/shishkarnem"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-amber-300 underline hover:text-white"
                  >
                    @shishkarnem
                  </a>{' '}
                  (Архитектор SAV AI)
                </span>
              </div>
              <span className="text-amber-400/60 hidden sm:inline">24/7 экспресс-аудит</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl liquid-bubble-plate border border-amber-400/35 p-5 sm:p-6 shadow-2xl relative overflow-hidden">
            <span className="liquid-bubble-glare" />
            <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
            <Rivets />
            <div className="relative z-10 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                  Штат и зарплатный фонд отдела
                </span>
              </h3>
              <p className="text-sm text-zinc-300 mt-0.5">
                Количество функций ИИ-приложения строго равно числу заменяемых сотрудников
              </p>
            </div>

            <div className="space-y-4 relative z-10">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>Численность отдела (заменяемые сотрудники) *</span>
                  </label>
                  <span className="text-sm font-mono text-amber-300 liquid-bubble-secondary px-2 py-0.5 rounded border border-amber-400/20">
                    Мин. 2 чел.
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={formData.employeeCount}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '');
                      setFormData((prev) => ({ ...prev, employeeCount: clean }));
                    }}
                    placeholder="2"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-amber-300 text-white font-mono text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 transition-all"
                  />

                  <div className="flex items-center gap-1">
                    {[2, 3, 5, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, employeeCount: String(num) }))}
                        className={`px-2.5 py-2 text-sm rounded-xl font-mono transition-all border cursor-pointer relative overflow-hidden hover:scale-105 active:scale-95 ${
                          parseInt(formData.employeeCount) === num
                            ? 'liquid-bubble-gold border-amber-400 text-amber-950 font-bold shadow-[0_0_8px_rgba(231,199,104,0.4)]'
                            : 'liquid-bubble-secondary border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <span className="liquid-bubble-glare" />
                        <span className="relative z-10">{num}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-amber-400" />
                    <span>Средняя зарплата 1 сотрудника *</span>
                  </label>
                  <span className="text-sm font-mono text-zinc-400">В рублях / мес.</span>
                </div>

                <input
                  type="text"
                  value={formData.averageSalary}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^\d\s]/g, '');
                    setFormData((prev) => ({ ...prev, averageSalary: clean }));
                  }}
                  placeholder="65 000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-amber-300 text-white font-mono text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 transition-all"
                />

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SALARY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, averageSalary: String(preset) }))}
                      className={`px-2.5 py-1 text-sm rounded-lg font-mono transition-all border cursor-pointer relative overflow-hidden hover:scale-105 active:scale-95 ${
                        parseInt(formData.averageSalary.replace(/\s+/g, '')) === preset
                          ? 'liquid-bubble-gold border-amber-400 text-amber-950 font-bold shadow-[0_0_8px_rgba(231,199,104,0.35)]'
                          : 'liquid-bubble-secondary border-white/10 text-zinc-300 hover:text-white'
                      }`}
                    >
                      <span className="liquid-bubble-glare" />
                      <span className="relative z-10">{(preset / 1000).toFixed(0)}к ₽</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl liquid-bubble-plate border border-amber-400/40 relative overflow-hidden flex items-center justify-between shadow-lg">
                <span className="liquid-bubble-glare" />
                <Rivets />
                <div className="relative z-10">
                  <div className="text-sm text-amber-200/80 font-medium">Текущий ФОТ отдела:</div>
                  <div className="text-sm font-mono text-zinc-300">
                    {parsedEmployees} сотр. × {parsedSalary.toLocaleString('ru-RU')} ₽
                  </div>
                </div>
                <div className="text-right relative z-10">
                  <div className="text-base sm:text-lg font-bold font-mono text-amber-300">
                    {currentMonthlyFot.toLocaleString('ru-RU')} ₽ / мес
                  </div>
                  <div className="text-sm text-amber-200/70 font-mono">
                    {currentAnnualFot.toLocaleString('ru-RU')} ₽ / год
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl liquid-bubble-plate border border-amber-400/35 p-5 shadow-2xl relative overflow-hidden">
            <span className="liquid-bubble-glare" />
            <RealisticSmokeBackdrop speed="normal" opacity={0.35} className="-top-4 -left-4 w-[calc(100%+32px)] h-[60px]" />
            <Rivets />
            <div className="relative z-10 flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-white flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-amber-400" />
                <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                  Промокод на скидку 5% (опционально)
                </span>
              </label>
              {isPromoChecking && <Loader2 className="w-4 h-4 animate-spin text-amber-400" />}
            </div>

            <div className="space-y-2 relative z-10">
              <input
                type="text"
                value={formData.promoCode}
                onChange={(e) => handlePromoChange(e.target.value)}
                placeholder="Введите промокод (например: START, SAV2026)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-amber-300 text-white font-mono text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 transition-all placeholder:normal-case"
              />

              {formData.promoCode.trim().length > 0 && (
                <>
                  {isPromoChecking ? (
                    <div className="p-3 rounded-xl text-sm border border-amber-400/30 liquid-bubble-secondary relative overflow-hidden text-amber-200 flex items-center gap-2">
                      <span className="liquid-bubble-glare" />
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0 relative z-10" />
                      <span className="relative z-10">Проверка промокода в базе партнёров...</span>
                    </div>
                  ) : promoResult?.isValid ? (
                    <div className="p-3 rounded-xl text-sm border border-amber-400/50 liquid-bubble-secondary relative overflow-hidden text-amber-200 flex items-center gap-2 shadow-[0_0_12px_rgba(231,199,104,0.25)]">
                      <span className="liquid-bubble-glare" />
                      <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 relative z-10" />
                      <span className="relative z-10">
                        {promoResult.partnerName
                          ? `Промокод партнёра: ${promoResult.partnerName} (скидка ${promoResult.discountPercent}%)`
                          : `Промокод подтверждён (скидка ${promoResult.discountPercent}%)`}
                      </span>
                    </div>
                  ) : promoResult && !promoResult.isValid ? (
                    <div className="p-3 rounded-xl text-sm border border-white/20 liquid-bubble-secondary relative overflow-hidden text-zinc-300 flex items-center gap-2">
                      <span className="liquid-bubble-glare" />
                      <ShieldAlert className="w-4 h-4 text-zinc-400 shrink-0 relative z-10" />
                      <span className="relative z-10">Промокод «{formData.promoCode}» не найден в базе партнёров</span>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

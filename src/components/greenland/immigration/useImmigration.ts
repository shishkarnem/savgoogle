import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { UserRole } from '@/types';
import { generateResidentCardCanvas } from '@/utils/cardGenerator';
import { protalkDb } from '@/integrations/protalk/client';
import { TelegramProfile } from '@/hooks/useTelegramUser';
import {
  DEFAULT_PSEUDONYMS,
  ExistingRegistration,
  GOOGLE_FORM_URL,
  GOOGLE_SCRIPT_URL,
} from './immigrationHelpers';

export function useImmigration(tgProfile?: TelegramProfile | null) {
  const navigate = useNavigate();
  const location = useLocation();
  const profilePath = location.pathname.startsWith('/partner') ? '/partner/profile' : '/greenland/profile';
  const [step, setStep] = useState<'form' | 'processing' | 'card'>('form');
  const [role, setRole] = useState<UserRole>(UserRole.RESIDENT);
  const [pseudonymOptions, setPseudonymOptions] = useState<string[]>(DEFAULT_PSEUDONYMS);

  const [partnerReg, setPartnerReg] = useState<ExistingRegistration | null>(null);
  const [expertReg, setExpertReg] = useState<ExistingRegistration | null>(null);
  const [regLoading, setRegLoading] = useState(true);
  const [showFormPartner, setShowFormPartner] = useState(false);
  const [showFormExpert, setShowFormExpert] = useState(false);

  const [resFio, setResFio] = useState('');
  const [resPromo, setResPromo] = useState('');

  const [expFio, setExpFio] = useState('');
  const [expPromo, setExpPromo] = useState('');
  const [expPseudonym, setExpPseudonym] = useState('');
  const [expPseudonymCustom, setExpPseudonymCustom] = useState('');
  const [expTitle, setExpTitle] = useState('Dr.');
  const [expTools, setExpTools] = useState('');
  const [expSpheres, setExpSpheres] = useState('');
  const [expCases, setExpCases] = useState('');
  const [expOther, setExpOther] = useState('');

  const [generatedCode, setGeneratedCode] = useState('');
  const [promoError, setPromoError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [cardModalData, setCardModalData] = useState<{
    isOpen: boolean;
    dataUrl: string;
    galleryUrl: string;
    fileName: string;
  } | null>(null);

  const [authMode, setAuthMode] = useState<'register' | 'login'>(() => {
    return new URLSearchParams(window.location.search).get('tab') === 'login' ? 'login' : 'register';
  });

  const [resEmail, setResEmail] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resPassword, setResPassword] = useState('');
  const [resConfirmPassword, setResConfirmPassword] = useState('');
  const [showResPass, setShowResPass] = useState(false);

  const [expEmail, setExpEmail] = useState('');
  const [expPhone, setExpPhone] = useState('');
  const [expPassword, setExpPassword] = useState('');
  const [expConfirmPassword, setExpConfirmPassword] = useState('');
  const [showExpPass, setShowExpPass] = useState(false);
  const [expAvatar, setExpAvatar] = useState<string>('');

  const [authError, setAuthError] = useState('');

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'login') {
      setAuthMode('login');
    }
  }, [location.search]);

  const telegramId = tgProfile?.telegram_id || '';
  const telegramUsername = tgProfile?.username ? `@${tgProfile.username}` : '';

  useEffect(() => {
    const checkRegistration = async () => {
      if (typeof window !== 'undefined' && localStorage.getItem('sav_user_logged_out') === 'true') {
        setRegLoading(false);
        return;
      }
      if (!telegramId) { setRegLoading(false); return; }
      const { data } = await protalkDb
        .from('partners')
        .select('type, fio, promo, telegram, pseudonym, title, tools, spheres, cases, other, status, created_at')
        .eq('partner_code', telegramId)
        .order('created_at', { ascending: false });

      if (data && data.length > 0) {
        const partnerRow = data.find((r: any) => r.type === 'Партнер');
        const expertRow = data.find((r: any) => r.type === 'Эксперт');
        if (partnerRow) {
          setPartnerReg(partnerRow as ExistingRegistration);
          localStorage.setItem('sav_partner_registered', 'true');
          if (partnerRow.promo) localStorage.setItem('sav_partner_code', partnerRow.promo);
          window.dispatchEvent(new Event('partner-registered'));
        }
        if (expertRow) {
          setExpertReg(expertRow as ExistingRegistration);
          localStorage.setItem('sav_partner_registered', 'true');
          if (expertRow.promo) localStorage.setItem('sav_partner_code', expertRow.promo);
          window.dispatchEvent(new Event('partner-registered'));
        }
      }
      setRegLoading(false);
    };
    checkRegistration();
  }, [telegramId]);

  useEffect(() => {
    protalkDb.from('pseudonym_options' as any).select('value').order('created_at').then(({ data }) => {
      if (data && data.length > 0) {
        setPseudonymOptions(data.map((r: any) => r.value));
      }
    });
  }, []);

  useEffect(() => {
    if (tgProfile) {
      const tgName = [tgProfile.first_name, tgProfile.last_name].filter(Boolean).join(' ');
      if (tgName) {
        setResFio(prev => prev || tgName);
        setExpFio(prev => prev || tgName);
      }
    }
  }, [tgProfile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setAuthError('Размер файла не должен превышать 15 МБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const res = loadEvt.target?.result as string;
      if (res) setExpAvatar(res);
    };
    reader.readAsDataURL(file);

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('custom_name', `Avatar_Expert_${file.name}`);
      const up = await fetch('/api/files/upload', { method: 'POST', body: fd });
      const upData = await up.json();
      if (upData?.success && upData?.file) {
        const directUrl = upData.file.direct_url || upData.file.original_url || upData.file.full_url || upData.file.proxy_url;
        if (directUrl) setExpAvatar(directUrl);
      }
    } catch (err) {
      console.warn('Avatar background upload warning:', err);
    }
  };

  const prefillPartnerForm = (reg: ExistingRegistration) => {
    setResFio(reg.fio || '');
    setResPromo(reg.promo || '');
    setShowFormPartner(true);
  };

  const prefillExpertForm = (reg: ExistingRegistration) => {
    setExpFio(reg.fio || '');
    setExpPromo(reg.promo || '');
    setExpPseudonym(reg.pseudonym || '');
    setExpTitle(reg.title || 'Dr.');
    setExpTools(reg.tools || '');
    setExpSpheres(reg.spheres || '');
    setExpCases(reg.cases || '');
    setExpOther(reg.other || '');
    setShowFormExpert(true);
  };

  const validatePromo = async (promo: string): Promise<boolean> => {
    if (!promo.trim()) return true;
    try {
      const res = await fetch(`/api/v1/partners/check-promo?code=${encodeURIComponent(promo.trim())}&currentTgId=${telegramId || ''}`);
      const json = await res.json();
      if (json && !json.available) {
        setPromoError(json.message || 'Этот промокод уже занят. Придумайте другой.');
        return false;
      }
    } catch {
      const { data } = await protalkDb
        .from('partners')
        .select('id')
        .eq('promo', promo.toUpperCase())
        .limit(1);
      const isOwnPromo = (partnerReg?.promo === promo.toUpperCase()) || (expertReg?.promo === promo.toUpperCase());
      if (data && data.length > 0 && !isOwnPromo) {
        setPromoError('Этот промокод уже занят. Придумайте другой.');
        return false;
      }
    }
    setPromoError('');
    return true;
  };

  const sendToGoogleForm = async (formData: Record<string, string>) => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formUrl: GOOGLE_FORM_URL, ...formData }),
        signal: controller.signal
      }).catch(() => {}).finally(() => clearTimeout(timeout));
    } catch (e) {
      console.warn('Google Form submission error:', e);
    }
  };

  const saveToProTalkDb = async (data: any) => {
    try {
      const isRealTg = Boolean(telegramId && /^\d{6,15}$/.test(String(telegramId).trim()));
      const realTgId = isRealTg ? String(telegramId).trim() : null;
      const partnerId = data.partner_code || (isRealTg ? realTgId : Math.floor(10000000000 + Math.random() * 90000000000).toString());
      const newPartnerRecordId = `partners_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

      const rawTitle = (data.title || '').trim();
      let cleanPseudonym = (data.pseudonym || '').trim();
      if (rawTitle && cleanPseudonym && cleanPseudonym.toLowerCase().startsWith(rawTitle.toLowerCase())) {
        cleanPseudonym = cleanPseudonym.slice(rawTitle.length).replace(/^[\s.]+/, '').trim();
      }
      cleanPseudonym = cleanPseudonym.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s*/i, '').trim() || data.pseudonym || data.fio;

      await protalkDb.from('partners').insert({
        id: newPartnerRecordId,
        fio: data.fio,
        email: data.email || null,
        phone: data.phone || null,
        partner_code: partnerId,
        telegram_id: realTgId,
        promo: data.promo?.toUpperCase() || null,
        telegram: data.telegram || null,
        type: data.type,
        role: data.type === 'Эксперт' ? 'EXPERT' : 'RESIDENT',
        status: 'На проверке',
        pseudonym: cleanPseudonym || data.pseudonym || null,
        title: rawTitle || null,
        tools: data.tools || null,
        spheres: data.spheres || null,
        cases: data.cases || null,
        other: data.other || null,
        photo_url: data.photo_url || null,
        timestamp: new Date().toISOString(),
      });

      if (data.type === 'Эксперт' || data.role === 'EXPERT' || data.pseudonym) {
        try {
          const welcomeDesc = [
            data.cases ? `Кейсы и боты: ${data.cases}` : '',
            data.other ? data.other : '',
            !data.cases && !data.other && data.spheres ? `Специализация: ${data.spheres}` : ''
          ].filter(Boolean).join('\n\n') || 'Эксперт AI-GreenLand';

          await protalkDb.from('sav_experts').insert({
            id: `exp_${partnerId}`,
            pseudonym: cleanPseudonym || data.fio,
            greeting: rawTitle || 'Dr.',
            description: welcomeDesc,
            spheres: data.spheres || null,
            tools: data.tools || null,
            cases: data.cases || null,
            other_info: data.other || null,
            photo_url: data.photo_url || null,
            telegram: data.telegram || null,
            telegram_id: realTgId,
            status: 'pending',
          } as any);
        } catch (expErr) {
          console.warn('sav_experts insert warning:', expErr);
        }
      }

      if (data.email && data.password) {
        try {
          const resp = await fetch('/api/v1/auth/email-auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'register',
              email: data.email,
              phone: data.phone || undefined,
              password: data.password,
              telegram_id: realTgId,
              partner_code: partnerId,
              first_name: data.fio ? data.fio.split(' ')[0] : 'Партнер',
              last_name: data.fio ? data.fio.split(' ').slice(1).join(' ') : '',
            }),
          });
          const resData = await resp.json();
          if (resData.success) {
            if (resData.token) localStorage.setItem('sav_auth_token', resData.token);
            if (resData.profile) localStorage.setItem('sav_user_profile', JSON.stringify(resData.profile));
          }
        } catch (authErr) {
          console.warn('Backend email-auth register sync warning:', authErr);
        }
      }
    } catch (e) {
      console.error('BD ProTalk save error:', e);
    }
  };

  const handleResidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');
    setAuthError('');
    setIsSubmitting(true);

    if (!resEmail.trim()) {
      setAuthError('Пожалуйста, укажите адрес электронной почты');
      setIsSubmitting(false);
      return;
    }
    if (!resPhone.trim()) {
      setAuthError('Пожалуйста, укажите контактный номер телефона');
      setIsSubmitting(false);
      return;
    }
    if (!resPassword || resPassword.length < 6) {
      setAuthError('Пароль должен содержать не менее 6 символов');
      setIsSubmitting(false);
      return;
    }
    if (resPassword !== resConfirmPassword) {
      setAuthError('Введенные пароли не совпадают');
      setIsSubmitting(false);
      return;
    }

    const promoOk = await validatePromo(resPromo);
    if (!promoOk) { setIsSubmitting(false); return; }

    setStep('processing');

    const code = resPromo.trim() ? resPromo.toUpperCase() : `AI-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const isRealTg = Boolean(telegramId && /^\d{6,15}$/.test(String(telegramId).trim()));
    const finalPartnerId = isRealTg ? String(telegramId).trim() : Math.floor(10000000000 + Math.random() * 90000000000).toString();

    await sendToGoogleForm({
      'ФИО': resFio,
      'Email': resEmail,
      'Телефон': resPhone,
      'Код Партнера': finalPartnerId,
      'ПРОМОКОД': code,
      'Телеграм': telegramUsername,
      'Тип Регистрации': 'Партнер',
    });

    await saveToProTalkDb({
      fio: resFio,
      email: resEmail.trim(),
      phone: resPhone.trim(),
      password: resPassword,
      promo: code,
      telegram: telegramUsername,
      partner_code: finalPartnerId,
      type: 'Партнер',
    });

    let regPdf: { pdfUrl?: string; pdfId?: string; directCloudUrl?: string; filename?: string; pdfBase64?: string } | null = null;
    try {
      const { generateRegistrationPdf } = await import('@/utils/pdf/registrationPdf');
      regPdf = await generateRegistrationPdf({
        fio: resFio,
        isExpert: false,
        promo: code,
        email: resEmail.trim(),
        phone: resPhone.trim(),
        telegram: telegramUsername,
        telegramId: isRealTg ? String(telegramId).trim() : null,
        partnerId: finalPartnerId,
        downloadFile: false
      });
    } catch (pdfErr) {
      console.warn('Partner Liquid Glass PDF generation warning:', pdfErr);
    }

    try {
      await fetch('/api/v1/partners/register-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fio: resFio,
          email: resEmail.trim(),
          phone: resPhone.trim(),
          telegram: telegramUsername,
          telegramId: isRealTg ? String(telegramId).trim() : null,
          partnerId: finalPartnerId,
          promo: code,
          type: 'Партнер',
          role: 'RESIDENT',
          photo_url: null,
          pdfUrl: regPdf?.pdfUrl,
          pdfId: regPdf?.pdfId,
          directCloudUrl: regPdf?.directCloudUrl,
          pdfFilename: regPdf?.filename,
          pdfBase64: !regPdf?.pdfUrl ? regPdf?.pdfBase64 : undefined
        }),
      });
    } catch (notifErr) {
      console.warn('Admin notification error:', notifErr);
    }

    setGeneratedCode(code);
    localStorage.removeItem('sav_user_logged_out');
    localStorage.setItem('sav_partner_registered', 'true');
    localStorage.setItem('sav_partner_code', code);
    localStorage.setItem('sav_partner_id', finalPartnerId);
    window.dispatchEvent(new Event('partner-registered'));
    window.dispatchEvent(new Event('partner-login'));
    setIsSubmitting(false);
    setStep('card');
  };

  const handleExpertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');
    setAuthError('');
    setIsSubmitting(true);

    if (!expEmail.trim()) {
      setAuthError('Пожалуйста, укажите адрес электронной почты');
      setIsSubmitting(false);
      return;
    }
    if (!expPhone.trim()) {
      setAuthError('Пожалуйста, укажите контактный номер телефона');
      setIsSubmitting(false);
      return;
    }
    if (!expPassword || expPassword.length < 6) {
      setAuthError('Пароль должен содержать не менее 6 символов');
      setIsSubmitting(false);
      return;
    }
    if (expPassword !== expConfirmPassword) {
      setAuthError('Введенные пароли не совпадают');
      setIsSubmitting(false);
      return;
    }

    const promoOk = await validatePromo(expPromo);
    if (!promoOk) { setIsSubmitting(false); return; }

    setStep('processing');

    const code = expPromo.trim() ? expPromo.toUpperCase() : `AI-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const finalPseudonym = expPseudonym === 'Другое' ? expPseudonymCustom : expPseudonym;
    const isRealTg = Boolean(telegramId && /^\d{6,15}$/.test(String(telegramId).trim()));
    const finalPartnerId = isRealTg ? String(telegramId).trim() : Math.floor(10000000000 + Math.random() * 90000000000).toString();

    await sendToGoogleForm({
      'ФИО': expFio,
      'Email': expEmail,
      'Телефон': expPhone,
      'Код Партнера': finalPartnerId,
      'ПРОМОКОД': code,
      'Псевдоним': finalPseudonym,
      'Обращение': expTitle,
      'Инструменты': expTools,
      'Сферы': expSpheres,
      'Кейсы и боты': expCases,
      'Другое': expOther,
      'Тип Регистрации': 'Эксперт',
    });

    let finalAvatarUrl = expAvatar || null;
    if (expAvatar && expAvatar.startsWith('data:')) {
      try {
        const avRes = await fetch('/api/v1/partners/upload-avatar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dataUrl: expAvatar,
            telegram_id: isRealTg ? String(telegramId).trim() : null,
            email: expEmail.trim(),
            pseudonym: finalPseudonym,
          }),
        });
        const avJson = await avRes.json();
        if (avJson && avJson.success && avJson.photo_url) {
          finalAvatarUrl = avJson.photo_url;
        }
      } catch (avErr) {
        console.warn('Avatar upload error:', avErr);
      }
    }

    await saveToProTalkDb({
      fio: expFio,
      email: expEmail.trim(),
      phone: expPhone.trim(),
      password: expPassword,
      promo: code,
      telegram: telegramUsername,
      partner_code: finalPartnerId,
      type: 'Эксперт',
      pseudonym: finalPseudonym,
      title: expTitle,
      tools: expTools,
      spheres: expSpheres,
      cases: expCases,
      other: expOther,
      photo_url: finalAvatarUrl,
    });

    let expPdf: { pdfUrl?: string; pdfId?: string; directCloudUrl?: string; filename?: string; pdfBase64?: string } | null = null;
    try {
      const { generateRegistrationPdf } = await import('@/utils/pdf/registrationPdf');
      expPdf = await generateRegistrationPdf({
        fio: expFio,
        isExpert: true,
        promo: code,
        email: expEmail.trim(),
        phone: expPhone.trim(),
        telegram: telegramUsername,
        telegramId: isRealTg ? String(telegramId).trim() : null,
        partnerId: finalPartnerId,
        pseudonym: finalPseudonym,
        title: expTitle,
        spheres: expSpheres,
        tools: expTools,
        cases: expCases,
        other: expOther,
        photoUrl: finalAvatarUrl,
        downloadFile: false
      });
    } catch (pdfErr) {
      console.warn('Expert Liquid Glass PDF generation warning:', pdfErr);
    }

    try {
      await fetch('/api/v1/partners/register-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fio: expFio,
          email: expEmail.trim(),
          phone: expPhone.trim(),
          telegram: telegramUsername,
          telegramId: isRealTg ? String(telegramId).trim() : null,
          partnerId: finalPartnerId,
          promo: code,
          type: 'Эксперт',
          role: 'EXPERT',
          pseudonym: finalPseudonym,
          title: expTitle,
          tools: expTools,
          spheres: expSpheres,
          cases: expCases,
          other: expOther,
          photo_url: finalAvatarUrl,
          pdfUrl: expPdf?.pdfUrl,
          pdfId: expPdf?.pdfId,
          directCloudUrl: expPdf?.directCloudUrl,
          pdfFilename: expPdf?.filename,
          pdfBase64: !expPdf?.pdfUrl ? expPdf?.pdfBase64 : undefined
        }),
      });
    } catch (notifErr) {
      console.warn('Admin notification error:', notifErr);
    }

    setGeneratedCode(code);
    localStorage.removeItem('sav_user_logged_out');
    localStorage.setItem('sav_partner_registered', 'true');
    localStorage.setItem('sav_partner_code', code);
    localStorage.setItem('sav_partner_id', finalPartnerId);
    window.dispatchEvent(new Event('partner-registered'));
    window.dispatchEvent(new Event('partner-login'));
    setIsSubmitting(false);
    setStep('card');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const resp = await fetch('/api/v1/auth/email-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          email: loginIdentifier.trim(),
          password: loginPassword,
          telegram_id: telegramId || null,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Ошибка входа. Проверьте почту или логин и пароль.');
      }

      localStorage.removeItem('sav_user_logged_out');
      if (data.token) localStorage.setItem('sav_auth_token', data.token);
      if (data.profile) localStorage.setItem('sav_user_profile', JSON.stringify(data.profile));
      localStorage.setItem('sav_partner_registered', 'true');
      if (data.profile?.partner_code) localStorage.setItem('sav_partner_code', data.profile.partner_code);
      window.dispatchEvent(new Event('partner-registered'));
      window.dispatchEvent(new Event('partner-login'));

      const userRole = (data.profile?.role || '').toUpperCase();
      if (userRole === 'ADMIN') {
        navigate('/partner/admin');
      } else {
        navigate(profilePath);
      }
    } catch (err: any) {
      setLoginError(err.message || 'Ошибка авторизации');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotMessage('');
    setForgotLoading(true);
    try {
      const resp = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Не удалось отправить временный пароль');
      }
      setForgotMessage(data.message || 'Временный пароль успешно отправлен на вашу почту.');
    } catch (err: any) {
      setForgotError(err.message || 'Ошибка при отправке запроса на сброс пароля');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleDownloadCard = async () => {
    setIsDownloading(true);
    try {
      const cardFio = role === UserRole.RESIDENT ? resFio : expFio;
      const cardPromo = generatedCode || 'RESIDENT';
      const cardRank = role === UserRole.RESIDENT ? 'Резидент' : 'Архитектор';
      const cardType = role === UserRole.RESIDENT ? 'Партнер' : 'Эксперт';

      const canvas = await generateResidentCardCanvas({
        fio: cardFio,
        promo: cardPromo,
        rank: cardRank,
        type: cardType
      });
      const localDataUrl = canvas.toDataURL('image/png');
      const fileName = `AI-GreenLand-Card-${cardPromo}.png`;

      canvas.toBlob(async (blob) => {
        let galleryUrl = '';
        if (blob) {
          try {
            const fd = new FormData();
            fd.append('file', blob, fileName);
            fd.append('custom_name', fileName);
            const upRes = await fetch('/api/files/upload', {
              method: 'POST',
              body: fd
            });
            const upData = await upRes.json();
            if (upData?.file) {
              galleryUrl = upData.file.direct_url || upData.file.original_url || upData.file.full_url || upData.file.proxy_url;
            }
          } catch (e) {
            console.warn('Gallery upload non-blocking error:', e);
          }
        }

        const link = document.createElement('a');
        link.download = fileName;
        link.href = localDataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setCardModalData({
          isOpen: true,
          dataUrl: localDataUrl,
          galleryUrl: galleryUrl || localDataUrl,
          fileName
        });

        setIsDownloading(false);
      }, 'image/png');
    } catch (error) {
      console.error('Failed to generate card', error);
      setIsDownloading(false);
    }
  };

  return {
    navigate, profilePath, step, role, setRole, pseudonymOptions,
    partnerReg, expertReg, regLoading, showFormPartner, showFormExpert,
    resFio, setResFio, resPromo, setResPromo,
    expFio, setExpFio, expPromo, setExpPromo, expPseudonym, setExpPseudonym,
    expPseudonymCustom, setExpPseudonymCustom, expTitle, setExpTitle,
    expTools, setExpTools, expSpheres, setExpSpheres, expCases, setExpCases, expOther, setExpOther,
    generatedCode, promoError, setPromoError, isSubmitting, cardRef, isDownloading,
    cardModalData, setCardModalData, authMode, setAuthMode,
    resEmail, setResEmail, resPhone, setResPhone, resPassword, setResPassword,
    resConfirmPassword, setResConfirmPassword, showResPass, setShowResPass,
    expEmail, setExpEmail, expPhone, setExpPhone, expPassword, setExpPassword,
    expConfirmPassword, setExpConfirmPassword, showExpPass, setShowExpPass, expAvatar,
    authError, setAuthError, loginIdentifier, setLoginIdentifier,
    loginPassword, setLoginPassword, showLoginPass, setShowLoginPass, loginLoading, loginError, setLoginError,
    showForgotModal, setShowForgotModal, forgotEmail, setForgotEmail, forgotLoading,
    forgotMessage, setForgotMessage, forgotError, setForgotError,
    telegramId, telegramUsername,
    handleAvatarUpload, prefillPartnerForm, prefillExpertForm,
    handleResidentSubmit, handleExpertSubmit, handleLoginSubmit,
    handleForgotPasswordSubmit, handleDownloadCard,
  };
}

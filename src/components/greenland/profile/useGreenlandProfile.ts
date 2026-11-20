import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { generateResidentCardCanvas } from '@/utils/cardGenerator';
import { TelegramProfile } from '@/hooks/useTelegramUser';
import { protalkDb } from '@/integrations/protalk/client';

export function useGreenlandProfile(tgProfile: TelegramProfile | null) {
  const navigate = useNavigate();
  const location = useLocation();
  const adminPath = location.pathname.startsWith('/partner') ? '/partner/admin' : '/greenland/admin';
  const cardRef = useRef<HTMLDivElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'main' | 'treasury' | 'hq'>('main');
  const [partnerData, setPartnerData] = useState<any>(null);
  const [partnerProfileData, setPartnerProfileData] = useState<any>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [contractLinks, setContractLinks] = useState<any[]>([]);
  const [contractsOpen, setContractsOpen] = useState(false);
  const [referralData, setReferralData] = useState<any>(null);

  const [copiedSiteLink, setCopiedSiteLink] = useState(false);
  const [copiedBotLink, setCopiedBotLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);

  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editFio, setEditFio] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editTelegram, setEditTelegram] = useState<string>('');
  const [editTelegramId, setEditTelegramId] = useState<string>('');
  const [editPromo, setEditPromo] = useState<string>('');
  const [editCity, setEditCity] = useState<string>('');
  const [editRank, setEditRank] = useState<string>('Резидент');
  const [editType, setEditType] = useState<string>('Партнер');
  const [showExpertSection, setShowExpertSection] = useState<boolean>(false);
  const [editPseudonym, setEditPseudonym] = useState<string>('');
  const [editTitle, setEditTitle] = useState<string>('');
  const [editSpheres, setEditSpheres] = useState<string>('');
  const [editTools, setEditTools] = useState<string>('');
  const [editCases, setEditCases] = useState<string>('');
  const [editOther, setEditOther] = useState<string>('');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string>('');
  const [copiedAvatarUrl, setCopiedAvatarUrl] = useState<boolean>(false);
  const [copiedTgId, setCopiedTgId] = useState<boolean>(false);

  const [promoCheckStatus, setPromoCheckStatus] = useState<{ available: boolean; message: string } | null>(null);
  const [isCheckingPromo, setIsCheckingPromo] = useState<boolean>(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string>('');

  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPass, setShowCurrentPass] = useState<boolean>(false);
  const [showNewPass, setShowNewPass] = useState<boolean>(false);
  const [showConfirmPass, setShowConfirmPass] = useState<boolean>(false);
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);
  const [isSendingForgotPassword, setIsSendingForgotPassword] = useState<boolean>(false);
  const [passwordSuccessMsg, setPasswordSuccessMsg] = useState<string>('');
  const [passwordErrorMsg, setPasswordErrorMsg] = useState<string>('');
  const [forgotPasswordNotice, setForgotPasswordNotice] = useState<string>('');

  const [cardModalData, setCardModalData] = useState<{
    isOpen: boolean;
    dataUrl: string;
    galleryUrl: string;
    fileName: string;
  } | null>(null);

  const [savedAuthUser, setSavedAuthUser] = useState<any>(() => {
    try {
      const raw = localStorage.getItem('sav_user_profile');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const effectiveTgId = useMemo(() => {
    if (tgProfile?.telegram_id) return String(tgProfile.telegram_id).trim();
    const candidate = partnerData?.telegram_id || savedAuthUser?.telegram_id;
    if (candidate) {
      const str = String(candidate).trim();
      if (/^\d{6,10}$/.test(str)) return str;
    }
    return null;
  }, [tgProfile?.telegram_id, partnerData?.telegram_id, savedAuthUser?.telegram_id]);

  const isAdmin = useMemo(() => {
    const currentTgId = String(effectiveTgId || '').trim();
    if (currentTgId === '169262990') return true;
    if (savedAuthUser?.email === 'shishkarnem@gmail.com') return true;
    if (
      savedAuthUser?.role === 'ADMIN' ||
      savedAuthUser?.role === 'admin' ||
      savedAuthUser?.is_admin === 1 ||
      savedAuthUser?.is_admin === true
    ) return true;
    if (userRole === 'ADMIN' || userRole === 'admin' || userRole === 'СУПЕРАДМИН') return true;
    return false;
  }, [effectiveTgId, savedAuthUser, userRole]);

  const partnerId = useMemo(() => {
    if (partnerData?.partner_code && String(partnerData.partner_code).trim().length > 0) {
      return String(partnerData.partner_code).trim();
    }
    if (tgProfile?.telegram_id) {
      return String(tgProfile.telegram_id).trim();
    }
    if (savedAuthUser?.partner_code && String(savedAuthUser.partner_code).trim().length > 0) {
      return String(savedAuthUser.partner_code).trim();
    }
    const localId = localStorage.getItem('sav_partner_id');
    if (localId && localId.trim().length > 0) return localId.trim();

    const generated11 = String(Math.floor(10000000000 + Math.random() * 90000000000));
    localStorage.setItem('sav_partner_id', generated11);
    if (savedAuthUser) {
      try {
        const updated = { ...savedAuthUser, partner_code: generated11 };
        localStorage.setItem('sav_user_profile', JSON.stringify(updated));
      } catch {}
    }
    fetch('/api/v1/partners/update-id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: savedAuthUser?.email, partner_code: generated11 }),
    }).catch(() => {});
    return generated11;
  }, [tgProfile?.telegram_id, savedAuthUser, partnerData]);

  const siteReferralLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?ref${partnerId}`;
  }, [partnerId]);

  const botReferralLink = useMemo(() => {
    return `https://t.me/SAVPartnerBot?start=ref_${partnerId}`;
  }, [partnerId]);

  const fetchProfileDetails = async () => {
    try {
      const q = new URLSearchParams();
      if (effectiveTgId) q.append('tgId', String(effectiveTgId));
      if (savedAuthUser?.email) q.append('email', String(savedAuthUser.email));
      if (partnerId) q.append('id', String(partnerId));
      const savedPromo = localStorage.getItem('sav_partner_code');
      if (savedPromo) q.append('promo', savedPromo);

      const res = await fetch(`/api/v1/partners/profile-details?${q.toString()}`).catch(() => null);
      if (res && res.ok) {
        const json = await res.json();
        if (json.success) {
          if (json.partner) setPartnerData(json.partner);
          if (json.partner_profile) setPartnerProfileData(json.partner_profile);
          if (json.user?.role) setUserRole(json.user.role);
          if (json.partner?.role) setUserRole(json.partner.role);
          return;
        }
      }

      const { data: pData } = await protalkDb
        .from('partners')
        .select('*')
        .or(`partner_code.eq.${effectiveTgId || partnerId},telegram_id.eq.${effectiveTgId || partnerId},email.eq.${savedAuthUser?.email || '___NONE___'}`)
        .order('created_at', { ascending: false })
        .limit(1);

      if (pData && pData.length > 0) {
        setPartnerData(pData[0]);
      }

      const { data: ppData } = await protalkDb
        .from('partner_profile' as any)
        .select('*')
        .or(`telegram_id.eq.${effectiveTgId || partnerId},promo.eq.${savedPromo || '___NONE___'}`)
        .limit(1);

      if (ppData && ppData.length > 0) {
        setPartnerProfileData(ppData[0]);
      }
    } catch (e) {
      console.warn('Fetch profile details error:', e);
    }
  };

  useEffect(() => {
    fetchProfileDetails();

    const fetchContracts = async () => {
      try {
        const targetTg = effectiveTgId || partnerId;
        const targetEmail = savedAuthUser?.email;
        let query = protalkDb.from('contracts').select('*');
        if (targetTg && targetEmail) {
          query = query.or(`telegram_id.eq.${targetTg},email.eq.${targetEmail}`);
        } else if (targetTg) {
          query = query.eq('telegram_id', targetTg);
        } else if (targetEmail) {
          query = query.eq('email', targetEmail);
        } else {
          return;
        }
        const { data } = await query.order('created_at', { ascending: false });
        if (data) setContractLinks(data);
      } catch (err) {
        console.warn('Contracts fetch error:', err);
      }
    };
    fetchContracts();

    const fetchReferral = async () => {
      try {
        const targetTg = effectiveTgId || partnerId;
        const { data } = await protalkDb
          .from('referral_links')
          .select('*')
          .eq('partner_code', targetTg)
          .limit(1);
        if (data && data.length > 0) setReferralData(data[0]);
      } catch (e) {
        console.warn('Referral fetch error:', e);
      }
    };
    fetchReferral();
  }, [effectiveTgId, partnerId, savedAuthUser?.role]);

  const user = {
    name: partnerData?.fio || (partnerProfileData?.first_name ? `${partnerProfileData.first_name} ${partnerProfileData.last_name || ''}`.trim() : null) || savedAuthUser?.full_name || savedAuthUser?.partner_fio || savedAuthUser?.fio || tgProfile?.first_name || "Партнёр SAV",
    fio: partnerData?.fio || (partnerProfileData?.first_name ? `${partnerProfileData.first_name} ${partnerProfileData.last_name || ''}`.trim() : null) || savedAuthUser?.full_name || savedAuthUser?.partner_fio || savedAuthUser?.fio || (tgProfile ? `${tgProfile.first_name || ''} ${tgProfile.last_name || ''}`.trim() : "Партнёр SAV"),
    rank: partnerData?.rank || partnerProfileData?.rank || (partnerData?.type === 'Эксперт' ? 'Эксперт' : 'Резидент'),
    type: partnerData?.type || (userRole === 'EXPERT' ? 'Эксперт' : 'Партнер'),
    id: partnerData?.partner_code || (tgProfile?.telegram_id ? String(tgProfile.telegram_id) : null) || partnerId,
    promo: partnerData?.promo || partnerProfileData?.promo || savedAuthUser?.referral_code || savedAuthUser?.partner_code || savedAuthUser?.promo || localStorage.getItem('sav_partner_code') || tgProfile?.promo || "SAV_AI",
    balance: partnerProfileData?.balance || savedAuthUser?.balance || tgProfile?.balance || 0,
    referrals: partnerProfileData?.referrals || savedAuthUser?.referrals || tgProfile?.referrals || 0,
    missionsCompleted: partnerProfileData?.missions_completed || tgProfile?.missions_completed || 0,
    username: tgProfile?.username || savedAuthUser?.username || partnerData?.telegram?.replace('@', '') || partnerProfileData?.username || null,
    photoUrl: partnerData?.photo_url || partnerProfileData?.photo_url || savedAuthUser?.photo_url || tgProfile?.photo_url || null,
    telegramId: effectiveTgId || (partnerData?.telegram_id && /^\d{6,10}$/.test(String(partnerData.telegram_id).trim()) ? String(partnerData.telegram_id).trim() : null),
    telegram: partnerData?.telegram || '',
    email: partnerData?.email || savedAuthUser?.email || '',
    referralLink: siteReferralLink,
    phone: partnerData?.phone || savedAuthUser?.phone || '',
    city: partnerData?.city || '',
  };

  const isExpert = user.type === 'Эксперт' || userRole === 'EXPERT' || partnerData?.type === 'Эксперт' || editType === 'Эксперт';

  const handleOpenEditModal = () => {
    const userIsExpert = user.type === 'Эксперт' || userRole === 'EXPERT' || partnerData?.type === 'Эксперт';
    setEditFio(partnerData?.fio || user.fio || '');
    setEditEmail(partnerData?.email || savedAuthUser?.email || '');
    setEditPhone(partnerData?.phone || savedAuthUser?.phone || '');
    setEditTelegram(partnerData?.telegram || (user.username ? `@${user.username}` : ''));
    setEditTelegramId(partnerData?.telegram_id || user.telegramId || '');
    setEditPromo(partnerData?.promo || user.promo || '');
    setEditCity(partnerData?.city || '');
    setEditRank(partnerData?.rank || partnerProfileData?.rank || 'Резидент');
    setEditType(partnerData?.type || (userIsExpert ? 'Эксперт' : 'Партнер'));
    setShowExpertSection(Boolean(partnerData?.pseudonym || partnerData?.tools || partnerData?.cases || partnerData?.type === 'Эксперт'));
    setEditPseudonym(partnerData?.pseudonym || '');
    setEditTitle(partnerData?.title || '');
    setEditSpheres(partnerData?.spheres || '');
    setEditTools(partnerData?.tools || '');
    setEditCases(partnerData?.cases || '');
    setEditOther(partnerData?.other || partnerData?.expert_description || '');
    setEditPhotoUrl(user.photoUrl || '');
    setPromoCheckStatus(null);
    setSaveSuccessMsg('');
    setSaveErrorMsg('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccessMsg('');
    setPasswordErrorMsg('');
    setForgotPasswordNotice('');
    setShowEditModal(true);

    setTimeout(() => {
      if (editFormRef.current) {
        editFormRef.current.scrollTo({ top: 0, behavior: 'instant' });
      }
    }, 40);
  };

  useEffect(() => {
    if (!showEditModal) return;
    const clean = editPromo.trim();
    if (!clean || clean === (partnerData?.promo || user.promo)) {
      setPromoCheckStatus({ available: true, message: 'Текущий промокод' });
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingPromo(true);
      try {
        const res = await fetch(`/api/v1/partners/check-promo?code=${encodeURIComponent(clean)}&currentTgId=${user.telegramId}`);
        const data = await res.json();
        setPromoCheckStatus(data);
      } catch {
        setPromoCheckStatus({ available: true, message: 'Промокод свободен' });
      } finally {
        setIsCheckingPromo(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [editPromo, showEditModal, user.telegramId, partnerData?.promo]);

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setSaveErrorMsg('Размер файла не должен превышать 15 МБ');
      return;
    }

    setIsUploadingAvatar(true);
    setSaveErrorMsg('');
    setSaveSuccessMsg('');

    try {
      const reader = new FileReader();
      reader.onload = async (loadEvt) => {
        const base64Data = loadEvt.target?.result as string;
        if (!base64Data) {
          setIsUploadingAvatar(false);
          return;
        }

        try {
          const res = await fetch('/api/v1/partners/upload-avatar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              dataUrl: base64Data,
              telegram_id: editTelegramId.trim() || user.telegramId,
              email: editEmail.trim() || user.email,
              pseudonym: editPseudonym.trim()
            })
          });

          const data = await res.json();
          if (data.success && data.photo_url) {
            setEditPhotoUrl(data.photo_url);
            setSaveSuccessMsg('Аватарка успешно загружена и связана с базой данных!');
            setTimeout(() => setSaveSuccessMsg(''), 3000);
          } else {
            setEditPhotoUrl(base64Data);
          }
        } catch (uploadErr) {
          console.warn('Avatar server upload fallback:', uploadErr);
          setEditPhotoUrl(base64Data);
        } finally {
          setIsUploadingAvatar(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setIsUploadingAvatar(false);
      setSaveErrorMsg('Ошибка при выборе файла');
    }
  };

  const handleChangePassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPasswordErrorMsg('');
    setPasswordSuccessMsg('');
    setForgotPasswordNotice('');

    if (!newPassword || newPassword.length < 6) {
      setPasswordErrorMsg('Новый пароль должен содержать минимум 6 символов');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordErrorMsg('Новый пароль и подтверждение не совпадают');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/v1/partners/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: editEmail.trim() || user.email || savedAuthUser?.email,
          telegramId: editTelegramId.trim() || user.telegramId,
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim()
        })
      });

      const data = await res.json();
      if (data.success) {
        setPasswordSuccessMsg(data.message || 'Пароль для входа по email успешно сохранен!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setPasswordSuccessMsg(''), 5000);
      } else {
        setPasswordErrorMsg(data.error || 'Не удалось обновить пароль');
      }
    } catch {
      setPasswordErrorMsg('Ошибка подключения к серверу при обновлении пароля');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleForgotPassword = async () => {
    setPasswordErrorMsg('');
    setPasswordSuccessMsg('');
    setForgotPasswordNotice('');

    const targetEmail = editEmail.trim() || user.email || savedAuthUser?.email;
    if (!targetEmail || !targetEmail.includes('@')) {
      setPasswordErrorMsg('Укажите корректный Email в профиле для отправки пароля');
      return;
    }

    setIsSendingForgotPassword(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail })
      });

      const data = await res.json();
      if (data.success) {
        setForgotPasswordNotice(data.message || `Временный пароль успешно отправлен на ${targetEmail}`);
      } else {
        setPasswordErrorMsg(data.error || 'Не удалось отправить пароль на почту');
      }
    } catch {
      setPasswordErrorMsg('Ошибка соединения при отправке пароля');
    } finally {
      setIsSendingForgotPassword(false);
    }
  };

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (promoCheckStatus && !promoCheckStatus.available) {
      setSaveErrorMsg(promoCheckStatus.message || 'Этот промокод уже занят другим резидентом.');
      return;
    }

    setIsSavingProfile(true);
    setSaveSuccessMsg('');
    setSaveErrorMsg('');

    try {
      const tgCandidate = editTelegramId.trim() || (user.telegramId ? String(user.telegramId) : '');
      const cleanTargetTgId = /^\d{6,10}$/.test(tgCandidate) ? tgCandidate : null;

      if (cleanTargetTgId && cleanTargetTgId !== String(user.telegramId)) {
        await fetch('/api/v1/partners/update-id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            old_telegram_id: user.telegramId,
            new_telegram_id: cleanTargetTgId,
            email: editEmail.trim(),
            promo: editPromo.trim().toUpperCase()
          })
        }).catch(() => null);
      }

      const payload = {
        telegram_id: cleanTargetTgId,
        partner_code: partnerData?.partner_code || partnerId,
        email: editEmail.trim(),
        fio: editFio.trim(),
        phone: editPhone.trim(),
        city: editCity.trim(),
        rank: editRank.trim(),
        type: editType.trim(),
        telegram: editTelegram.trim(),
        promo: editPromo.trim().toUpperCase(),
        pseudonym: showExpertSection ? editPseudonym.trim() : '',
        title: showExpertSection ? editTitle.trim() : '',
        spheres: showExpertSection ? editSpheres.trim() : '',
        tools: showExpertSection ? editTools.trim() : '',
        cases: showExpertSection ? editCases.trim() : '',
        other: showExpertSection ? editOther.trim() : '',
        expert_description: showExpertSection ? (editOther.trim() || editCases.trim()) : '',
        photo_url: editPhotoUrl.trim()
      };

      const res = await fetch('/api/v1/partners/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccessMsg('Данные профиля успешно сохранены в базе данных!');
        if (data.partner) {
          setPartnerData(data.partner);
        } else {
          setPartnerData((prev: any) => ({ ...prev, ...payload }));
        }

        const updatedUser = {
          ...(savedAuthUser || {}),
          telegram_id: cleanTargetTgId,
          fio: editFio.trim(),
          full_name: editFio.trim(),
          email: editEmail.trim(),
          phone: editPhone.trim(),
          city: editCity.trim(),
          rank: editRank.trim(),
          type: editType.trim(),
          promo: editPromo.trim().toUpperCase(),
          photo_url: editPhotoUrl.trim()
        };
        try {
          localStorage.setItem('sav_user_profile', JSON.stringify(updatedUser));
          if (cleanTargetTgId) {
            localStorage.setItem('gl_tg_id', cleanTargetTgId);
          }
          if (editPromo.trim()) {
            localStorage.setItem('sav_partner_code', editPromo.trim().toUpperCase());
          }
        } catch {}
        setSavedAuthUser(updatedUser);

        setTimeout(() => {
          setShowEditModal(false);
          setSaveSuccessMsg('');
        }, 1500);
      } else {
        setSaveErrorMsg(data.error || 'Ошибка при сохранении профиля');
      }
    } catch (err: any) {
      console.error('Save profile error:', err);
      setSaveErrorMsg(err.message || 'Сетевая ошибка при сохранении');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleDownloadCard = async () => {
    setIsDownloading(true);

    try {
      const cardPromo = user.promo || 'RESIDENT';
      const canvas = await generateResidentCardCanvas({
        fio: user.fio || 'Резидент ИИ-Гренландии',
        promo: cardPromo,
        rank: user.rank || 'Резидент',
        type: user.type || 'Партнер'
      });

      canvas.toBlob(async (blob: Blob | null) => {
        if (!blob) {
          setIsDownloading(false);
          return;
        }

        const fileName = `AI-GreenLand-Card-${cardPromo}.png`;
        const localDataUrl = canvas.toDataURL('image/png');
        let galleryUrl = '';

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
          console.warn('Gallery auto-upload non-blocking error:', e);
        }

        const a = document.createElement('a');
        a.href = localDataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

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

  const handleLogout = () => {
    localStorage.setItem('sav_user_logged_out', 'true');
    localStorage.removeItem('sav_auth_token');
    localStorage.removeItem('sav_user_profile');
    localStorage.removeItem('sav_partner_registered');
    localStorage.removeItem('gl_tg_id');
    localStorage.removeItem('sav_partner_code');
    localStorage.removeItem('sav_user_role');
    localStorage.removeItem('gl_avatar_cache');
    window.dispatchEvent(new Event('partner-logout'));
    navigate('/partner/immigration?tab=login');
  };

  return {
    navigate, adminPath, cardRef, avatarInputRef, editFormRef,
    isDownloading, activeTab, setActiveTab, partnerData, partnerProfileData,
    contractLinks, contractsOpen, setContractsOpen, referralData,
    copiedSiteLink, setCopiedSiteLink, copiedBotLink, setCopiedBotLink, copiedPromo, setCopiedPromo,
    showEditModal, setShowEditModal,
    editFio, setEditFio, editEmail, setEditEmail, editPhone, setEditPhone,
    editTelegram, setEditTelegram, editTelegramId, setEditTelegramId,
    editPromo, setEditPromo, editCity, setEditCity, editRank, setEditRank, editType, setEditType,
    showExpertSection, editPseudonym, setEditPseudonym, editTitle, setEditTitle,
    editSpheres, setEditSpheres, editTools, setEditTools, editCases, setEditCases, editOther, setEditOther,
    editPhotoUrl, setEditPhotoUrl, copiedAvatarUrl, setCopiedAvatarUrl, copiedTgId, setCopiedTgId,
    isCheckingPromo, isUploadingAvatar, isSavingProfile, saveSuccessMsg, setSaveSuccessMsg, saveErrorMsg,
    currentPassword, setCurrentPassword, newPassword, setNewPassword, confirmPassword, setConfirmPassword,
    showCurrentPass, setShowCurrentPass, showNewPass, setShowNewPass, showConfirmPass, setShowConfirmPass,
    isChangingPassword, isSendingForgotPassword, passwordSuccessMsg, passwordErrorMsg, forgotPasswordNotice,
    cardModalData, setCardModalData, isAdmin, partnerId, siteReferralLink, botReferralLink,
    user, isExpert,
    handleOpenEditModal, handleAvatarFileSelect, handleChangePassword, handleForgotPassword,
    handleSaveProfileSubmit, handleDownloadCard, handleLogout,
  };
}

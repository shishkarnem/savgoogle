import { Router, Request, Response } from 'express';
import multer from 'multer';
import { getAll, getOne, runSql } from '../../db/database';
import {
  recognizeDocumentTzWithProTalk,
  runProTalkDocRecognitionFunction,
  generateCalculatorTzWithProTalk,
  parseVoiceCalculatorWithProTalk,
  matchExpertWithProTalk
} from '../../services/protalk';
import { processAuditSubmission } from '../../services/telegram';
import {
  getPublicAppBaseUrl,
  isValidPdfBuffer,
  normalizeFileUrl,
  saveBufferToGallery
} from '../../services/galleryStorageService';

const router = Router();
const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
});

function splitNumberedList(text: string | null | undefined): string[] {
  if (!text || typeof text !== 'string') return [];
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.flatMap((item: any) => splitNumberedList(String(item)));
      }
    } catch {}
  }

  if (/(?:^|\s+|\n+)\d+\.\s+/.test(trimmed)) {
    const rawParts = trimmed
      .split(/(?:^|\s+|\n+)(?=\d+\.\s+)/)
      .map(p => p.trim())
      .filter(p => p.length > 0);
    if (rawParts.length > 1 || (rawParts.length === 1 && /^\d+\.\s+/.test(rawParts[0]))) return rawParts;
  }

  if (trimmed.includes('\n')) {
    const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) return lines;
  }

  if (trimmed.includes(';') && trimmed.split(';').length >= 3) {
    return trimmed.split(';').map(s => s.trim()).filter(Boolean);
  }
  return [trimmed];
}

router.get('/tariffs', async (_req: Request, res: Response) => {
  try {
    const [tariffs, basePrices, coefficients] = await Promise.all([
      getAll('SELECT * FROM sav_price_tariffs ORDER BY price_month ASC'),
      getAll('SELECT * FROM sav_price_base ORDER BY price ASC'),
      getAll('SELECT * FROM sav_price_coefficients ORDER BY indicator ASC, coefficient ASC')
    ]);
    res.json({ success: true, tariffs, basePrices, coefficients });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/tariffs/calculate', async (req: Request, res: Response) => {
  try {
    const { sphere, category, segment, payment_type } = req.body;
    const [basePrices, coefficients] = await Promise.all([
      getAll('SELECT * FROM sav_price_base ORDER BY price ASC'),
      getAll('SELECT * FROM sav_price_coefficients')
    ]);

    const getCoef = (groupName: string, indicatorVal: string, defaultVal = 1.0): number => {
      const match = coefficients.find(
        (c: any) =>
          c.indicator?.trim().toLowerCase() === indicatorVal?.trim().toLowerCase() ||
          (c.option_name?.trim().toLowerCase() === groupName?.trim().toLowerCase() &&
            c.indicator?.trim().toLowerCase() === indicatorVal?.trim().toLowerCase())
      );
      return match ? Number(match.coefficient) : defaultVal;
    };

    const isOnetime = payment_type === 'onetime' || payment_type === 'Единоразово';
    const sphereName = sphere || 'Другое';
    const categoryName = category || 'Товары';
    const segmentName = segment || 'B2C';

    const categoryCoef = getCoef('Категория', categoryName, 1.0);
    const segmentCoef = getCoef('Сегмент', segmentName, 1.0);
    const sphereCoef = getCoef('Сфера', sphereName, 1.0);
    const totalMultiplier = categoryCoef * segmentCoef * sphereCoef;

    const calculatedPlans = basePrices.map((bp: any) => {
      const basePrice = Number(bp.price) || 0;
      const monthlyPrice = Math.round(basePrice * totalMultiplier);
      const onetimePrice = Math.round(monthlyPrice / 0.2);
      const finalPrice = isOnetime ? onetimePrice : monthlyPrice;

      return {
        id: bp.id,
        package: bp.tariff,
        tariffName: `SAV AI Продавец ${bp.tariff}`,
        basePrice,
        finalPrice,
        monthlyPrice,
        onetimePrice,
        priceMonth: finalPrice,
        paymentType: isOnetime ? 'onetime' : 'monthly',
        duration: bp.duration || '1 месяц',
        description: bp.description || '',
        features: bp.features ? splitNumberedList(bp.features) : [],
        messengerOptions: bp.messenger_options ? splitNumberedList(bp.messenger_options) : [],
        photoUrl: '',
        breakdown: {
          basePrice,
          categoryName,
          categoryCoef,
          segmentName,
          segmentCoef,
          sphereName,
          sphereCoef,
          totalMultiplier: Number(totalMultiplier.toFixed(4)),
          monthlyPrice,
          onetimePrice
        }
      };
    });

    res.json({
      success: true,
      sphere: sphereName,
      category: categoryName,
      segment: segmentName,
      paymentType: isOnetime ? 'onetime' : 'monthly',
      coefficients: { category: categoryCoef, segment: segmentCoef, sphere: sphereCoef, totalMultiplier: Number(totalMultiplier.toFixed(4)) },
      plans: calculatedPlans
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/departments/coefficients', async (_req: Request, res: Response) => {
  try {
    const departments = await getAll('SELECT * FROM sav_department_coefficients ORDER BY coefficient DESC');
    res.json({ success: true, departments });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/cities', async (_req: Request, res: Response) => {
  try {
    const cities = await getAll('SELECT * FROM sav_cities ORDER BY name ASC');
    res.json({ success: true, cities });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/departments/calculate-salary', async (req: Request, res: Response) => {
  try {
    const { city_name, department_name, employees_count, tariff_price } = req.body;
    const [cities, departments] = await Promise.all([
      getAll('SELECT * FROM sav_cities'),
      getAll('SELECT * FROM sav_department_coefficients')
    ]);
    const matchedCity = cities.find((c: any) => c.name?.toLowerCase() === (city_name || 'москва').toLowerCase()) || {
      name: 'Москва',
      avg_salary: 98500
    };
    const cityAvgSalary = Number(matchedCity.avg_salary) || 80000;
    const matchedDept = departments.find((d: any) => d.department_name?.toLowerCase() === (department_name || 'отдел продаж').toLowerCase()) || {
      department_name: 'Отдел продаж',
      coefficient: 1.15
    };
    const deptCoef = Number(matchedDept.coefficient) || 1.0;

    const count = Math.max(1, Number(employees_count) || 1);
    const monthlySalaryPerEmployee = Math.round(cityAvgSalary * deptCoef);
    const taxAndOverheadPerEmployee = Math.round(monthlySalaryPerEmployee * 0.3);
    const fullMonthlyCostPerEmployee = monthlySalaryPerEmployee + taxAndOverheadPerEmployee;
    const totalMonthlyCost = fullMonthlyCostPerEmployee * count;
    const totalAnnualCost = totalMonthlyCost * 12;

    const aiMonthlyPrice = Number(tariff_price) || 20000;
    const aiAnnualPrice = aiMonthlyPrice * 12;
    const monthlySavings = Math.max(0, totalMonthlyCost - aiMonthlyPrice);
    const annualSavings = Math.max(0, totalAnnualCost - aiAnnualPrice);

    res.json({
      success: true,
      city: matchedCity.name,
      city_avg_salary: cityAvgSalary,
      department: matchedDept.department_name,
      department_coefficient: deptCoef,
      employees_count: count,
      salary_per_employee: monthlySalaryPerEmployee,
      tax_overhead_per_employee: taxAndOverheadPerEmployee,
      full_monthly_cost_per_employee: fullMonthlyCostPerEmployee,
      total_monthly_cost: totalMonthlyCost,
      total_annual_cost: totalAnnualCost,
      ai_monthly_price: aiMonthlyPrice,
      ai_annual_price: aiAnnualPrice,
      monthly_savings: monthlySavings,
      annual_savings: annualSavings,
      roi_percent: aiMonthlyPrice > 0 ? Math.round((monthlySavings / aiMonthlyPrice) * 100) : 0,
      payback_months: totalMonthlyCost > 0 ? Number((aiMonthlyPrice / (totalMonthlyCost * 0.7)).toFixed(1)) : 0
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/recognize-doc', '/calculator/recognize-doc'], async (req: Request, res: Response) => {
  try {
    const { fileUrl, fileName, fileBase64, mimeType, text, uid, userInfo } = req.body;
    const userUid = uid || userInfo?.telegram_id || (req as any).user?.telegram_id || (req as any).user?.id;
    const result = await parseVoiceCalculatorWithProTalk(text || '', userUid ? String(userUid) : undefined, {
      fileUrl,
      fileName,
      fileBase64,
      mimeType
    });

    const compatibleData = {
      fullName: result.clientName,
      clientName: result.clientName,
      company: result.companyName,
      companyName: result.companyName,
      product: result.product,
      city: result.city,
      phone: result.phone,
      contact: result.phone,
      contactValue: result.phone,
      contactType: result.contactType,
      department: result.department,
      employeeCount: result.employeeCount,
      averageSalary: result.salaryPerEmployee,
      salaryPerEmployee: result.salaryPerEmployee,
      salaryExplicit: Boolean((result as any).salaryExplicit),
      cityAvgSalary: (result as any).cityAvgSalary ?? null,
      maintenance: result.hasSla ? 'Да' : 'Нет',
      hasSla: result.hasSla,
      functionality: result.functionality,
      technicalAssignment: result.functionality,
      text: result.functionality,
      promoCode: result.promoCode,
      summary: result.summary,
      comment: (result as any).comment || result.summary
    };

    res.json({ success: true, data: compatibleData, ...compatibleData });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/recognize-doc-tz', '/calculator/recognize-tz'], async (req: Request, res: Response) => {
  try {
    const { fileUrl, fileName, fileBase64, mimeType, text, uid, userUid, chat_id, userInfo } = req.body;
    const resolvedChatId = chat_id || (userUid ? (String(userUid).endsWith('_tz') ? String(userUid) : `${userUid}_tz`) : undefined);
    const resolvedUid = userUid || (chat_id ? String(chat_id).replace(/_tz$/i, '') : undefined) || uid || userInfo?.telegram_id;

    const result = await recognizeDocumentTzWithProTalk({
      fileUrl,
      fileName,
      fileBase64,
      mimeType,
      rawText: text || '',
      userUid: resolvedUid ? String(resolvedUid) : undefined,
      chat_id: resolvedChatId ? String(resolvedChatId) : undefined
    });

    res.json({
      success: true,
      product: result.product,
      functionality: result.functionality,
      technicalAssignment: result.technicalAssignment,
      summary: result.summary,
      comment: (result as any).comment || result.summary,
      companyName: result.companyName,
      company: result.companyName,
      clientName: (result as any).clientName || (result as any).fullName || 'Иван Иванов',
      fullName: (result as any).fullName || (result as any).clientName || 'Иван Иванов',
      city: (result as any).city || 'Москва',
      phone: (result as any).phone || (result as any).contactValue || '',
      contact: (result as any).phone || (result as any).contactValue || '',
      contactValue: (result as any).phone || (result as any).contactValue || '',
      contactType: (result as any).contactType || 'Telegram',
      employeeCount: (result as any).employeeCount || '2',
      salaryPerEmployee: (result as any).salaryPerEmployee || (result as any).averageSalary || '',
      averageSalary: (result as any).salaryPerEmployee || (result as any).averageSalary || '',
      salaryExplicit: Boolean((result as any).salaryExplicit),
      cityAvgSalary: (result as any).cityAvgSalary ?? null,
      department: result.department || 'Отдел продаж'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/run-doc-recognition', '/files/run-doc-recognition'], async (req: Request, res: Response) => {
  try {
    const { url, file_type, sheet_number, sheet_name, userUid, chat_id, uid, userInfo, log_url, log_chat_id, log_table, table } = req.body;
    if (!url) return res.status(400).json({ success: false, error: 'Ссылка на документ не указана' });

    const cleanUrl = String(url).trim().toLowerCase();
    if (cleanUrl.includes('disk.yandex') || cleanUrl.includes('yadi.sk')) {
      return res.status(400).json({ success: false, error: 'Ссылки на Яндекс Диск не поддерживаются для прямого чтения. Загрузите файл напрямую.' });
    }
    if (cleanUrl.includes('cloud.mail.ru')) {
      return res.status(400).json({ success: false, error: 'Ссылки на Облако Mail.ru не поддерживаются для прямого чтения. Загрузите файл напрямую.' });
    }

    const resolvedChatId = log_chat_id || chat_id || (userUid ? (String(userUid).endsWith('_tz') ? String(userUid) : `${userUid}_tz`) : undefined);
    const resolvedUid = userUid || (resolvedChatId ? String(resolvedChatId).replace(/_tz$/i, '') : undefined) || uid || userInfo?.telegram_id || '99346388151';

    const result = await runProTalkDocRecognitionFunction({
      url,
      file_type,
      sheet_number: sheet_number !== undefined ? Number(sheet_number) : 0,
      sheet_name: sheet_name || '',
      userUid: resolvedUid,
      log_url,
      log_chat_id: resolvedChatId || `${resolvedUid}_tz`,
      log_table: log_table || table || 'Лист1',
      table: table || log_table || 'Лист1'
    });

    if (!result.success) return res.status(400).json({ success: false, error: result.error || 'Не удалось извлечь текст' });
    res.json({ success: true, text: result.text, url, file_type: file_type || 'auto' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/calculator/voice-parse', '/parse-voice-calculator', '/calculator-voice-parse'], async (req: Request, res: Response) => {
  try {
    const { text, userInput, fileUrl, fileBase64, mimeType, fileName, uid, userUid, chat_id, userInfo } = req.body;
    const rawText = (text || userInput || '').trim();
    const resolvedChatId = chat_id || (userUid ? (String(userUid).endsWith('_tz') ? String(userUid) : `${userUid}_tz`) : undefined);
    const resolvedUid = userUid || (chat_id ? String(chat_id).replace(/_tz$/i, '') : undefined) || uid || userInfo?.telegram_id;

    const result = await parseVoiceCalculatorWithProTalk(rawText, resolvedUid ? String(resolvedUid) : undefined, {
      fileUrl,
      fileName,
      fileBase64,
      mimeType,
      chat_id: resolvedChatId ? String(resolvedChatId) : undefined
    });

    res.json({
      success: true,
      data: {
        fullName: result.clientName,
        clientName: result.clientName,
        company: result.companyName,
        companyName: result.companyName,
        product: result.product,
        city: result.city,
        phone: result.phone,
        contact: result.phone,
        contactValue: result.phone,
        contactType: result.contactType,
        department: result.department,
        employeeCount: result.employeeCount,
        averageSalary: result.salaryPerEmployee,
        salaryPerEmployee: result.salaryPerEmployee,
        salaryExplicit: Boolean((result as any).salaryExplicit),
        cityAvgSalary: (result as any).cityAvgSalary ?? null,
        maintenance: typeof result.hasSla === 'boolean' ? (result.hasSla ? 'Да' : 'Нет') : undefined,
        hasSla: result.hasSla,
        functionality: result.functionality,
        technicalAssignment: result.functionality,
        text: result.functionality,
        promoCode: result.promoCode,
        summary: result.summary,
        comment: (result as any).comment || result.summary
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/calculator/tz-gen', '/generate-tz', '/calculator-tz-gen', '/generate-tz-stream'], async (req: Request, res: Response) => {
  try {
    const { companyName, product, city, department, employeeCount, functionality, businessDescription, text, userUid, uid, userInfo, averageSalary, salary, avgSalary } = req.body;
    const cleanEmpCount = Math.max(1, parseInt(String(employeeCount)) || 2);
    const cleanSalary = Number(averageSalary || salary || avgSalary) || 68000;
    const resolvedUid = userUid || uid || userInfo?.telegram_id;

    const tzResult = await generateCalculatorTzWithProTalk({
      companyName,
      product,
      city,
      department,
      employeeCount: cleanEmpCount,
      averageSalary: cleanSalary,
      functionality: functionality || businessDescription || text || '',
      userUid: resolvedUid ? String(resolvedUid) : undefined
    });

    res.json({ success: true, tzText: tzResult.tzText, technicalAssignment: tzResult.tzText, summary: tzResult.summary, functionsList: tzResult.functionsList });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/calculator/expert-match', '/expert-match'], async (req: Request, res: Response) => {
  try {
    const { companyName, product, department, tzText, userUid, uid, userInfo } = req.body;
    const result = await matchExpertWithProTalk({
      companyName,
      product,
      department,
      tzText,
      userUid: userUid || uid || userInfo?.uid || userInfo?.chat_id || userInfo?.telegram_id
    });
    res.json({ success: true, ...result, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/calculator/upload-pdf', pdfUpload.single('file'), async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    let parsedCalcData = body.calculationData;
    if (typeof parsedCalcData === 'string') {
      try {
        parsedCalcData = JSON.parse(parsedCalcData);
      } catch {
        parsedCalcData = {};
      }
    }
    const { pdfBase64, filename, company, userUid, calculationType } = body;
    const calcId = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const rawName = String(filename || req.file?.originalname || `SAV_AI_Smeta_${Date.now()}.pdf`).trim();
    const fixedName = (() => {
      try {
        const dec = Buffer.from(rawName, 'latin1').toString('utf8');
        if (/[а-яА-ЯёЁ]/.test(dec) && !dec.includes('\uFFFD')) return dec;
      } catch {}
      return rawName;
    })();
    const fileNameClean = fixedName.toLowerCase().endsWith('.pdf') ? fixedName : `${fixedName}.pdf`;
    const cleanUid = userUid ? String(userUid).trim() : null;

    const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || req.get('host') || 'localhost:3000';
    const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const protocol = forwardedProto === 'https' || req.protocol === 'https' ? 'https' : 'http';
    const reqBaseUrl = getPublicAppBaseUrl(`${protocol}://${host}`);

    let pdfBuffer: Buffer | null = null;
    let base64Body = '';

    if (req.file?.buffer && req.file.buffer.length > 0) {
      pdfBuffer = req.file.buffer;
    } else {
      const rawBase64 = String(pdfBase64 || parsedCalcData?.pdfBase64 || '').trim();
      base64Body = rawBase64.includes('base64,') ? rawBase64.split('base64,')[1] : rawBase64;
      if (base64Body && base64Body.length > 50) {
        pdfBuffer = Buffer.from(base64Body, 'base64');
      }
    }

    if (!isValidPdfBuffer(pdfBuffer)) {
      return res.status(400).json({
        success: false,
        error: 'Переданный PDF-файл пуст или поврежден (отсутствует заголовок %PDF-)'
      });
    }

    const galleryResult = await saveBufferToGallery({
      buffer: pdfBuffer,
      filename: fileNameClean,
      mimeType: 'application/pdf',
      folderId: 5,
      ownerId: cleanUid || '169262990',
      description: `КП PDF: ${company || 'Клиент'}`,
      baseUrl: reqBaseUrl,
      preserveAlpha: false
    });

    const fallbackViewUrl = `${reqBaseUrl}/api/v1/ai/calculator/view-pdf/${calcId}`;
    const resolvedPdfUrl = galleryResult?.galleryUrl || fallbackViewUrl;
    const resolvedDirectUrl = galleryResult?.directCloudUrl || resolvedPdfUrl;
    const hasPersistentCloudCopy = Boolean(
      galleryResult?.fileId &&
        typeof galleryResult?.directCloudUrl === 'string' &&
        galleryResult.directCloudUrl.startsWith('http') &&
        !galleryResult.directCloudUrl.includes('/file/')
    );
    const shouldOmitBase64 = hasPersistentCloudCopy || Boolean(galleryResult?.fileId && galleryResult.localPath);
    const normalizedDataUrl = shouldOmitBase64
      ? null
      : `data:application/pdf;base64,${base64Body || pdfBuffer.toString('base64')}`;

    await runSql(
      `INSERT INTO sav_user_calculations (id, calculation_type, company_name, business_description, package_level, telegram_id, data, created_at)
       VALUES (?, ?, ?, ?, 'REACT_PROTALK_ESTIMATE', ?, ?, CURRENT_TIMESTAMP)`,
      [
        calcId,
        calculationType || parsedCalcData?.calculationType || 'PDF_ESTIMATE_EXPORT',
        company || 'Клиент',
        `PDF Смета ${fileNameClean}`,
        cleanUid,
        JSON.stringify({
          ...(parsedCalcData || {}),
          filename: fileNameClean,
          ...(normalizedDataUrl ? { pdfBase64: normalizedDataUrl } : {}),
          fileId: galleryResult?.fileId || null,
          fileKey: galleryResult?.fileKey || null,
          galleryUrl: resolvedPdfUrl,
          directCloudUrl: resolvedDirectUrl,
          sizeBytes: pdfBuffer.length,
          saved_at: new Date().toISOString()
        })
      ]
    ).catch(err => console.warn('[PDF Save Note]', err.message));

    if (!galleryResult?.fileId) {
      return res.status(500).json({
        success: false,
        id: calcId,
        fileId: null,
        error: 'Не удалось зафиксировать PDF в таблице file_storage'
      });
    }

    res.json({
      success: true,
      id: calcId,
      fileId: galleryResult.fileId,
      fileKey: galleryResult.fileKey,
      pdfUrl: resolvedPdfUrl,
      directCloudUrl: resolvedDirectUrl,
      shortUrl: galleryResult.shortUrl,
      filename: fileNameClean,
      sizeBytes: pdfBuffer.length
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/calculator/view-pdf/:id', async (req: Request, res: Response) => {
  try {
    const cleanId = String(req.params.id || '').trim();
    const row = await getOne<any>(
      'SELECT * FROM sav_user_calculations WHERE id = ? OR id = ? OR id = ? ORDER BY created_at DESC LIMIT 1',
      [cleanId, `calc_${cleanId}`, cleanId.replace(/^calc_/, '')]
    );
    if (!row) return res.status(404).send('PDF estimate not found');

    let pdfDataUrl = '';
    let parsedData: any = {};
    if (row.data) {
      try {
        parsedData = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
        pdfDataUrl = parsedData.pdfBase64 || parsedData.pdfDataUrl || '';
      } catch {}
    }

    const filename = parsedData.filename || `${row.company_name || 'SAV_AI_Estimate'}.pdf`;
    if (pdfDataUrl && (pdfDataUrl.includes('base64,') || pdfDataUrl.length > 200)) {
      const rawB64 = pdfDataUrl.includes('base64,') ? pdfDataUrl.split('base64,')[1] : pdfDataUrl;
      const buffer = Buffer.from(rawB64, 'base64');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    }

    if (parsedData.fileId || parsedData.fileKey) {
      return res.redirect(302, `/file/${parsedData.fileId || parsedData.fileKey}/${encodeURIComponent(filename)}`);
    }

    if (parsedData.directCloudUrl && /^https?:\/\//i.test(String(parsedData.directCloudUrl))) {
      return res.redirect(302, normalizeFileUrl(parsedData.directCloudUrl));
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>SAV AI • Смета</title></head><body style="background:#180b06; color:#f4ece2; font-family:sans-serif; padding:30px;"><h1>SAV AI • Смета проекта ${row.company_name || ''}</h1><p>Стоимость: ${Number(parsedData.finalBotCost || 120000).toLocaleString('ru-RU')} ₽</p></body></html>`);
  } catch (err: any) {
    res.status(500).send('Error viewing PDF: ' + err.message);
  }
});

router.get(['/calculator/proxy-image', '/proxy-image'], async (req: Request, res: Response) => {
  try {
    let rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Valid URL is required' });

    // Resolve relative /file/:idOrKey or /files/:idOrKey links directly via file_storage / local disk
    const relMatch = rawUrl.match(/^(?:https?:\/\/[^/]+)?\/files?\/([^/?#]+)/i);
    if (relMatch) {
      const keyOrId = relMatch[1];
      const fRow = /^\d+$/.test(keyOrId)
        ? await getOne<any>('SELECT * FROM file_storage WHERE id = ? LIMIT 1', [parseInt(keyOrId, 10)]).catch(() => null)
        : await getOne<any>('SELECT * FROM file_storage WHERE file_key = ? OR slug = ? LIMIT 1', [keyOrId, keyOrId]).catch(() => null);
      if (fRow?.original_url) {
        const orig = String(fRow.original_url).trim();
        if (orig.startsWith('local://')) {
          const fsMod = await import('fs');
          const pathMod = await import('path');
          const localPath = pathMod.resolve(orig.replace('local://', ''));
          if (fsMod.existsSync(localPath)) {
            res.setHeader('Content-Type', fRow.mime_type || 'image/png');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            res.setHeader('Access-Control-Allow-Origin', '*');
            return res.sendFile(localPath);
          }
        } else if (/^https?:\/\//i.test(orig)) {
          rawUrl = normalizeFileUrl(orig);
        }
      }
    }

    if (!/^https?:\/\//i.test(rawUrl)) {
      return res.status(400).json({ error: 'Valid URL is required' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const upstream = await fetch(normalizeFileUrl(rawUrl), {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'SAV-AI-Proxy/1.0' }
    });
    clearTimeout(timer);

    if (!upstream.ok) return res.status(upstream.status).send(`Failed: ${upstream.statusText}`);
    const contentType = upstream.headers.get('content-type') || 'image/png';
    const buffer = await upstream.arrayBuffer();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(Buffer.from(buffer));
  } catch (err: any) {
    res.status(502).json({ error: 'Image proxy failed: ' + err.message });
  }
});

router.post(['/calculator/submit', '/calculator/save'], async (req: Request, res: Response) => {
  try {
    if (!req.body) return res.status(400).json({ success: false, error: 'Данные расчета обязательны' });
    const result = await processAuditSubmission({ ...req.body, source: 'calculator' });
    res.json({
      success: result.success,
      leadId: result.leadId,
      adminNotified: result.adminNotified,
      partnerNotified: result.partnerNotified,
      documentSent: result.documentSent,
      photoSent: result.photoSent,
      pdfUrl: result.pdfUrl,
      telegramMessages: result.telegramMessages,
      message: 'Заявка на разработку ИИ-приложения сохранена и передана администратору'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

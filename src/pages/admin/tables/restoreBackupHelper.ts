import { toast } from 'sonner';
import type { RestoreStepLog, RestoreCompletedSummary } from './AdminTablesModals';

interface ExecuteJsonRestoreParams {
  jsonContent: string;
  selectedTable: string | null;
  fetchTables: () => Promise<void>;
  selectTable: (name: string) => Promise<void>;
  setJsonLoading: (v: boolean) => void;
  setRestoreProgressActive: (v: boolean) => void;
  setRestoreCompletedSummary: (v: RestoreCompletedSummary | null) => void;
  setRestoreProgressPercent: (v: number) => void;
  setRestoreCurrentStage: (v: string) => void;
  setRestoreCurrentDetail: (v: string) => void;
  setRestoreStepLogs: React.Dispatch<React.SetStateAction<RestoreStepLog[]>>;
}

export async function executeJsonBackupRestore({
  jsonContent,
  selectedTable,
  fetchTables,
  selectTable,
  setJsonLoading,
  setRestoreProgressActive,
  setRestoreCompletedSummary,
  setRestoreProgressPercent,
  setRestoreCurrentStage,
  setRestoreCurrentDetail,
  setRestoreStepLogs
}: ExecuteJsonRestoreParams): Promise<void> {
  if (!jsonContent.trim()) return;
  let parsed: any;
  try {
    parsed = JSON.parse(jsonContent);
  } catch (err: any) {
    toast.error('Ошибка структуры JSON: ' + err.message);
    return;
  }

  if (!parsed || !parsed.tables || typeof parsed.tables !== 'object') {
    toast.error('Неверная структура JSON бэкапа: отсутствует раздел tables.');
    return;
  }

  const tableNames = Object.keys(parsed.tables);
  if (tableNames.length === 0) {
    toast.error('В файле бэкапа нет таблиц для восстановления.');
    return;
  }

  setJsonLoading(true);
  setRestoreProgressActive(true);
  setRestoreCompletedSummary(null);
  setRestoreProgressPercent(2);
  setRestoreCurrentStage('Анализ и проверка структуры бэкапа BD ProTalk');

  const startTime = Date.now();
  let totalRowsInBackup = 0;
  const initialSteps: RestoreStepLog[] = tableNames.map((name) => {
    const rowsCount = Array.isArray(parsed.tables[name]?.rows) ? parsed.tables[name].rows.length : 0;
    totalRowsInBackup += rowsCount;
    return {
      id: name,
      tableName: name,
      rows: rowsCount,
      status: 'pending'
    };
  });

  setRestoreStepLogs(initialSteps);
  setRestoreCurrentDetail(`Обнаружено таблиц: ${tableNames.length}, всего записей: ${totalRowsInBackup}`);
  await new Promise((r) => setTimeout(r, 250));

  let restoredTablesCount = 0;
  let restoredRowsCount = 0;
  const totalTables = tableNames.length;

  for (let i = 0; i < totalTables; i++) {
    const tableName = tableNames[i];
    const tableData = parsed.tables[tableName];
    const rowsCount = Array.isArray(tableData?.rows) ? tableData.rows.length : 0;

    setRestoreStepLogs((prev) =>
      prev.map((s) => (s.tableName === tableName ? { ...s, status: 'processing' } : s))
    );

    const percent = Math.round(5 + (i / totalTables) * 85);
    setRestoreProgressPercent(percent);
    setRestoreCurrentStage(`Восстановление таблицы «${tableName}»`);
    setRestoreCurrentDetail(`Таблица ${i + 1} из ${totalTables} • ${rowsCount} записей`);

    try {
      const res = await fetch('/api/admin/database/restore/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: parsed.version || '2.0',
          tables: {
            [tableName]: tableData
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        restoredTablesCount++;
        restoredRowsCount += data.totalRowsRestored ?? rowsCount;
        setRestoreStepLogs((prev) =>
          prev.map((s) => (s.tableName === tableName ? { ...s, status: 'done' } : s))
        );
      } else {
        console.warn(`Restore warning for ${tableName}:`, data.error);
        setRestoreStepLogs((prev) =>
          prev.map((s) => (s.tableName === tableName ? { ...s, status: 'failed' } : s))
        );
      }
    } catch (tabErr) {
      console.error(`Network error restoring table ${tableName}:`, tabErr);
      setRestoreStepLogs((prev) =>
        prev.map((s) => (s.tableName === tableName ? { ...s, status: 'failed' } : s))
      );
    }

    const progressAfter = Math.round(5 + ((i + 1) / totalTables) * 85);
    setRestoreProgressPercent(progressAfter);
    await new Promise((r) => setTimeout(r, 120));
  }

  setRestoreProgressPercent(93);
  setRestoreCurrentStage('Синхронизация реестра таблиц');
  setRestoreCurrentDetail('Обновление метаданных в панели администратора...');
  await fetchTables();
  if (selectedTable) {
    await selectTable(selectedTable);
  }
  await new Promise((r) => setTimeout(r, 250));

  setRestoreProgressPercent(97);
  setRestoreCurrentStage('Фиксация базы данных на сервере');
  setRestoreCurrentDetail('Создание резервной копии базы данных...');
  try {
    await fetch('/api/admin/backup/trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Автофиксация после восстановления JSON бэкапа' })
    });
  } catch {}
  await new Promise((r) => setTimeout(r, 200));

  setRestoreProgressPercent(100);
  const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
  setRestoreCurrentStage('Восстановление успешно завершено!');
  setRestoreCurrentDetail(
    `База данных синхронизирована: ${restoredTablesCount} таблиц, ${restoredRowsCount} записей`
  );
  setRestoreCompletedSummary({
    totalTables: restoredTablesCount,
    totalRows: restoredRowsCount,
    durationSeconds: durationSec
  });
  setJsonLoading(false);
}

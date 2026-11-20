import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface UserCalculationItem {
  id: string;
  calculation_type: string;
  data: Record<string, any>;
  created_at: string;
}

export const getClientStatusColor = (status: string | null): string => {
  switch (status) {
    case 'Выполнено':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    case 'В работе':
    case 'Обслуживание':
      return 'bg-amber-400/15 text-amber-200 border-amber-300/35';
    case 'Отказ':
    case 'Заблокировано':
      return 'bg-white/10 text-white/80 border-white/25';
    case 'Инфо':
    case 'Расчет':
      return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'Договор':
    case 'Предоплата':
    case 'Тариф':
      return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
};

export const ProfileInfoRow: React.FC<{ label: string; value: string | null | undefined; icon?: React.ReactNode }> = ({
  label,
  value,
  icon
}) => {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2">
      {icon && <span className="text-primary/60 mt-0.5">{icon}</span>}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-foreground/50">{label}</div>
        <div className="text-sm break-words">{value}</div>
      </div>
    </div>
  );
};

export const ProfileSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1">
    <h3 className="text-sm font-semibold text-primary">{title}</h3>
    <div className="pl-1">{children}</div>
  </div>
);

export const ProfileHistorySection: React.FC<{
  title: string;
  icon: React.ReactNode;
  items: UserCalculationItem[];
  groupByDate: (items: UserCalculationItem[]) => Record<string, UserCalculationItem[]>;
  expandedDates: Record<string, boolean>;
  toggleDate: (date: string) => void;
  onItemClick: (calc: UserCalculationItem) => void;
  getItemLabel: (calc: UserCalculationItem) => string;
}> = ({ title, icon, items, groupByDate, expandedDates, toggleDate, onItemClick, getItemLabel }) => {
  const groups = groupByDate(items);

  return (
    <div className="space-y-2">
      <p className="text-sm text-foreground/50 flex items-center gap-1">{icon} {title}</p>
      {Object.entries(groups).map(([date, dateItems]) => (
        <div key={date} className="border border-foreground/10 rounded-lg overflow-hidden">
          <button
            onClick={() => toggleDate(`${title}-${date}`)}
            className="w-full flex items-center justify-between px-3 py-2 hover:bg-foreground/5 transition-colors"
          >
            <span className="text-sm font-medium flex items-center gap-2">
              <Calendar className="w-3 h-3 text-primary" />
              {date}
              <Badge variant="secondary" className="text-sm px-1.5 py-0">{dateItems.length}</Badge>
            </span>
            <ChevronDown className={`w-3 h-3 transition-transform ${expandedDates[`${title}-${date}`] ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence>
            {expandedDates[`${title}-${date}`] && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                {dateItems.map(calc => (
                  <Button
                    key={calc.id}
                    variant="ghost"
                    className="w-full gap-2 justify-start text-sm h-auto py-2 px-4 rounded-none border-t border-foreground/5"
                    onClick={() => onItemClick(calc)}
                  >
                    <Clock className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="text-sm text-muted-foreground w-12 shrink-0">
                      {new Date(calc.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="truncate text-left flex-1">{getItemLabel(calc)}</span>
                    {calc.data?.lastAction && (
                      <span className="text-sm text-foreground/30 shrink-0">{String(calc.data.lastAction)}</span>
                    )}
                  </Button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
};

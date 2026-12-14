import { BookOpen, FileCheck2, PenLine } from 'lucide-react';
import type { TabId } from '../types/document';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  filledSectionsCount: number;
  totalSectionsCount: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  filledSectionsCount,
  totalSectionsCount,
}: BottomNavProps) {
  const tabs: Array<{
    id: TabId;
    label: string;
    icon: typeof BookOpen;
    badge?: string;
  }> = [
    { id: 'capa', label: 'Capa', icon: BookOpen },
    {
      id: 'escrever',
      label: 'Escrever',
      icon: PenLine,
      badge: `${filledSectionsCount}/${totalSectionsCount}`,
    },
    { id: 'pdf', label: 'Exportar', icon: FileCheck2 },
  ];

  return (
    <div className="animate-nav-rise pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-2.5 safe-bottom">
      <nav
        aria-label="Navegação principal"
        className="pointer-events-auto mx-auto grid max-w-xl grid-cols-3 gap-1.5 rounded-3xl border border-[var(--accent-border)] bg-white/95 p-1.5 backdrop-blur-md shadow-[0_8px_28px_-6px_rgba(236,72,153,0.2)]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-xs font-bold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] active:scale-95 ${
                isActive
                  ? 'scale-[1.03] bg-[var(--accent-soft)] text-[var(--accent)] shadow-xs'
                  : 'text-[#6B7280] hover:bg-[#FFF9FB] hover:text-[#1F2937]'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`h-5 w-5 transition-transform duration-300 ${
                    isActive ? 'scale-115 -translate-y-0.5 stroke-[2.3]' : 'stroke-[1.9]'
                  }`}
                />
                {tab.badge && (
                  <span
                    className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      isActive
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--accent-border)] text-[var(--accent-mid)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

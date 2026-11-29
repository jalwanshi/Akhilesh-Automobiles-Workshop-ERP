import logoImg from '@/assets/logo.png';
import { cn } from '@/utils/cn';

export function WorkshopLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center justify-center rounded-control bg-brand-black border border-neutral-800 select-none overflow-hidden shrink-0',
        compact ? 'px-1.5 py-1 h-8' : 'px-3 py-1.5 h-11 sm:h-12',
        className,
      )}
    >
      <img
        src={logoImg}
        alt="AA ERP"
        className={cn(
          'w-auto object-contain',
          compact ? 'h-6 max-w-[100px]' : 'h-8 sm:h-9 max-w-[185px]',
        )}
      />
    </div>
  );
}

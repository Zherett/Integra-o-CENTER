import { TEAM_MAP } from '../../utils/constants';

export default function TeamBadge({ team, size = 'sm', showDot = true, className = '' }) {
  const info = TEAM_MAP[team];
  if (!info) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
        {team || '—'}
      </span>
    );
  }

  const sizeClasses =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-sm gap-2'
      : size === 'md'
        ? 'px-3 py-1 text-xs gap-1.5'
        : 'px-2.5 py-0.5 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold ${info.bgSoft} ${info.text} ${info.border} ${sizeClasses} ${className}`}
    >
      {showDot && (
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: info.color }}
        />
      )}
      {info.name}
    </span>
  );
}

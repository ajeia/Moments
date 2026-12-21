export function toDateTimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function fromDateTimeLocalValue(value: string): number {
  if (!value) return Date.now();
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export function formatDateTimeRu(ts: number): string {
  try {
    const d = new Date(ts);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    const datePart = d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: sameYear ? undefined : 'numeric',
    });
    const timePart = d.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return '';
  }
}

export function formatShortDateTimeRu(ts: number): string {
  try {
    const d = new Date(ts);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    const datePart = d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: sameYear ? undefined : 'numeric',
    });
    const timePart = d.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return '';
  }
}

export function formatTimeOnlyRu(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function formatMonthGroupRu(ts: number): string {
  try {
    const formatted = new Date(ts).toLocaleDateString('ru-RU', {
      month: 'long',
      year: 'numeric',
    });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1).replace(' г.', '');
  } catch {
    return '';
  }
}

export function getMonthGroupKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatDeletedAtRu(ts: number): string {
  try {
    return new Date(ts).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

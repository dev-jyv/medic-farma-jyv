/** `YYYY-MM-DD` en hora local; es el formato que valida `isoDate` en el backend. */
export const toYmd = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * ISO 8601 **con** el offset local (`2026-08-10T10:00:00-06:00`). Se manda así y
 * no en UTC para que el instante que el usuario eligió en el calendario sea el
 * mismo que el backend compara contra el horario de atención.
 */
export const toIsoWithOffset = (date: Date): string => {
  const pad = (value: number) => String(Math.floor(Math.abs(value))).padStart(2, '0');
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const offset = `${sign}${pad(offsetMinutes / 60)}:${pad(offsetMinutes % 60)}`;
  return (
    `${toYmd(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}` +
    `:${pad(date.getSeconds())}${offset}`
  );
};

export const addDays = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

/** Combina la fecha de un `p-datepicker` con la hora de otro control. */
export const combineDateAndTime = (date: Date, time: Date): Date => {
  const result = new Date(date);
  result.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return result;
};

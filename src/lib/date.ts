// Dates are stored as 'YYYY-MM-DD'. These use the device's local time, unlike
// toISOString(), which uses UTC and can give yesterday or tomorrow.
export function localDate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

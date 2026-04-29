
export default function getTodayDate(): string {
  return new Date().toISOString().split("T")[0];
}
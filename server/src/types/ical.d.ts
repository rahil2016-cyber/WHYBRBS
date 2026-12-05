declare module 'ical' {
  export interface ICalEvent {
    type?: string;
    start?: Date;
    end?: Date;
    uid?: string;
    summary?: string;
  }
  export function parseICS(data: string): Record<string, ICalEvent>;
}

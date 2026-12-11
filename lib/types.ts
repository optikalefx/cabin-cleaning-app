export type Booking = {
  cabin: string;
  checkIn: string;
  checkOut: string;
  uid: string;
  /** Text from description lines that start with "Note:". Other lines are dropped. */
  note: string | null;
};

export type Clean = {
  cabin: string;
  cleaner: string;
  date: string;
  uid: string;
  /** Text from description lines that start with "Note:". Other lines are dropped. */
  note: string | null;
  /** True when a booking for this cabin checks in on this clean's date. */
  sameDayReset: boolean;
};

export type Away = {
  person: string;
  start: string;
  end: string;
  uid: string;
};

export type Schedule = {
  bookings: Booking[];
  cleans: Clean[];
  aways: Away[];
};

export type DayBooking = {
  cabin: string;
  checkIn: string;
  checkOut: string;
  starts: boolean;
  ends: boolean;
  note: string | null;
};

export type DayClean = {
  cabin: string;
  cleaner: string;
  note: string | null;
  sameDayReset: boolean;
};

export type DayModel = {
  date: string;
  bookings: DayBooking[];
  cleans: DayClean[];
  aways: string[];
};

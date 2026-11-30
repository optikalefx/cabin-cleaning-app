export type Booking = {
  cabin: string;
  checkIn: string;
  checkOut: string;
  uid: string;
};

export type Clean = {
  cabin: string;
  cleaner: string;
  date: string;
  uid: string;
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
};

export type DayModel = {
  date: string;
  bookings: DayBooking[];
  cleans: { cabin: string; cleaner: string }[];
  aways: string[];
};

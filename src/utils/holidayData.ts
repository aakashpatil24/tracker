import type { PublicHoliday, Region } from '../types';

const W: Region = 'west';
const E: Region = 'east';
const N: Region = 'north';
const S: Region = 'south';
const SC: Region = 'south_chennai';
const ALL: Region[] = [W, E, N, S, SC];

export const DEFAULT_HOLIDAYS: PublicHoliday[] = [
  // ── 2026  (from company holiday screenshot) ──────────────
  { id: 'h26-0101', date: '2026-01-01', name: 'New Year',                 regions: ALL },
  { id: 'h26-0114', date: '2026-01-14', name: 'Makar Sankranti / Pongal', regions: [N, S] },
  { id: 'h26-0115', date: '2026-01-15', name: 'Makar Sankranti / Pongal', regions: [SC] },
  { id: 'h26-0126', date: '2026-01-26', name: 'Republic Day',             regions: ALL },
  { id: 'h26-0303', date: '2026-03-03', name: 'Holi',                     regions: [W, E, N] },
  { id: 'h26-0319', date: '2026-03-19', name: 'Gudhi Padva / Ugadi',      regions: [W, S] },
  { id: 'h26-0403', date: '2026-04-03', name: 'Good Friday',              regions: ALL },
  { id: 'h26-0414', date: '2026-04-14', name: 'Tamil New Year',           regions: [SC] },
  { id: 'h26-0415', date: '2026-04-15', name: 'Bengali New Year',         regions: [E] },
  { id: 'h26-0501', date: '2026-05-01', name: 'Labour Day',               regions: ALL },
  { id: 'h26-0527', date: '2026-05-27', name: 'Bakari Eid',               regions: ALL },
  { id: 'h26-0914', date: '2026-09-14', name: 'Ganesh Chaturthi',         regions: [W, N, S, SC] },
  { id: 'h26-1002', date: '2026-10-02', name: 'Gandhi Jayanti',           regions: ALL },
  { id: 'h26-1019', date: '2026-10-19', name: 'Dussehra Durgapuja',       regions: [E] },
  { id: 'h26-1020', date: '2026-10-20', name: 'Dussehra',                 regions: ALL },
  { id: 'h26-1110', date: '2026-11-10', name: 'Diwali',                   regions: ALL },
  { id: 'h26-1225', date: '2026-12-25', name: 'Christmas Day',            regions: ALL },

  // ── 2025  (common national holidays) ────────────────────
  { id: 'h25-0101', date: '2025-01-01', name: 'New Year',                 regions: ALL },
  { id: 'h25-0114', date: '2025-01-14', name: 'Makar Sankranti / Pongal', regions: [N, S, SC] },
  { id: 'h25-0126', date: '2025-01-26', name: 'Republic Day',             regions: ALL },
  { id: 'h25-0314', date: '2025-03-14', name: 'Holi',                     regions: [W, E, N] },
  { id: 'h25-0418', date: '2025-04-18', name: 'Good Friday',              regions: ALL },
  { id: 'h25-0501', date: '2025-05-01', name: 'Labour Day',               regions: ALL },
  { id: 'h25-0815', date: '2025-08-15', name: 'Independence Day',         regions: ALL },
  { id: 'h25-1002', date: '2025-10-02', name: 'Gandhi Jayanti',           regions: ALL },
  { id: 'h25-1020', date: '2025-10-20', name: 'Diwali',                   regions: [W, E, N] },
  { id: 'h25-1225', date: '2025-12-25', name: 'Christmas Day',            regions: ALL },

  // ── 2027  (company list: West = Mumbai & Pune, South = Bangalore & Hyderabad, Chennai) ──
  { id: 'h27-0101', date: '2027-01-01', name: 'New Year', regions: [W, S, SC] },
  { id: 'h27-0115', date: '2027-01-15', name: 'Makar Sankranti / Pongal', regions: [S, SC] },
  { id: 'h27-0122', date: '2027-01-22', name: 'Thai Poosam', regions: [SC] },
  { id: 'h27-0126', date: '2027-01-26', name: 'Republic Day', regions: [W, S, SC] },
  { id: 'h27-0219', date: '2027-02-19', name: 'Shivaji Jayanti', regions: [W] },
  { id: 'h27-0310', date: '2027-03-10', name: 'Id-ul-Fitr (Ramzan)', regions: [W, S, SC] },
  { id: 'h27-0323', date: '2027-03-23', name: 'Holi', regions: [W] },
  { id: 'h27-0326', date: '2027-03-26', name: 'Good Friday', regions: [W, S, SC] },
  { id: 'h27-0407', date: '2027-04-07', name: 'Gudhi Padva / Ugadi', regions: [W, S] },
  { id: 'h27-0414', date: '2027-04-14', name: 'Tamil New Year', regions: [SC] },
  { id: 'h27-0517', date: '2027-05-17', name: 'Bakari Eid', regions: [W, S, SC] },
  { id: 'h27-1008', date: '2027-10-08', name: 'Maha Navami / Ayudha Pooja', regions: [W, S, SC] },
  { id: 'h27-1028', date: '2027-10-28', name: 'Diwali', regions: [W, S, SC] },
  { id: 'h27-1029', date: '2027-10-29', name: 'Diwali', regions: [W, S, SC] },
  { id: 'h27-1101', date: '2027-11-01', name: 'Kannada Rajyotsava', regions: [S] },
  { id: 'h27-1224', date: '2027-12-24', name: 'Christmas Day', regions: [W, S, SC] },

  // 2027 – East / North are not in the company list; keep fixed national holidays only
  { id: 'h27-e-0101', date: '2027-01-01', name: 'New Year', regions: [E, N] },
  { id: 'h27-e-0126', date: '2027-01-26', name: 'Republic Day', regions: [E, N] },
  { id: 'h27-e-0501', date: '2027-05-01', name: 'Labour Day', regions: [E, N] },
  { id: 'h27-e-1002', date: '2027-10-02', name: 'Gandhi Jayanti', regions: [E, N] },
  { id: 'h27-e-1225', date: '2027-12-25', name: 'Christmas Day', regions: [E, N] },
];
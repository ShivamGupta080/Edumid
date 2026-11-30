import { SchoolHoursGate } from './school-hours.gate';

describe('SchoolHoursGate', () => {
  it('returns 1 during school hours', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T10:00:00'))).toBe(1);
  });

  it('returns 2 outside school hours', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T18:00:00'))).toBe(2);
  });

  it('treats boundary as school (start inclusive, end exclusive)', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T08:30:00'))).toBe(1);
    expect(gate.maxConcurrent(new Date('2026-11-30T15:30:00'))).toBe(2);
  });

  it('treats early-morning as after-school (before start)', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T06:00:00'))).toBe(2);
  });
});

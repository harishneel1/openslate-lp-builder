import { useEffect, useState } from 'react';
import { customersOf, onCustomersChange } from './customers';

// ------------------------------------------------------------
// How many students the coach has, for the banner that suggests Pro
// (StudentBanner.jsx). Nothing is ever blocked: someone on Basic can go
// past 200 and keep selling. This only decides what the banner says.
//
// A student: someone who paid for something and still has it. Free
// sign-ups, refunds and removed people don't count.
//
// Prototype only: Pretend students (Prototype controls, at the bottom of
// Customers) makes the banner act as if they have that many.
//
// useStudentCount() → the number, kept up to date
// pretendStudents() → the pretend number, or null for the real one
// setPretendStudents(n | null)
// ------------------------------------------------------------

export const BASIC_STUDENTS = 200;
export const NEARLY_STUDENTS = 160; // 80% of it

const PRETEND_KEY = 'pagebuilder:pretend-students';
const CHANGED = 'pretend-students-changed';

export function pretendStudents() {
  try {
    const n = JSON.parse(localStorage.getItem(PRETEND_KEY) ?? 'null');
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function setPretendStudents(n) {
  try {
    if (n === null) localStorage.removeItem(PRETEND_KEY);
    else localStorage.setItem(PRETEND_KEY, JSON.stringify(n));
  } catch {
    // Blocked storage: the pretend number just doesn't apply
  }
  window.dispatchEvent(new Event(CHANGED));
}

const isStudent = (person) => person.joins.some((j) => !j.ended && j.paid > 0);

const studentCount = () => pretendStudents() ?? customersOf().filter(isStudent).length;

export function useStudentCount() {
  const [count, setCount] = useState(studentCount);
  useEffect(() => {
    const update = () => setCount(studentCount());
    const fromOtherTab = (e) => {
      if (e.key === PRETEND_KEY) update();
    };
    const stop = onCustomersChange(update);
    window.addEventListener(CHANGED, update);
    window.addEventListener('storage', fromOtherTab);
    return () => {
      stop();
      window.removeEventListener(CHANGED, update);
      window.removeEventListener('storage', fromOtherTab);
    };
  }, []);
  return count;
}

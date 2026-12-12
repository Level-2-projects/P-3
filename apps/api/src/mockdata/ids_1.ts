// IDs ثابتة عشان الملفات تقدر تشاور على بعض
const id = (group: number, n: number) =>
  `00000000-0000-4000-8${group}00-${String(n).padStart(12, "0")}`;

export const ids = {
  hospital: id(0, 1),
  university: id(0, 2),
  centerMain: id(0, 11),
  centerStorage: id(0, 12),
  sysAdmin: id(0, 21),
  physician: id(0, 22),
  nurse: id(0, 23),
  labTech: id(0, 24),
  bankManager: id(0, 25),
  doctor: id(0, 26),
  policy: id(1, 1),
  donor1: id(2, 1),
  donor2: id(2, 2),
  visit1: id(2, 11),
  visit2: id(2, 12),
  donation1: id(2, 21),
  unit1: id(3, 1),
  unit2: id(3, 2),
};

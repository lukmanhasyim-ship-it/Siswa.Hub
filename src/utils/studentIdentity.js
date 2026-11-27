// Identitas kanonik siswa adalah ID_Siswa. NISN hanya dipakai sebagai fallback
// untuk data lama, karena formatnya bisa angka atau string dengan leading zero.

// Identitas (ID_Siswa/NIS/NISN) disimpan apa adanya sebagai teks.
// Jangan memakai normalizeNisn untuk penyimpanan: itu hanya kunci pencocokan.
export function identityToString(value) {
  return value === undefined || value === null ? '' : String(value);
}

export function nisnToString(value) {
  return identityToString(value);
}

export function normalizeNisn(value) {
  return nisnToString(value).trim().replace(/^0+/, '');
}

export function preferredStudentKey(item) {
  const idSiswa = String(item?.ID_Siswa ?? '').trim();
  return idSiswa || normalizeNisn(item?.NISN);
}

export function getIdentityKeys(item) {
  if (!item) return [];

  const keys = [];
  const idSiswa = String(item.ID_Siswa ?? '').trim();
  if (idSiswa) keys.push(`id:${idSiswa}`);

  const nisn = normalizeNisn(item.NISN);
  if (nisn) keys.push(`nisn:${nisn}`);

  return keys;
}

export function findStudentByIdentity(students, record) {
  const keys = getIdentityKeys(record);
  if (keys.length === 0) return undefined;

  const byKey = new Map();
  (students || []).forEach((student) => {
    getIdentityKeys(student).forEach((key) => {
      if (!byKey.has(key)) byKey.set(key, student);
    });
  });

  for (const key of keys) {
    const student = byKey.get(key);
    if (student) return student;
  }
  return undefined;
}

export function findStudentByKey(students, key) {
  const raw = String(key ?? '').trim();
  if (!raw) return undefined;

  const normalized = normalizeNisn(raw);
  return (students || []).find((student) => {
    const idSiswa = String(student?.ID_Siswa ?? '').trim();
    return idSiswa === raw || (normalized && normalizeNisn(student?.NISN) === normalized);
  });
}

export function matchesStudentIdentity(a, b) {
  const keys = new Set(getIdentityKeys(a));
  return getIdentityKeys(b).some((key) => keys.has(key));
}

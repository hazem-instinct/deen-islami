export type Reciter = { id: string; name: string; folder: string };

// Every folder below was checked against five ayahs (1:1, 2:255, 18:10, 36:1, 114:6)
// on everyayah.com: HTTP 200, audio/mpeg, real file size. Folders that failed were dropped.
export const RECITERS: Reciter[] = [
    { id: 'alafasy', name: 'مشاري راشد العفاسي', folder: 'Alafasy_128kbps' },
    { id: 'basit-murattal', name: 'عبد الباسط عبد الصمد (مرتل)', folder: 'Abdul_Basit_Murattal_64kbps' },
    { id: 'basit-mujawwad', name: 'عبد الباسط عبد الصمد (مجود)', folder: 'Abdul_Basit_Mujawwad_128kbps' },
    { id: 'sudais', name: 'عبد الرحمن السديس', folder: 'Abdurrahmaan_As-Sudais_192kbps' },
    { id: 'shuraym', name: 'سعود الشريم', folder: 'Saood_ash-Shuraym_128kbps' },
    { id: 'ghamdi', name: 'سعد الغامدي', folder: 'Ghamadi_40kbps' },
    { id: 'hudhaify', name: 'علي الحذيفي', folder: 'Hudhaify_128kbps' },
    { id: 'husary', name: 'محمود خليل الحصري', folder: 'Husary_128kbps' },
    { id: 'minshawy', name: 'محمد صديق المنشاوي (مرتل)', folder: 'Minshawy_Murattal_128kbps' },
    { id: 'minshawy-mujawwad', name: 'محمد صديق المنشاوي (مجود)', folder: 'Minshawy_Mujawwad_192kbps' },
    { id: 'tablawy', name: 'محمد الطبلاوي', folder: 'Mohammad_al_Tablaway_128kbps' },
    { id: 'ayyoub', name: 'محمد أيوب', folder: 'Muhammad_Ayyoub_128kbps' },
    { id: 'qatami', name: 'ناصر القطامي', folder: 'Nasser_Alqatami_128kbps' },
    { id: 'dussary', name: 'ياسر الدوسري', folder: 'Yasser_Ad-Dussary_128kbps' },
    { id: 'muaiqly', name: 'ماهر المعيقلي', folder: 'MaherAlMuaiqly128kbps' },
    { id: 'budair', name: 'صلاح البدير', folder: 'Salah_Al_Budair_128kbps' },
    { id: 'juhany', name: 'عبد الله عواد الجهني', folder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps' },
    { id: 'bukhatir', name: 'صلاح بوخاطر', folder: 'Salaah_AbdulRahman_Bukhatir_128kbps' },
    { id: 'rifai', name: 'هاني الرفاعي', folder: 'Hani_Rifai_192kbps' },
    { id: 'jibreel', name: 'محمد جبريل', folder: 'Muhammad_Jibreel_128kbps' },
    { id: 'suesy', name: 'علي حجاج السويسي', folder: 'Ali_Hajjaj_AlSuesy_128kbps' },
    { id: 'alili', name: 'عزيز عليلي', folder: 'aziz_alili_128kbps' },
];

export const DEFAULT_RECITER = RECITERS[0];

export function reciterById(id: string): Reciter {
    return RECITERS.find((reciter) => reciter.id === id) ?? DEFAULT_RECITER;
}

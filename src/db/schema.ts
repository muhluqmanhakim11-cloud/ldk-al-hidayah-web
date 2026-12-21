import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  pgEnum,
  unique,
  jsonb,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const roleEnum = pgEnum('role', [
  'super_admin',
  'admin_dkm',
  'admin_kaderisasi',
  'admin_kominfo',
  'admin_pensos',
  'admin_seni_olahraga',
  'admin_bendahara',
]);
export const programStatusEnum = pgEnum('program_status', ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED']);
export const eventStatusEnum = pgEnum('event_status', ['UPCOMING', 'ONGOING', 'DONE', 'DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED']);
export const articleStatusEnum = pgEnum('article_status', ['DRAFT', 'PUBLISHED']);
export const recruitmentStatusEnum = pgEnum('recruitment_status', ['PENDING', 'REVIEWED', 'ACCEPTED', 'REJECTED']);
export const galleryStatusEnum = pgEnum('gallery_status', ['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export const reelStatusEnum = pgEnum('reel_status', ['DRAFT', 'PUBLISHED', 'ARCHIVED']);

// 1. users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: roleEnum('role').default('super_admin').notNull(),
  divisionId: integer('division_id'), // FK to divisions
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. periods
export const periods = pgTable('periods', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(), // e.g., "2026/2027"
  startDate: timestamp('start_date'),
  endDate: timestamp('end_date'),
  isActive: boolean('is_active').default(false).notNull(),
  isRecruitmentOpen: boolean('is_recruitment_open').default(false).notNull(),
});

// 3. divisions
export const divisions = pgTable('divisions', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').notNull().references(() => periods.id),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  description: text('description'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. positions
export const positions = pgTable('positions', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  level: integer('level').default(0), // for sorting hierarchy
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. members
export const members = pgTable('members', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').notNull().references(() => periods.id),
  name: varchar('name', { length: 255 }).notNull(),
  nim: varchar('nim', { length: 50 }),
  email: varchar('email', { length: 255 }),
  contact: varchar('contact', { length: 50 }),
  positionId: integer('position_id').notNull().references(() => positions.id),
  divisionId: integer('division_id').references(() => divisions.id),
  photoUrl: varchar('photo_url', { length: 500 }),
  fromRecruitment: boolean('from_recruitment').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const programs = pgTable('programs', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').notNull().references(() => periods.id),
  divisionId: integer('division_id').notNull().references(() => divisions.id),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique(),
  description: text('description'),
  objective: text('objective'),
  schedule: varchar('schedule', { length: 255 }), // e.g., "Setiap Bulan", "September 2026"
  customStatus: varchar('custom_status', { length: 255 }), // e.g., "Sedang Berjalan", "Selesai"
  status: programStatusEnum('status').default('DRAFT').notNull(),
  orderIndex: integer('order_index').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 7. events
export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').notNull().references(() => periods.id),
  divisionId: integer('division_id').references(() => divisions.id),
  programId: integer('program_id').references(() => programs.id),
  name: varchar('name', { length: 255 }).notNull(),
  date: timestamp('date'),
  time: varchar('time', { length: 255 }),
  location: varchar('location', { length: 255 }),
  description: text('description'),
  coverImage: varchar('cover_image', { length: 500 }),
  status: eventStatusEnum('status').default('DRAFT').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. articles
export const articles = pgTable('articles', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  content: text('content'),
  coverImage: varchar('cover_image', { length: 500 }),
  authorId: integer('author_id').notNull().references(() => users.id),
  divisionId: integer('division_id').references(() => divisions.id),
  status: articleStatusEnum('status').default('DRAFT').notNull(),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. galleries
export const galleries = pgTable('galleries', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').references(() => events.id),
  divisionId: integer('division_id').notNull().references(() => divisions.id),
  periodId: integer('period_id').notNull().references(() => periods.id),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  coverImage: varchar('cover_image', { length: 500 }),
  status: galleryStatusEnum('status').default('DRAFT').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 10. gallery_images
export const galleryImages = pgTable('gallery_images', {
  id: serial('id').primaryKey(),
  galleryId: integer('gallery_id').notNull().references(() => galleries.id),
  imageUrl: varchar('image_url', { length: 500 }).notNull(),
  publicId: varchar('public_id', { length: 255 }).notNull(),
  format: varchar('format', { length: 50 }),
  bytes: integer('bytes'),
  width: integer('width'),
  height: integer('height'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. recruitments
export const recruitments = pgTable('recruitments', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').notNull().references(() => periods.id),
  name: varchar('name', { length: 255 }).notNull(),
  nim: varchar('nim', { length: 50 }).notNull(),
  studyProgram: varchar('study_program', { length: 255 }),
  semester: integer('semester'),
  whatsapp: varchar('whatsapp', { length: 50 }),
  email: varchar('email', { length: 255 }),
  interestedDivisionId: integer('interested_division_id').references(() => divisions.id),
  reason: text('reason'),
  photoUrl: varchar('photo_url', { length: 500 }),
  status: recruitmentStatusEnum('status').default('PENDING').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  periodNimIdx: unique('period_nim_idx').on(table.periodId, table.nim),
}));

// 11b. recruitment_logs
export const recruitmentLogs = pgTable('recruitment_logs', {
  id: serial('id').primaryKey(),
  recruitmentId: integer('recruitment_id').notNull().references(() => recruitments.id, { onDelete: 'cascade' }),
  oldStatus: recruitmentStatusEnum('old_status'),
  newStatus: recruitmentStatusEnum('new_status').notNull(),
  changedBy: integer('changed_by').notNull().references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 12. media_assets
export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  publicId: varchar('public_id', { length: 255 }).notNull().unique(),
  secureUrl: varchar('secure_url', { length: 500 }).notNull(),
  format: varchar('format', { length: 50 }),
  width: integer('width'),
  height: integer('height'),
  bytes: integer('bytes'),
  folder: varchar('folder', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. site_settings
export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  orgName: varchar('org_name', { length: 255 }).notNull().default('LDK Al-Hidayah'),
  logoUrl: varchar('logo_url', { length: 500 }).default('/logo-stmik.png'),
  description: text('description').default('Unit Kegiatan Mahasiswa tingkat Institut yang bergerak di bidang kerohanian Islam, bertujuan untuk mewujudkan kampus madani.'),
  address: text('address').default('Gedung Student Center STMIK IKMI CIREBON'), // Default dari referensi tapi nanti disesuaikan user
  email: varchar('email', { length: 255 }).default('halo@ldkalhidayah.com'),
  instagramUrl: varchar('instagram_url', { length: 500 }),
  youtubeUrl: varchar('youtube_url', { length: 500 }),
  tiktokUrl: varchar('tiktok_url', { length: 500 }),
  facebookUrl: varchar('facebook_url', { length: 500 }),
  vercelBadgeUrl: varchar('vercel_badge_url', { length: 1000 }),
  popupEnabled: boolean('popup_enabled').default(false).notNull(),
  popupImage: varchar('popup_image', { length: 500 }),
  popupDuration: integer('popup_duration').default(10).notNull(),
  companyVideoUrl: varchar('company_video_url', { length: 1000 }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 14. profiles (for Profil LDK public page CRUD)
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  imageUrl: varchar("image_url", { length: 255 }),
  orderIndex: integer("order_index").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("PUBLISHED"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const runningTexts = pgTable("running_texts", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const heroImages = pgTable("hero_images", {
  id: serial("id").primaryKey(),
  imageUrl: varchar("image_url", { length: 500 }).notNull(),
  title: varchar("title", { length: 255 }),
  subtitle: varchar("subtitle", { length: 255 }),
  isActive: boolean("is_active").default(true).notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations

export const usersRelations = relations(users, ({ one, many }) => ({
  division: one(divisions, {
    fields: [users.divisionId],
    references: [divisions.id],
  }),
  articles: many(articles),
}));

export const periodsRelations = relations(periods, ({ many }) => ({
  divisions: many(divisions),
  members: many(members),
  programs: many(programs),
  events: many(events),
  recruitments: many(recruitments),
  galleries: many(galleries),
}));

export const divisionsRelations = relations(divisions, ({ one, many }) => ({
  period: one(periods, {
    fields: [divisions.periodId],
    references: [periods.id],
  }),
  users: many(users),
  members: many(members),
  programs: many(programs),
  events: many(events),
  articles: many(articles),
  recruitments: many(recruitments),
  galleries: many(galleries),
}));

export const positionsRelations = relations(positions, ({ many }) => ({
  members: many(members),
}));

export const membersRelations = relations(members, ({ one }) => ({
  period: one(periods, {
    fields: [members.periodId],
    references: [periods.id],
  }),
  position: one(positions, {
    fields: [members.positionId],
    references: [positions.id],
  }),
  division: one(divisions, {
    fields: [members.divisionId],
    references: [divisions.id],
  }),
}));

export const programsRelations = relations(programs, ({ one, many }) => ({
  period: one(periods, {
    fields: [programs.periodId],
    references: [periods.id],
  }),
  division: one(divisions, {
    fields: [programs.divisionId],
    references: [divisions.id],
  }),
  events: many(events),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  period: one(periods, {
    fields: [events.periodId],
    references: [periods.id],
  }),
  division: one(divisions, {
    fields: [events.divisionId],
    references: [divisions.id],
  }),
  program: one(programs, {
    fields: [events.programId],
    references: [programs.id],
  }),
  galleries: many(galleries),
}));

export const articlesRelations = relations(articles, ({ one }) => ({
  author: one(users, {
    fields: [articles.authorId],
    references: [users.id],
  }),
  division: one(divisions, {
    fields: [articles.divisionId],
    references: [divisions.id],
  }),
}));

export const galleriesRelations = relations(galleries, ({ one, many }) => ({
  event: one(events, {
    fields: [galleries.eventId],
    references: [events.id],
  }),
  period: one(periods, {
    fields: [galleries.periodId],
    references: [periods.id],
  }),
  division: one(divisions, {
    fields: [galleries.divisionId],
    references: [divisions.id],
  }),
  images: many(galleryImages),
}));

export const galleryImagesRelations = relations(galleryImages, ({ one }) => ({
  gallery: one(galleries, {
    fields: [galleryImages.galleryId],
    references: [galleries.id],
  }),
}));

export const recruitmentsRelations = relations(recruitments, ({ one, many }) => ({
  period: one(periods, {
    fields: [recruitments.periodId],
    references: [periods.id],
  }),
  interestedDivision: one(divisions, {
    fields: [recruitments.interestedDivisionId],
    references: [divisions.id],
  }),
  logs: many(recruitmentLogs),
}));

export const recruitmentLogsRelations = relations(recruitmentLogs, ({ one }) => ({
  recruitment: one(recruitments, {
    fields: [recruitmentLogs.recruitmentId],
    references: [recruitments.id],
  }),
  changedByUser: one(users, {
    fields: [recruitmentLogs.changedBy],
    references: [users.id],
  }),
}));

export const mediaAssetsRelations = relations(mediaAssets, () => ({}));

// ==========================================
// NEW MODULES: DIVISION SPECIFIC TABLES
// ==========================================

// 1. DKM Module
export const dkmJadwalPetugas = pgTable('dkm_jadwal_petugas', {
  id: serial('id').primaryKey(),
  hari: varchar('hari', { length: 50 }).notNull(),
  waktu: varchar('waktu', { length: 50 }).notNull(),
  jenisTugas: varchar('jenis_tugas', { length: 50 }).notNull(),
  namaPetugas: varchar('nama_petugas', { length: 150 }).notNull(),
  kontak: varchar('kontak', { length: 50 }),
  statusKonfirmasi: varchar('status_konfirmasi', { length: 50 }).default('Menunggu Konfirmasi'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dkmInventaris = pgTable('dkm_inventaris', {
  id: serial('id').primaryKey(),
  kodeBarang: varchar('kode_barang', { length: 50 }).unique().notNull(),
  namaBarang: varchar('nama_barang', { length: 150 }).notNull(),
  kategori: varchar('kategori', { length: 100 }), // Audio/Ibadah/Kebersihan
  jumlah: integer('jumlah').default(1).notNull(),
  kondisi: varchar('kondisi', { length: 50 }).notNull(),
  lokasi: varchar('lokasi', { length: 100 }).notNull(),
  tglAudit: timestamp('tgl_audit').notNull(),
  fotoUrl: varchar('foto_url', { length: 500 }),
});

export const dkmInventarisAudit = pgTable('dkm_inventaris_audit', {
  id: serial('id').primaryKey(),
  inventarisId: integer('inventaris_id').notNull().references(() => dkmInventaris.id, { onDelete: 'cascade' }),
  bulan: varchar('bulan', { length: 7 }).notNull(), // Format: YYYY-MM
  kondisiSaatIni: text('kondisi_saat_ini').notNull(),
  jumlahAktual: integer('jumlah_aktual'),
  auditorName: varchar('auditor_name', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dkmPiketKebersihan = pgTable('dkm_piket_kebersihan', {
  id: serial('id').primaryKey(),
  tanggal: timestamp('tanggal').notNull(),
  zonaArea: varchar('zona_area', { length: 100 }).notNull(),
  penanggungJawab: varchar('penanggung_jawab', { length: 150 }).notNull(),
  checklistTugas: text('checklist_tugas'),
  statusKebersihan: varchar('status_kebersihan', { length: 50 }).default('Belum Selesai'),
});

// 2. Kaderisasi Module
export const kaderDatabase = pgTable('kader_database', {
  id: serial('id').primaryKey(),
  nim: varchar('nim', { length: 50 }).unique().notNull(),
  nama: varchar('nama', { length: 150 }).notNull(),
  prodiAngkatan: varchar('prodi_angkatan', { length: 100 }),
  gender: varchar('gender', { length: 20 }), // Ikhwan/Akhwat
  noWa: varchar('no_wa', { length: 50 }),
  divisi: varchar('divisi', { length: 100 }),
  statusKaderisasi: varchar('status_kaderisasi', { length: 100 }),
  skills: text('skills'),
});

export const kaderMentoringAbsensi = pgTable('kader_mentoring_absensi', {
  id: serial('id').primaryKey(),
  namaHalaqah: varchar('nama_halaqah', { length: 150 }).notNull(),
  mentor: varchar('mentor', { length: 150 }).notNull(),
  tanggal: timestamp('tanggal').notNull(),
  materi: varchar('materi', { length: 255 }),
  daftarHadir: text('daftar_hadir'), // Storing JSON string for simplicity or comma separated
  evaluasi: text('evaluasi'),
});

// 3. Kominfo Module
export const kominfoContentPlanner = pgTable('kominfo_content_planner', {
  id: serial('id').primaryKey(),
  judulKonten: varchar('judul_konten', { length: 255 }).notNull(),
  platform: varchar('platform', { length: 100 }).notNull(),
  format: varchar('format', { length: 100 }),
  pic: varchar('pic', { length: 150 }), // PIC Desainer/Copywriter
  status: varchar('status', { length: 50 }).default('Draft'),
  tanggalPosting: timestamp('tanggal_posting'),
});

// 4. Pensos Module
export const pensosKajianKelas = pgTable('pensos_kajian_kelas', {
  id: serial('id').primaryKey(),
  namaKelas: varchar('nama_kelas', { length: 150 }).notNull(),
  kategori: varchar('kategori', { length: 100 }),
  level: varchar('level', { length: 50 }),
  noPertemuan: integer('no_pertemuan'),
  deskripsiMateri: text('deskripsi_materi'),
  linkFile: varchar('link_file', { length: 500 }),
});

export const pensosKegiatanSosial = pgTable('pensos_kegiatan_sosial', {
  id: serial('id').primaryKey(),
  namaAgenda: varchar('nama_agenda', { length: 255 }).notNull(),
  tanggal: timestamp('tanggal').notNull(),
  totalAnggaran: varchar('total_anggaran', { length: 150 }),
  targetLokasi: varchar('target_lokasi', { length: 255 }),
  jumlahPenerima: integer('jumlah_penerima'),
  pic: varchar('pic', { length: 150 }),
  statusLpj: varchar('status_lpj', { length: 50 }).default('Belum Selesai'),
});

export const pensosRelasiFsldk = pgTable('pensos_relasi_fsldk', {
  id: serial('id').primaryKey(),
  namaKampus: varchar('nama_kampus', { length: 255 }).notNull(),
  levelWilayah: varchar('level_wilayah', { length: 100 }), // Puskomda/Puskomnas
  namaHumas: varchar('nama_humas', { length: 150 }),
  noTelp: varchar('no_telp', { length: 50 }),
  agendaKolaborasi: text('agenda_kolaborasi'),
});

// 5. Seni & Olahraga Module
export const seniOlahragaAgenda = pgTable('seni_olahraga_agenda', {
  id: serial('id').primaryKey(),
  topikLatihan: varchar('topik_latihan', { length: 255 }).notNull(),
  kategori: varchar('kategori', { length: 100 }).notNull(), // Seni/Hadrah/Taklim vs Olahraga
  jadwal: timestamp('jadwal').notNull(),
  lokasi: varchar('lokasi', { length: 255 }),
  pemateri: varchar('pemateri', { length: 150 }),
  targetPeserta: varchar('target_peserta', { length: 150 }),
  status: varchar('status', { length: 50 }).default('Terjadwal'),
});

// 6. Announcements Module
export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  targetRole: varchar('target_role', { length: 50 }).notNull(), // 'ALL', 'admin_dkm', etc.
  isActive: boolean('is_active').default(true).notNull(),
  createdBy: integer('created_by').notNull().references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const announcementAcknowledgments = pgTable('announcement_acknowledgments', {
  id: serial('id').primaryKey(),
  announcementId: integer('announcement_id').notNull().references(() => announcements.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  isRead: boolean('is_read').default(true).notNull(),
  replyMessage: text('reply_message'),
  repliedAt: timestamp('replied_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  unq: unique('announcement_user_idx').on(table.announcementId, table.userId)
}));

// --- DIVISION NOTES ---
export const divisionNotes = pgTable('division_notes', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  divisionId: integer('division_id'), // Nullable if superadmin general note
  createdBy: integer('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});


// --- PENSOS KUNJUNGAN TOKOH ---
export const pensosKunjunganTokoh = pgTable('pensos_kunjungan_tokoh', {
  id: serial('id').primaryKey(),
  namaTokoh: varchar('nama_tokoh', { length: 255 }).notNull(),
  kategori: varchar('kategori', { length: 100 }).notNull(), // Ulama / Tokoh Masyarakat / Pejabat
  tanggal: timestamp('tanggal').notNull(),
  tujuan: text('tujuan').notNull(),
  hasilKunjungan: text('hasil_kunjungan'),
  pic: varchar('pic', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).default('Terjadwal').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- ACTIVITY LOGS ---
export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  divisionId: integer('division_id').references(() => divisions.id),
  action: varchar('action', { length: 50 }).notNull(), // CREATE, UPDATE, DELETE
  entityType: varchar('entity_type', { length: 50 }).notNull(), // e.g., PROGRAM, EVENT, ARTICLE
  entityName: varchar('entity_name', { length: 255 }).notNull(),
  details: text('details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
  division: one(divisions, {
    fields: [activityLogs.divisionId],
    references: [divisions.id],
  }),
}));

// --- BENDAHARA / KEUANGAN MODULE ---
export const transactionTypeEnum = pgEnum('transaction_type', ['IN', 'OUT']);

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').references(() => periods.id),
  type: transactionTypeEnum('type').notNull(),
  category: varchar('category', { length: 100 }).notNull(),
  amount: integer('amount').notNull(), // dalam rupiah
  date: timestamp('date').notNull(),
  description: text('description').notNull(),
  proofUrl: varchar('proof_url', { length: 500 }),
  recordedBy: integer('recorded_by').notNull().references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const transactionsRelations = relations(transactions, ({ one }) => ({
  period: one(periods, {
    fields: [transactions.periodId],
    references: [periods.id],
  }),
  recordedByUser: one(users, {
    fields: [transactions.recordedBy],
    references: [users.id],
  }),
}));

// --- BENDAHARA: Kategori Transaksi ---
export const transactionCategories = pgTable('transaction_categories', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  type: transactionTypeEnum('type').notNull(), // IN or OUT
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- BENDAHARA: Anggaran per Kategori ---
export const budgetAllocations = pgTable('budget_allocations', {
  id: serial('id').primaryKey(),
  periodId: integer('period_id').references(() => periods.id),
  category: varchar('category', { length: 100 }).notNull(),
  amount: integer('amount').notNull(), // alokasi anggaran
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- BENDAHARA: Pengajuan Dana ---
export const fundRequestStatusEnum = pgEnum('fund_request_status', ['PENDING', 'APPROVED', 'REJECTED']);

export const fundRequests = pgTable('fund_requests', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  amount: integer('amount').notNull(),
  requestedBy: integer('requested_by').notNull().references(() => users.id),
  divisionId: integer('division_id').references(() => divisions.id),
  status: fundRequestStatusEnum('status').default('PENDING').notNull(),
  note: text('note'), // catatan dari bendahara
  reviewedBy: integer('reviewed_by').references(() => users.id),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fundRequestsRelations = relations(fundRequests, ({ one }) => ({
  requester: one(users, {
    fields: [fundRequests.requestedBy],
    references: [users.id],
  }),
  division: one(divisions, {
    fields: [fundRequests.divisionId],
    references: [divisions.id],
  }),
  reviewer: one(users, {
    fields: [fundRequests.reviewedBy],
    references: [users.id],
    relationName: 'reviewer',
  }),
}));

// --- BENDAHARA: Database Donatur ---
export const donors = pgTable('donors', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  contact: varchar('contact', { length: 100 }),
  email: varchar('email', { length: 255 }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- MITRA KAMI (Partners) ---
export const mitra = pgTable('mitra', {
  id: serial('id').primaryKey(),
  nama: varchar('nama', { length: 255 }).notNull(),
  logoUrl: varchar('logo_url', { length: 500 }).notNull(),
  websiteUrl: varchar('website_url', { length: 500 }),
  isActive: boolean('is_active').default(true).notNull(),
  orderIndex: integer('order_index').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- REELS DAKWAH ---
export const reels = pgTable('reels', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  speaker: varchar('speaker', { length: 255 }), // Nama Da'i / Pembicara / Pemateri
  isLdkDai: boolean('is_ldk_dai').default(true).notNull(), // Tampilkan badge "Da'i LDK"
  videoUrl: varchar('video_url', { length: 1000 }).notNull(),
  thumbnailUrl: varchar('thumbnail_url', { length: 1000 }),
  duration: integer('duration'), // Durasi video dalam detik (opsional)
  likesCount: integer('likes_count').default(0).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  orderIndex: integer('order_index').default(0).notNull(),
  status: reelStatusEnum('status').default('PUBLISHED').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Reel = typeof reels.$inferSelect;
export type NewReel = typeof reels.$inferInsert;

// --- LDK REMINDER BOT ---
export const reminderBotSettings = pgTable('reminder_bot_settings', {
  id: serial('id').primaryKey(),
  isEnabled: boolean('is_enabled').default(false).notNull(),
  testMode: boolean('test_mode').default(true).notNull(),
  provider: varchar('provider', { length: 50 }).default('baileys_worker').notNull(),
  botPhoneNumber: varchar('bot_phone_number', { length: 30 }),
  targetGroupId: varchar('target_group_id', { length: 100 }),
  targetGroupName: varchar('target_group_name', { length: 255 }),
  frequency: varchar('frequency', { length: 30 }).default('daily').notNull(),
  sendHourWib: integer('send_hour_wib').default(8).notNull(),
  messageTemplate: text('message_template').default(
    'Assalamu\'alaikum Wr. Wb.\n\n📢 *PENGINGAT PROGRAM KERJA LDK AL-HIDAYAH*\n\n📌 *Program:* {{program_name}}\n🗓️ *Jadwal:* {{schedule}}\n📊 *Status:* {{status}}\n🎯 *Tujuan:* {{objective}}\n📝 *Deskripsi:* {{description}}\n\nMohon kesiapan dan koordinasi seluruh pengurus terkait. Jazakumullahu khairan katsiran.\nWassalamu\'alaikum Wr. Wb.'
  ).notNull(),
  templateGroupUniversal: text('template_group_universal'),
  templateDmUniversal: text('template_dm_universal'),
  templatesMilestone: jsonb('templates_milestone').$type<Record<string, { group?: string; dm?: string }>>().default({}).notNull(),
  selectedProgramIds: jsonb('selected_program_ids').$type<number[]>().default([]).notNull(),
  bidangRouting: jsonb('bidang_routing').$type<Record<string, {
    active: boolean;
    sendGroupMention: boolean;
    sendDmKabid: boolean;
    kabidPhoneRaw: string;
    kabidJid: string;
    selectedProgramIds: number[];
  }>>().default({}).notNull(),
  workerStatus: varchar('worker_status', { length: 30 }).default('disconnected').notNull(),
  workerQrCode: text('worker_qr_code'),
  workerLastSeenAt: timestamp('worker_last_seen_at'),
  availableGroups: jsonb('available_groups').$type<Array<{ id: string; subject: string }>>().default([]).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reminderBotOutbox = pgTable('reminder_bot_outbox', {
  id: serial('id').primaryKey(),
  programId: integer('program_id').references(() => programs.id, { onDelete: 'set null' }),
  targetGroupId: varchar('target_group_id', { length: 100 }).notNull(),
  targetLabel: varchar('target_label', { length: 255 }),
  mentions: jsonb('mentions').$type<string[]>().default([]).notNull(),
  message: text('message').notNull(),
  dedupKey: varchar('dedup_key', { length: 150 }).unique(),
  triggeredBy: varchar('triggered_by', { length: 30 }).default('cron').notNull(),
  status: varchar('status', { length: 20 }).default('pending').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  lastError: text('last_error'),
  sentAt: timestamp('sent_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reminderBotLogs = pgTable('reminder_bot_logs', {
  id: serial('id').primaryKey(),
  programId: integer('program_id').references(() => programs.id, { onDelete: 'set null' }),
  targetGroupId: varchar('target_group_id', { length: 100 }).notNull(),
  targetLabel: varchar('target_label', { length: 255 }),
  mentions: jsonb('mentions').$type<string[]>().default([]).notNull(),
  message: text('message').notNull(),
  status: varchar('status', { length: 20 }).notNull(),
  providerResponse: text('provider_response'),
  triggeredBy: varchar('triggered_by', { length: 30 }).default('cron').notNull(),
  dedupKey: varchar('dedup_key', { length: 150 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});




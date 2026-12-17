This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Database

This project uses MongoDB with Mongoose and NextAuth Credentials. Copy `.env.example` to `.env.local`, set `MONGODB_URI`, and replace both authentication placeholders with separate random values of at least 32 bytes before starting the app. In PowerShell, generate a value with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

The schemas in `models/index.ts` cover users and roles, classes, subjects, teacher assignments, schedules, learning materials and per-student material progress/bookmarks, tasks and submissions, online quizzes/exams and student attempts, grades, daily attendance, and teacher activity. Online assessments support timed multiple-choice and essay questions, unlimited attempts, server-side scoring, teacher essay grading, and automatic transcript updates using the average of completed attempts. Task submission files are stored in MongoDB GridFS. Models use timestamps and references between related records; user password hashes are excluded from query results by default. MongoDB creates collections and indexes when models are first used. Existing assessment databases need the one-time attempt-index migration described below.

1. Start the app and open `/setup` to create the first Admin account. Enter an Admin ID/username, name, email, password, and the `INITIAL_ADMIN_SETUP_TOKEN` value from `.env.local`. Setup is disabled if the database already contains any user.
2. Sign in at `/login` using the Admin role, email, and password. Passwords are stored as bcrypt hashes.
3. While signed in as Admin, create role accounts with `POST /api/Admin/users`. Send JSON with `name`, `email`, `password` (at least 12 characters), and `role` (`Siswa`, `Guru`, `Admin`, `Kepsek`, or `Kurikulum`). Student accounts also require `nisn`; teacher accounts require `nip`. The same endpoint supports `GET` to list accounts.

Role CRUD is scoped to the records each role owns. Admin manages student accounts at `/admin/kelas-siswa` (create, edit, assign class, and deactivate) and schedules with `GET`/`POST /api/Admin/jadwal`, `PATCH`/`DELETE /api/Admin/jadwal/:id`. Account deactivation preserves academic history. Guru can create and edit their own materials and tasks, publish/unpublish them, and delete them; deletion is blocked when student progress or submissions exist, and task title/class assignment cannot change after a submission. Siswa can update or clear their own material progress/bookmarks and delete only an unsubmitted task draft. Kurikulum can create and edit teacher profiles, deactivate accounts through the status field, and delete their own archived grade reports. Kepsek can create, download, and delete only reports they created; generated reports are immutable snapshots.

The Admin dashboard is restricted to Admin accounts. Siswa accounts are redirected to `/siswa`, where the dashboard shows their own class schedule, active learning materials, tasks and submission status, attendance summary, and grades from MongoDB. The `/siswa/materi` page lists the student's active-class materials; students can filter/search, bookmark materials, and save their learning progress. The `/siswa/tugas` page lets students save drafts or submit ZIP/PDF files and GitHub/GitLab links for active class tasks; teachers can download those submissions from `/guru/penilaian`. The `/siswa/jadwal` page displays the student's weekly and daily class schedule and exports calendar events as an `.ics` file. The `/siswa/nilai` transcript shows semester grades, component-weighted averages, KKM progress, class rank, teacher feedback, and printable/CSV exports using the student's assigned class and academic year. Teachers record the assessment component and feedback when grading at `/guru/penilaian`. Grade component fields are stored in MongoDB; earlier grades without a component are mapped from their existing assessment type. Subject KKM defaults to 75, and no manual migration is required. Student identity uses the existing `User` role, NISN, and class assignment; per-material progress and task submissions are stored in MongoDB, with files in GridFS, and collections are created automatically without a manual migration. Guru accounts are redirected to `/guru`, where the dashboard shows their own teaching assignments, materials, tasks, schedule, and completed submissions that need grading. Kurikulum accounts are redirected to `/kurikulum`, a dashboard with teacher, grade, subject, and schedule summaries from MongoDB. The Kurikulum teacher directory is available at `/kurikulum/guru`: it reads subject/class assignments from the existing collections and supports searching, filtering, CSV export, teacher creation, and profile/status updates. Department filters use the category of each assigned subject; no duplicate department field or schema migration is required. Class management is available at `/guru/kelolakelas`: teachers can create SMK classes through `POST /api/Guru/kelas`; the class is assigned to its creator as homeroom teacher, and students are assigned by Admin. Teachers can record today's attendance through `POST /api/Guru/absensi` for classes they teach or lead.

Teachers manage learning materials and tasks at `/guru/materitugas`. Materials can be created through `POST /api/Guru/materi`, and tasks through `POST /api/Guru/tugas`; both endpoints restrict content to an assigned class and subject. Material links must use HTTP or HTTPS. Teachers can edit their own content and switch materials or tasks between `Draft` and `Aktif` using `PATCH /api/Guru/materi/:id` and `PATCH /api/Guru/tugas/:id`. Kurikulum accounts can generate subject/class/semester grade summaries at `/kurikulum/generate-nilai`. Student previews and generated CSV reports use active classes, enrolled active students, and weighted grades from MongoDB. Generated files are stored in the `CurriculumReport` collection and are only visible to the Kurikulum account that created them; no manual migration is required. Kepsek accounts use the existing `Kepsek` user role and sign in to `/kepsek`, which displays live student attendance, grade/KKM summaries, top performers, and downloadable reports. The dedicated teacher performance, student ranking, and activity monitoring pages are available at `/kepsek/laporan-guru`, `/kepsek/laporan-siswa`, and `/kepsek/monitoring`. Monitoring combines persisted teacher activities, class attendance, and student task activity logs, and refreshes automatically; failed requests are not shown because they are not currently stored. The student ranking is calculated from weighted grades for the current semester and active academic year. Teacher performance summarizes student attendance entries created by each teacher and materials for the active academic year; it does not represent teacher attendance, which is not collected by the current system. `POST /api/Kepsek/laporan` creates CSV reports for teachers, teacher performance, student rankings, activity monitoring, students, grades, or student attendance and archives the generated file in the `SchoolReport` collection; `GET /api/Kepsek/laporan/:id` downloads an archived report, and `DELETE /api/Kepsek/laporan/:id` removes only an archive created by the signed-in Kepsek. Reports are restricted to Kepsek accounts. Classes are configured for SMK grades 10–12. Use the existing `connectToDatabase` helper from `lib/mongoodb.ts` in server-side code before querying or saving records.
Teachers create timed multiple-choice and essay quizzes/exams for their assigned classes at `/guru/asesmen`, review each attempt, and grade essay answers. Students can retake an assessment without a limit at `/siswa/asesmen`; the server checks class membership and the assessment/time window, scores multiple-choice answers, and records the average of completed attempts in the transcript. Essays remain pending until the teacher grades all essay answers. Students without an assigned class are told to contact an Admin. Teachers can view and download an authorized class/subject/semester grade summary as CSV at `/guru/rekap-nilai`.

### Assessment database upgrade

When upgrading an existing database to support question types and repeat attempts, configure `MONGODB_URI` in `.env.local` and run this migration once before presenting:

```powershell
npm run migrate:assessment-attempts
```

The migration marks existing questions as multiple choice, sets existing attempts to attempt 1, creates the compound attempt index, and removes the old one-attempt-per-student index. It is safe to rerun. Do not run it against a production database without a current backup.

## Demo Siswa Account

Create or reset a local/demo Siswa account in MongoDB:

```powershell
npm run create:siswa
```

Default login credentials:

- Role: `Siswa`
- Email: `siswa.demo@citra.local`
- NISN: `222310892`
- Password: `Siswa#2026!!`

Sign in at `/login`, choose `Siswa`, then enter the email or NISN and password. Passwords are stored as bcrypt hashes. Override the defaults with `DEMO_STUDENT_NAME`, `DEMO_STUDENT_EMAIL`, `DEMO_STUDENT_NISN`, and `DEMO_STUDENT_PASSWORD` in `.env.local`. Set `DEMO_STUDENT_CLASSROOM` to an active classroom's MongoDB ID to assign the demo account to a class. Change the demo password before using this account outside a local/demo environment.

## Demo Guru Accounts

Guru credentials are configured in `.env.local` and can be created or reset in MongoDB with:

```powershell
npm run create:guru
```

The script creates/updates two active Guru accounts and bcrypt-hashes their passwords:

- Ibu Siti Aminah
- Bapak Budi Santoso

The email, NIP, and password values are listed in the `DEMO_TEACHER_*` entries in `.env.local`.

## Demo Kurikulum Account

Create or reset the active Kurikulum demo account in MongoDB with `create-kurikulum.mjs`:

```powershell
npm run create:kurikulum
```

Default login credentials:

- Role: `Kurikulum`
- Email: `kurikulum.demo@citra.local`
- Username: `kurikulum`
- Password: `Kurikulum#2026!`

Sign in at `/login`, choose the `Kurikulum` role, then enter the email or username and password. The script bcrypt-hashes the password and creates/updates the `users` collection entry. Override the defaults with `DEMO_CURRICULUM_NAME`, `DEMO_CURRICULUM_USERNAME`, `DEMO_CURRICULUM_EMAIL`, and `DEMO_CURRICULUM_PASSWORD` in `.env.local`. Change the demo password before using this account outside a local/demo environment.

## Demo Kepsek Account

Create or reset the active Kepsek demo account in MongoDB with:

```powershell
npm run create:kepsek
```

Default login credentials:

- Role: `Kepsek`
- Email: `kepsek.demo@citra.local`
- Username: `kepsek.demo`
- Password: `Kepsek#2026!!`

Sign in at `/login`, choose the `Kepsek` role, and enter the email or username with the password above. The script stores a bcrypt hash in the existing `users` collection. Override the defaults with `DEMO_PRINCIPAL_NAME`, `DEMO_PRINCIPAL_USERNAME`, `DEMO_PRINCIPAL_EMAIL`, and `DEMO_PRINCIPAL_PASSWORD` in `.env.local`. Change the demo password before using this account outside a local/demo environment.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

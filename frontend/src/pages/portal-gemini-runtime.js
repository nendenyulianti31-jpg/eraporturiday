export function initPortalRuntime({ api, onNavigate }) {
      'use strict';

      var trackedGlobalListeners = [];
      var activeScrollSpy = null;
      var trackedTimeouts = [];
      var trackedIntervals = [];
      var trackedFrames = [];
      var nativeAddEventListener = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (this === window || this === document) trackedGlobalListeners.push({ target: this, type: type, listener: listener, options: options });
        return nativeAddEventListener.call(this, type, listener, options);
      };
      function trackedTimeout(callback, delay) {
        var id = window.setTimeout(function () {
          trackedTimeouts = trackedTimeouts.filter(function (item) { return item !== id; });
          callback();
        }, delay);
        trackedTimeouts.push(id);
        return id;
      }
      function trackedInterval(callback, delay) {
        var id = window.setInterval(callback, delay);
        trackedIntervals.push(id);
        return id;
      }
      function trackedFrame(callback) {
        var id = window.requestAnimationFrame(function (time) {
          trackedFrames = trackedFrames.filter(function (item) { return item !== id; });
          callback(time);
        });
        trackedFrames.push(id);
        return id;
      }


      var THEME_KEY = 'siakad-theme';

      var ANNOUNCEMENTS = [
        {
          id: 'pleno-ganjil',
          date: '2026-12-14',
          shortDate: '14 Des',
          monthKey: '2026-12',
          category: 'Akademik',
          title: 'Rapat pleno kenaikan nilai semester ganjil',
          time: '09:00–12:00 WIB',
          location: 'Ruang Guru',
          audience: 'Wakasek Kurikulum & Wali kelas',
          summary: 'Evaluasi akhir capaian nilai siswa dan penetapan hasil rapor semester ganjil 2026/2027.',
          body: [
            'Seluruh wali kelas dan guru mata pelajaran diharapkan menghadiri rapat pleno evaluasi nilai semester ganjil di Ruang Guru.',
            'Mohon memastikan seluruh komponen nilai praktik, tugas terstruktur, dan penilaian akhir sudah terverifikasi sebelum rapat dimulai.',
            'Ringkasan hasil pleno akan diunggah ke arsip SIAKAD oleh operator sekolah pada hari yang sama.'
          ],
          attachment: 'Undangan-Pleno-Ganjil-2026.pdf'
        },
        {
          id: 'rkas-tw4',
          date: '2026-12-18',
          shortDate: '18 Des',
          monthKey: '2026-12',
          category: 'Administrasi',
          title: 'Penyerahan laporan akhir RKAS triwulan IV',
          time: '08:00–15:00 WIB',
          location: 'Ruang Bendahara',
          audience: 'Bendahara & Staf TU',
          summary: 'Pengumpulan bukti transaksi dan rekapitulasi kegiatan sekolah triwulan IV tahun anggaran 2026.',
          body: [
            'Penanggung jawab kegiatan dan staf tata usaha diminta menyerahkan berkas pertanggungjawaban anggaran triwulan IV paling lambat pukul 15:00 WIB.',
            'Pastikan format rekapitulasi menggunakan templat terbaru yang telah dibagikan melalui layanan administrasi SIAKAD.'
          ],
          attachment: 'Rekap-RKAS-TW4-2026.xlsx'
        },
        {
          id: 'verifikasi-akun',
          date: '2027-01-02',
          shortDate: '02 Jan',
          monthKey: '2027-01',
          category: 'Administrasi',
          title: 'Pembaruan data dan verifikasi akun SIAKAD',
          time: '08:00–16:00 WIB',
          location: 'Portal SIAKAD',
          audience: 'Guru, Wali kelas & Staf TU',
          summary: 'Verifikasi NIP/email sekolah serta penyesuaian hak akses Erapor dan Presensi di SIAKAD.',
          body: [
            'Dalam rangka persiapan Semester Genap 2026/2027, seluruh guru, wali kelas, dan staf tata usaha diimbau melakukan verifikasi NIP, email sekolah, dan hak akses Erapor maupun Presensi di SIAKAD.',
            'Apabila ditemukan perbedaan data rombel atau mata pelajaran yang diampu, segera ajukan perbaikan melalui formulir Kontak Operator pada halaman ini.',
            'Akun yang telah terverifikasi dapat langsung digunakan untuk masuk ke layanan SIAKAD dan Presensi melalui satu akun sekolah.'
          ],
          attachment: 'Panduan-Verifikasi-SIAKAD-2027.pdf'
        },
        {
          id: 'hari-pertama-genap',
          date: '2027-01-04',
          shortDate: '04 Jan',
          monthKey: '2027-01',
          category: 'Akademik',
          title: 'Hari pertama masuk Semester Genap 2026/2027',
          time: '07:00–15:00 WIB',
          location: 'SMK Tutwuri Handayani Cimahi',
          audience: 'Seluruh siswa & Guru',
          summary: 'Kegiatan belajar mengajar Semester Genap dimulai dengan apel pagi dan pengarahan wali kelas.',
          body: [
            'Seluruh siswa kelas X, XI, dan XII diwajibkan hadir pukul 06:45 WIB untuk mengikuti apel pembukaan Semester Genap di lapangan utama.',
            'Presensi harian mulai dicatat secara penuh pada sistem Presensi terpadu sejak pukul 07:00 WIB.',
            'Jadwal pelajaran terbaru dapat dilihat masing-masing siswa dan guru setelah masuk ke SIAKAD.'
          ],
          attachment: 'Kalender-Genap-2026-2027.pdf'
        },
        {
          id: 'sinkronisasi-rombel',
          date: '2027-01-08',
          shortDate: '08 Jan',
          monthKey: '2027-01',
          category: 'Akademik',
          title: 'Batas akhir sinkronisasi rombel dan arsip Erapor',
          time: '15:00 WIB',
          location: 'Ruang Operator / SIAKAD',
          audience: 'Wali kelas & Operator',
          summary: 'Penutupan sementara perubahan daftar rombel agar arsip Erapor Semester Genap berjalan konsisten.',
          body: [
            'Wali kelas diminta memeriksa kembali daftar siswa aktif di masing-masing rombel sebelum batas waktu sinkronisasi pukul 15:00 WIB.',
            'Perubahan data mutasi siswa yang masuk setelah tanggal tersebut akan diproses pada periode pembaruan berikutnya.'
          ],
          attachment: 'Ceklis-Sinkronisasi-Rombel.pdf'
        },
        {
          id: 'pembekalan-pkl',
          date: '2027-01-11',
          shortDate: '11 Jan',
          monthKey: '2027-01',
          category: 'Akademik',
          title: 'Pembekalan dan pelepasan PKL kelas XI',
          time: '08:30–11:30 WIB',
          location: 'Aula Utama Lantai 2',
          audience: 'Siswa kelas XI & Pembimbing',
          summary: 'Pengarahan tata tertib industri, pengisian jurnal, dan koordinasi guru pembimbing PKL.',
          body: [
            'Siswa kelas XI peserta Praktik Kerja Lapangan (PKL) wajib mengikuti sesi pembekalan mengenai etika kerja, keselamatan bengkel, dan pelaporan kehadiran.',
            'Buku saku panduan PKL dapat diunduh langsung pada lampiran pengumuman ini.'
          ],
          attachment: 'Buku-Saku-PKL-2027.pdf'
        },
        {
          id: 'verifikasi-ukk',
          date: '2027-01-18',
          shortDate: '18 Jan',
          monthKey: '2027-01',
          category: 'Ujian',
          title: 'Verifikasi daftar peserta UKK kelas XII',
          time: '08:00–14:00 WIB',
          location: 'Bengkel & Lab Kompetensi',
          audience: 'Siswa kelas XII & Kajur',
          summary: 'Pemeriksaan kesesuaian data identitas dan pilihan paket kompetensi Uji Kompetensi Keahlian.',
          body: [
            'Ketua jurusan bersama siswa kelas XII melakukan pengecekan akhir daftar peserta UKK 2027 beserta pembagian sesi laboratorium.',
            'Pastikan penulisan nama lengkap dan NIS pada daftar sesuai dengan dokumen resmi sekolah.'
          ],
          attachment: 'Daftar-Peserta-UKK-2027.pdf'
        },
        {
          id: 'konfirmasi-tagihan',
          date: '2027-01-25',
          shortDate: '25 Jan',
          monthKey: '2027-01',
          category: 'Administrasi',
          title: 'Konfirmasi jadwal tagihan dan perencanaan RKAS lanjutan',
          time: '09:00–14:00 WIB',
          location: 'Layanan TU / SIAKAD',
          audience: 'Orang tua, Bendahara & Staf TU',
          summary: 'Pembaruan jadwal administrasi keuangan semester genap dan layanan konsultasi orang tua.',
          body: [
            'Layanan tata usaha membuka loket konfirmasi administrasi keuangan semester genap serta perencanaan kebutuhan kegiatan praktikum.',
            'Orang tua yang memerlukan jadwal konsultasi dapat menghubungi nomor telepon resmi sekolah pada jam kerja.'
          ],
          attachment: 'Surat-Edaran-Keuangan-Jan2027.pdf'
        },
        {
          id: 'simulasi-ukk',
          date: '2027-02-05',
          shortDate: '05 Feb',
          monthKey: '2027-02',
          category: 'Ujian',
          title: 'Simulasi teknis Uji Kompetensi Keahlian (UKK)',
          time: '07:30–13:00 WIB',
          location: 'Lab & Bengkel Jurusan',
          audience: 'Siswa kelas XII & Penguji',
          summary: 'Uji coba perangkat, jaringan, dan alur penilaian bersama penguji internal sebelum pelaksanaan utama.',
          body: [
            'Simulasi dilaksanakan di masing-masing laboratorium kompetensi keahlian untuk memastikan seluruh perangkat siap digunakan.',
            'Siswa kelas XII hadir 15 menit sebelum sesi dimulai dengan mengenakan pakaian praktik lengkap.'
          ],
          attachment: 'Jadwal-Simulasi-UKK-Feb2027.pdf'
        },
        {
          id: 'sosialisasi-proyek',
          date: '2027-02-12',
          shortDate: '12 Feb',
          monthKey: '2027-02',
          category: 'Akademik',
          title: 'Sosialisasi proyek penguatan profil pelajar SMK',
          time: '09:00–11:30 WIB',
          location: 'Aula Utama',
          audience: 'Seluruh siswa kelas X & XI',
          summary: 'Penjelasan tema proyek semester genap, pembagian kelompok, dan jadwal pendampingan guru.',
          body: [
            'Seluruh siswa kelas X dan XI akan mendapatkan paparan mengenai tema proyek kolaboratif lintas mata pelajaran untuk Semester Genap 2026/2027.',
            'Panduan penilaian dan linimasa pengumpulan laporan dapat diunduh melalui lampiran.'
          ],
          attachment: 'Panduan-Proyek-Genap-2027.pdf'
        }
      ];

      var MONTHS = [
        { key: '2026-12', label: 'Desember 2026', year: 2026, month: 11, days: 31, startOffset: 1 },
        { key: '2027-01', label: 'Januari 2027', year: 2027, month: 0, days: 31, startOffset: 4 },
        { key: '2027-02', label: 'Februari 2027', year: 2027, month: 1, days: 28, startOffset: 0 }
      ];

      var QUICK_AGENDA_IDS = ['verifikasi-akun', 'hari-pertama-genap', 'sinkronisasi-rombel', 'pembekalan-pkl'];
      var QUICK_SERVICES = [
        { title: 'Masuk ke SIAKAD', href: 'login.html?service=siakad', icon: 'layers', login: true },
        { title: 'Presensi harian', href: 'login.html?service=presensi', icon: 'calendar-check', login: true },
        { title: 'Panduan pengguna', href: '#panduan', icon: 'book', login: false },
        { title: 'Hubungi operator', href: '#kontak', icon: 'mail', login: false }
      ];

      var GUIDES = {
        siswa: [
          { q: 'Bagaimana cara masuk ke SIAKAD dan Presensi?', a: 'Klik tombol Masuk pada bagian atas portal publik, lalu masukkan NIS atau email sekolah dan kata sandi Anda. Setelah berhasil masuk, pilih kartu SIAKAD atau Presensi.' },
          { q: 'Di mana saya melihat jadwal pelajaran terbaru?', a: 'Masuk ke layanan SIAKAD untuk melihat jadwal pelajaran harian, ruang kelas, serta nama guru pengampu untuk semester berjalan.' },
          { q: 'Bagaimana jika saya lupa kata sandi akun sekolah?', a: 'Gunakan tautan Lupa kata sandi pada halaman login SIAKAD atau hubungi wali kelas dan operator di ruang tata usaha.' }
        ],
        guru: [
          { q: 'Apakah saya harus login ulang untuk pindah dari Presensi ke SIAKAD?', a: 'Tidak. Gunakan tombol ikon 9 titik di pojok kanan atas untuk berpindah antara Presensi dan SIAKAD menggunakan satu sesi akun.' },
          { q: 'Bagaimana cara memverifikasi jadwal mengajar dan Erapor?', a: 'Masuk ke SIAKAD lalu periksa daftar kelas mengajar pada Semester Genap. Jika ada ketidaksesuaian, kirim pesan melalui formulir Kontak Operator.' },
          { q: 'Bagaimana cara mengajukan izin atau tugas luar?', a: 'Buka layanan Presensi, klik tombol Ajukan izin, pilih jenis pengajuan dan tulis keterangan singkat untuk pencatatan harian.' }
        ],
        wali: [
          { q: 'Kapan batas sinkronisasi rombel Semester Genap?', a: 'Batas akhir sinkronisasi rombel dan arsip Erapor adalah 8 Januari 2027 pukul 15:00 WIB. Pastikan data siswa aktif sudah sesuai.' },
          { q: 'Apa yang perlu diperiksa sebelum rapat pleno?', a: 'Pastikan seluruh nilai mata pelajaran, catatan kehadiran siswa, dan status kelengkapan dokumen sudah diverifikasi di SIAKAD.' },
          { q: 'Bagaimana alur bantuan jika ada siswa mutasi?', a: 'Laporkan perubahan data mutasi melalui formulir Kontak Operator dengan topik Data & Erapor agar diperbarui pada periode sinkronisasi berikutnya.' }
        ],
        admin: [
          { q: 'Bagaimana memantau status akun guru, siswa, dan staf?', a: 'Masuk ke SIAKAD menggunakan akun Admin untuk membuka ringkasan jumlah pengguna aktif dan melakukan filter berdasarkan peran.' },
          { q: 'Kapan pembaruan jadwal di portal publik dilakukan?', a: 'Pengumuman dan agenda resmi diperbarui oleh operator sekolah setiap ada surat edaran atau perubahan kalender akademik.' },
          { q: 'Bagaimana menangani tiket bantuan dari formulir kontak?', a: 'Setiap pengiriman pesan menghasilkan kode tiket berformat SKD-2027-XXXX yang dapat dicocokkan saat peninjauan di jam kerja sekolah.' }
        ]
      };

      var state = {
        qiMode: 'agenda',
        activeMilestoneId: 'verifikasi-akun',
        monthIdx: 1, // Januari 2027
        selectedDate: null,
        category: 'Semua',
        search: '',
        agendaView: 'kartu',
        guideRole: 'siswa',
        openFaqKey: 'siswa-0',
        activeDrawerId: null,
        cmdIdx: 0,
        cmdItems: []
      };

      function el(id) { return document.getElementById(id); }

      function esc(str) {
        return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }

      function toast(msg) {
        var host = el('toast-host');
        var item = document.createElement('div');
        item.className = 'toast';
        item.textContent = msg;
        host.appendChild(item);
        trackedFrame(function () { item.classList.add('is-open'); });
        trackedTimeout(function () {
          item.classList.remove('is-open');
          trackedTimeout(function () { item.remove(); }, 220);
        }, 3200);
      }

      function copyText(text, successMsg) {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          toast(successMsg);
        } catch (e) {
          toast('Gagal menyalin teks.');
        }
      }

      function isPreviewSandbox() {
        return window.location.protocol === 'blob:' || window.location.hostname.indexOf('googleusercontent') !== -1;
      }

      /* Login link guard */
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('[data-login-link]') : null;
        if (!a) return;
        e.preventDefault();
        var href = a.getAttribute('href') || '/login';
        if (typeof onNavigate === 'function') onNavigate(href);
      });

      /* Theme toggle */
      document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
          if (window.reatozTheme && window.reatozTheme.set) window.reatozTheme.set(next);
          else { document.documentElement.setAttribute('data-theme', next); try { localStorage.setItem(THEME_KEY, next); } catch (e) {} }
        });
      });

      /* Rolling text helper */
      function rollLabel(container, nextText) {
        if (!container) return;
        var current = container.querySelector('span:last-child');
        if (current && current.textContent === nextText) return;
        var next = document.createElement('span');
        next.textContent = nextText;
        next.className = 'is-entering';
        container.appendChild(next);
        trackedFrame(function () {
          if (current) current.classList.add('is-leaving');
          next.classList.remove('is-entering');
        });
        trackedTimeout(function () {
          if (current && current.parentNode === container) current.remove();
        }, 280);
      }

      /* Live Jakarta Clock & Office Status */
      function updateClock() {
        var now = new Date();
        try {
          var fmt = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Jakarta',
            weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
          });
          var map = {};
          fmt.formatToParts(now).forEach(function (p) { map[p.type] = p.value; });
          var hour = parseInt(map.hour, 10) % 24;
          var min = parseInt(map.minute, 10);
          var totalMin = hour * 60 + min;
          var hhmm = String(hour).padStart(2, '0') + ':' + String(min).padStart(2, '0');
          var dateStr = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            weekday: 'long', day: 'numeric', month: 'short', year: 'numeric'
          }).format(now);
          el('hero-clock').textContent = dateStr + ' · ' + hhmm + ' WIB';

          var wd = (map.weekday || '').toLowerCase();
          var isWeekday = wd !== 'sat' && wd !== 'sun';
          var isOpen = isWeekday && totalMin >= 450 && totalMin <= 960;
          var pill = el('office-status-pill');
          if (isOpen) {
            pill.className = 'cat-pill is-administrasi';
            pill.textContent = 'Buka sekarang · s.d. 16:00 WIB';
          } else {
            pill.className = 'cat-pill is-ujian';
            pill.textContent = isWeekday ? 'Tutup · Buka 07:30 WIB' : 'Tutup · Buka Senin 07:30 WIB';
          }
        } catch (e) {}
      }
      updateClock();
      trackedInterval(updateClock, 15000);

      /* Scroll progress & Nav indicator */
      function updateScrollProgress() {
        var docH = document.documentElement.scrollHeight - window.innerHeight;
        var pct = docH > 0 ? Math.max(0, Math.min(1, window.scrollY / docH)) : 0;
        el('scroll-progress').style.transform = 'scaleX(' + pct + ')';
      }
      window.addEventListener('scroll', updateScrollProgress, { passive: true });
      updateScrollProgress();

      function moveNavIndicator(activeKey) {
        var activeLink = document.querySelector('.nav-link[data-nav="' + activeKey + '"]');
        if (!activeLink || !el('nav-indicator')) return;
        window.dispatchEvent(new CustomEvent('siakad:portal-nav-active', { detail: activeKey }));
        document.querySelectorAll('.nav-link').forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === activeKey); });
        document.querySelectorAll('[data-nav-mobile]').forEach(function (a) { a.classList.toggle('is-active', a.dataset.navMobile === activeKey); });
      }

      /* IntersectionObserver scroll-spy */
      if ('IntersectionObserver' in window) {
        activeScrollSpy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) moveNavIndicator(entry.target.id);
          });
        }, { rootMargin: '-35% 0px -55% 0px' });
        ['beranda', 'pengumuman', 'panduan', 'kontak'].forEach(function (id) {
          var sec = el(id);
          if (sec) activeScrollSpy.observe(sec);
        });
      }

      /* Mobile nav drawer */
      var mobBtn = el('mobile-menu-btn');
      var mobDrawer = el('mobile-drawer');
      mobBtn.addEventListener('click', function () {
        var open = mobDrawer.hidden;
        mobDrawer.hidden = !open;
        mobBtn.setAttribute('aria-expanded', String(open));
      });
      document.querySelectorAll('[data-nav-mobile]').forEach(function (a) {
        a.addEventListener('click', function () {
          mobDrawer.hidden = true;
          mobBtn.setAttribute('aria-expanded', 'false');
        });
      });

      /* Category helper */
      function catClass(cat) {
        if (cat === 'Ujian') return 'ujian';
        if (cat === 'Administrasi') return 'administrasi';
        return 'akademik';
      }

      /* Hero Timeline SVG */
      function dateToX(dateStr) {
        var d = new Date(dateStr + 'T00:00:00Z').getTime();
        var start = new Date('2026-12-01T00:00:00Z').getTime();
        var end = new Date('2027-02-28T00:00:00Z').getTime();
        var pct = Math.max(0, Math.min(1, (d - start) / (end - start)));
        return 14 + pct * 432;
      }

      function renderTimeline() {
        var svg = el('timeline-svg');
        var todayX = dateToX('2027-01-02');
        var active = ANNOUNCEMENTS.find(function (a) { return a.id === state.activeMilestoneId; }) || ANNOUNCEMENTS[2];
        el('tl-readout').textContent = active.shortDate + ' · ' + active.title;

        var desX = dateToX('2026-12-01');
        var janX = dateToX('2027-01-01');
        var febX = dateToX('2027-02-01');

        var dots = ANNOUNCEMENTS.map(function (a) {
          var cx = dateToX(a.date).toFixed(1);
          var isAct = a.id === state.activeMilestoneId;
          var color = a.category === 'Ujian' ? 'var(--cat-ujian)' : (a.category === 'Administrasi' ? 'var(--cat-admin)' : 'var(--cat-akademik)');
          return (
            (isAct ? '<circle cx="' + cx + '" cy="20" r="9" fill="none" stroke="' + color + '" stroke-width="1.5" opacity="0.35" />' : '') +
            '<circle class="tl-dot" cx="' + cx + '" cy="20" r="' + (isAct ? '4.8' : '3.6') + '" fill="' + color + '" data-tl-id="' + a.id + '">' +
            '<title>' + esc(a.shortDate + ' · ' + a.title) + '</title></circle>'
          );
        }).join('');

        svg.innerHTML =
          '<line x1="14" y1="20" x2="446" y2="20" stroke="var(--border)" stroke-width="2" stroke-linecap="round" />' +
          '<line x1="14" y1="20" x2="' + todayX.toFixed(1) + '" y2="20" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" />' +
          '<line x1="' + desX.toFixed(1) + '" y1="14" x2="' + desX.toFixed(1) + '" y2="26" stroke="var(--border)" stroke-width="1" />' +
          '<line x1="' + janX.toFixed(1) + '" y1="14" x2="' + janX.toFixed(1) + '" y2="26" stroke="var(--border)" stroke-width="1" />' +
          '<line x1="' + febX.toFixed(1) + '" y1="14" x2="' + febX.toFixed(1) + '" y2="26" stroke="var(--border)" stroke-width="1" />' +
          '<text x="' + desX.toFixed(1) + '" y="46" font-size="10.5" font-family="var(--font-mono)" fill="var(--text-3)">Des 2026</text>' +
          '<text x="' + janX.toFixed(1) + '" y="46" font-size="10.5" font-family="var(--font-mono)" fill="var(--text-3)">Jan 2027</text>' +
          '<text x="' + (febX - 4).toFixed(1) + '" y="46" font-size="10.5" font-family="var(--font-mono)" fill="var(--text-3)">Feb 2027</text>' +
          dots;

        svg.querySelectorAll('[data-tl-id]').forEach(function (dot) {
          dot.addEventListener('click', function () {
            state.activeMilestoneId = dot.getAttribute('data-tl-id');
            renderTimeline();
            renderQuickList();
          });
          dot.addEventListener('dblclick', function () {
            openDrawer(dot.getAttribute('data-tl-id'));
          });
        });
      }

      el('tl-readout').addEventListener('click', function () {
        openDrawer(state.activeMilestoneId);
      });

      function svcIcon(name) {
        if (name === 'layers') return '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 4.5-9 4.5-9-4.5L12 3Z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/></svg>';
        if (name === 'calendar-check') return '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 16l2 2 4-4"/></svg>';
        if (name === 'book') return '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
        return '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>';
      }

      function renderQuickList() {
        var list = el('quick-list');
        if (state.qiMode === 'agenda') {
          list.innerHTML = QUICK_AGENDA_IDS.map(function (id) {
            var a = ANNOUNCEMENTS.find(function (x) { return x.id === id; });
            var isAct = state.activeMilestoneId === id;
            return '<button type="button" class="quick-row' + (isAct ? ' is-active' : '') + '" data-quick-id="' + id + '">' +
              '<span class="quick-left">' + svcIcon('calendar-check') + '<span>' + esc(a.title) + '</span></span>' +
              '<span class="quick-right">' + esc(a.shortDate) + '</span>' +
            '</button>';
          }).join('');
          list.querySelectorAll('[data-quick-id]').forEach(function (row) {
            var id = row.getAttribute('data-quick-id');
            row.addEventListener('mouseenter', function () {
              state.activeMilestoneId = id;
              renderTimeline();
              list.querySelectorAll('.quick-row').forEach(function (r) { r.classList.toggle('is-active', r === row); });
            });
            row.addEventListener('click', function () {
              state.activeMilestoneId = id;
              renderTimeline();
              openDrawer(id);
            });
          });
          rollLabel(el('hc-footer-roll'), 'Portal SIAKAD · 08:00–16:00 WIB');
        } else {
          list.innerHTML = QUICK_SERVICES.map(function (s) {
            return '<a href="' + s.href + '" class="quick-row"' + (s.login ? ' data-login-link' : '') + '>' +
              '<span class="quick-left">' + svcIcon(s.icon) + '<span>' + esc(s.title) + '</span></span>' +
              '<span class="quick-right">→</span>' +
            '</a>';
          }).join('');
          rollLabel(el('hc-footer-roll'), 'Satu akun untuk SIAKAD & Presensi');
        }
      }

      document.querySelectorAll('[data-qi-mode]').forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          state.qiMode = btn.getAttribute('data-qi-mode');
          el('qi-thumb').style.transform = 'translateX(' + (idx * 100) + '%)';
          document.querySelectorAll('[data-qi-mode]').forEach(function (b) {
            b.classList.toggle('is-active', b === btn);
            b.setAttribute('aria-selected', String(b === btn));
          });
          renderQuickList();
        });
      });

      /* Calendar */
      function renderCalendar() {
        var m = MONTHS[state.monthIdx];
        rollLabel(el('cal-month-roll'), m.label);
        el('cal-prev').disabled = state.monthIdx === 0;
        el('cal-next').disabled = state.monthIdx === MONTHS.length - 1;

        var monthItems = ANNOUNCEMENTS.filter(function (a) { return a.monthKey === m.key; });
        el('cal-month-count').textContent = monthItems.length + ' item';
        el('section-ann-meta').textContent = ANNOUNCEMENTS.length + ' pengumuman · ' + m.label.replace('Desember', 'Des').replace('Januari', 'Jan').replace('Februari', 'Feb');

        var cells = '';
        for (var i = 0; i < m.startOffset; i++) {
          var prevD = (m.key === '2027-01' ? 28 + i : 30 + i);
          cells += '<div class="cal-day is-outside" aria-hidden="true">' + prevD + '</div>';
        }
        for (var d = 1; d <= m.days; d++) {
          var ds = m.key + '-' + String(d).padStart(2, '0');
          var dayItems = ANNOUNCEMENTS.filter(function (a) { return a.date === ds; });
          var isToday = ds === '2027-01-02';
          var isSel = state.selectedDate === ds;
          var dots = dayItems.slice(0, 3).map(function (it) {
            return '<span class="cat-dot cat-' + catClass(it.category) + '"></span>';
          }).join('');
          cells += '<button type="button" class="cal-day' + (isToday ? ' is-today' : '') + (isSel ? ' is-selected' : '') + '" data-cal-date="' + ds + '" aria-label="' + d + ' ' + m.label + '">' +
            '<span>' + d + '</span><span class="cal-dots">' + dots + '</span></button>';
        }
        el('cal-days').innerHTML = cells;
        el('cal-days').querySelectorAll('[data-cal-date]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var ds = btn.getAttribute('data-cal-date');
            state.selectedDate = state.selectedDate === ds ? null : ds;
            renderCalendar();
            renderAgenda();
            renderArchive();
          });
        });
      }

      el('cal-prev').addEventListener('click', function () {
        if (state.monthIdx > 0) { state.monthIdx--; state.selectedDate = null; renderCalendar(); renderAgenda(); }
      });
      el('cal-next').addEventListener('click', function () {
        if (state.monthIdx < MONTHS.length - 1) { state.monthIdx++; state.selectedDate = null; renderCalendar(); renderAgenda(); }
      });
      el('cal-today').addEventListener('click', function () {
        state.monthIdx = 1;
        state.selectedDate = '2027-01-02';
        renderCalendar();
        renderAgenda();
        renderArchive();
      });

      /* Agenda */
      function renderAgenda() {
        var m = MONTHS[state.monthIdx];
        var list = el('agenda-list');
        var dots = el('agenda-snap-dots');
        var items = state.selectedDate
          ? ANNOUNCEMENTS.filter(function (a) { return a.date === state.selectedDate; })
          : ANNOUNCEMENTS.filter(function (a) { return a.monthKey === m.key; });

        el('agenda-title').textContent = state.selectedDate ? 'Agenda ' + state.selectedDate : 'Agenda ' + m.label;
        el('agenda-count').textContent = items.length + ' agenda';
        el('agenda-reset-date').hidden = !state.selectedDate;
        list.classList.toggle('is-carousel', state.agendaView === 'kartu');

        if (!items.length) {
          list.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>Tidak ada agenda pada tanggal ini.</p><button type="button" id="ag-empty-reset" class="btn btn-secondary btn-sm">Tampilkan semua bulan</button></div>';
          dots.innerHTML = '';
          el('ag-empty-reset').addEventListener('click', function () {
            state.selectedDate = null;
            renderCalendar();
            renderAgenda();
            renderArchive();
          });
          return;
        }

        list.innerHTML = items.map(function (a) {
          var parts = a.shortDate.split(' ');
          return '<button type="button" class="agenda-row" data-open-ann="' + a.id + '">' +
            '<span class="date-stack"><span class="date-num">' + parts[0] + '</span><span class="date-mon">' + parts[1] + '</span></span>' +
            '<span class="agenda-main">' +
              '<span class="agenda-title">' + esc(a.title) + '</span>' +
              '<span class="agenda-meta"><span class="cat-dot cat-' + catClass(a.category) + '"></span><span>' + esc(a.time) + '</span><span>·</span><span>' + esc(a.location) + '</span></span>' +
            '</span>' +
            '<svg class="icon icon-sm agenda-chevron" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--text-3);"><path d="M9 18l6-6-6-6"/></svg>' +
          '</button>';
        }).join('');

        dots.innerHTML = items.map(function (_, i) {
          return '<span class="snap-dot' + (i === 0 ? ' is-active' : '') + '"></span>';
        }).join('');

        list.querySelectorAll('[data-open-ann]').forEach(function (btn) {
          btn.addEventListener('click', function () { openDrawer(btn.getAttribute('data-open-ann')); });
        });
      }

      el('agenda-list').addEventListener('scroll', function () {
        if (state.agendaView !== 'kartu') return;
        var list = el('agenda-list');
        var idx = Math.round(list.scrollLeft / Math.max(1, list.offsetWidth * 0.82));
        el('agenda-snap-dots').querySelectorAll('.snap-dot').forEach(function (d, i) {
          d.classList.toggle('is-active', i === idx);
        });
      }, { passive: true });

      el('agenda-reset-date').addEventListener('click', function () {
        state.selectedDate = null;
        renderCalendar();
        renderAgenda();
        renderArchive();
      });

      document.querySelectorAll('[data-ag-view]').forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          state.agendaView = btn.getAttribute('data-ag-view');
          el('ag-view-thumb').style.transform = 'translateX(' + (idx * 100) + '%)';
          document.querySelectorAll('[data-ag-view]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
          renderAgenda();
        });
      });

      /* Archive */
      function renderArchive() {
        var q = state.search.trim().toLowerCase();
        var filtered = ANNOUNCEMENTS.filter(function (a) {
          if (state.selectedDate && a.date !== state.selectedDate) return false;
          if (state.category !== 'Semua' && a.category !== state.category) return false;
          if (q && (a.title + ' ' + a.summary + ' ' + a.audience).toLowerCase().indexOf(q) === -1) return false;
          return true;
        });

        var hasFilter = !!(state.selectedDate || state.category !== 'Semua' || q);
        el('filter-banner').hidden = !hasFilter;
        if (hasFilter) {
          el('filter-banner-text').textContent = 'Menampilkan ' + filtered.length + ' pengumuman' + (state.selectedDate ? ' untuk ' + state.selectedDate : '');
        }

        var list = el('archive-list');
        if (!filtered.length) {
          list.innerHTML = '<div class="empty-state"><p>Tidak ada pengumuman yang sesuai dengan pencarian Anda.</p><button type="button" id="arch-empty-reset" class="btn btn-secondary btn-sm">Reset pencarian</button></div>';
          el('arch-empty-reset').addEventListener('click', resetAllFilters);
          return;
        }

        list.innerHTML = filtered.map(function (a) {
          var cc = catClass(a.category);
          return '<button type="button" class="archive-row" data-open-ann="' + a.id + '">' +
            '<span class="arch-date">' + esc(a.shortDate + ' ' + a.date.slice(0, 4)) + '</span>' +
            '<span class="arch-cat-wrap"><span class="cat-pill is-' + cc + '"><span class="cat-dot cat-' + cc + '"></span>' + esc(a.category) + '</span></span>' +
            '<span class="arch-main"><span class="arch-title">' + esc(a.title) + '</span><span class="arch-sum">' + esc(a.summary) + '</span></span>' +
            '<span class="arch-issuer">' + esc(a.audience) + '</span>' +
            '<svg class="icon icon-sm arch-chevron" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--text-3);"><path d="M9 18l6-6-6-6"/></svg>' +
          '</button>';
        }).join('');

        list.querySelectorAll('[data-open-ann]').forEach(function (btn) {
          btn.addEventListener('click', function () { openDrawer(btn.getAttribute('data-open-ann')); });
        });
      }

      function resetAllFilters() {
        state.selectedDate = null;
        state.category = 'Semua';
        state.search = '';
        el('archive-search').value = '';
        el('archive-clear').hidden = true;
        el('cat-thumb').style.transform = 'translateX(0%)';
        document.querySelectorAll('[data-cat-filter]').forEach(function (b, i) { b.classList.toggle('is-active', i === 0); });
        renderCalendar();
        renderAgenda();
        renderArchive();
      }
      el('filter-reset-all').addEventListener('click', resetAllFilters);

      document.querySelectorAll('[data-cat-filter]').forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          state.category = btn.getAttribute('data-cat-filter');
          el('cat-thumb').style.transform = 'translateX(' + (idx * 100) + '%)';
          document.querySelectorAll('[data-cat-filter]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
          renderArchive();
        });
      });

      el('archive-search').addEventListener('input', function (e) {
        state.search = e.target.value;
        el('archive-clear').hidden = !state.search;
        renderArchive();
      });
      el('archive-clear').addEventListener('click', function () {
        state.search = '';
        el('archive-search').value = '';
        el('archive-clear').hidden = true;
        renderArchive();
      });

      /* Slide-over Reading Drawer */
      var lastFocus = null;
      function openDrawer(id) {
        var a = ANNOUNCEMENTS.find(function (x) { return x.id === id; });
        if (!a) return;
        state.activeDrawerId = a.id;
        lastFocus = document.activeElement;

        var cc = catClass(a.category);
        var pill = el('drawer-cat-pill');
        pill.className = 'cat-pill is-' + cc;
        pill.innerHTML = '<span class="cat-dot cat-' + cc + '"></span>' + esc(a.category);
        el('drawer-meta').textContent = a.date + ' · ' + a.time + ' · ' + a.location;
        el('drawer-title').textContent = a.title;
        el('drawer-prose').innerHTML = a.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
        el('drawer-info').innerHTML = '<div><strong>Sasaran:</strong> ' + esc(a.audience) + '</div><div><strong>Lampiran:</strong> <span class="mono">' + esc(a.attachment) + '</span></div>';
        el('drawer-dl-label').textContent = 'Lampiran belum tersedia';
        el('drawer-download').disabled = true;
        el('drawer-download').setAttribute('aria-disabled', 'true');
        el('drawer-backdrop').hidden = false;
        el('drawer-close').focus();
      }
      function closeDrawer() {
        el('drawer-backdrop').hidden = true;
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }
      el('drawer-close').addEventListener('click', closeDrawer);
      el('drawer-backdrop').addEventListener('click', function (e) { if (e.target === el('drawer-backdrop')) closeDrawer(); });
      el('drawer-download').disabled = true;
      el('drawer-download').setAttribute('aria-disabled', 'true');
      el('drawer-dl-label').textContent = 'Lampiran belum tersedia';
      el('drawer-copy').addEventListener('click', function () {
        copyText(window.location.href.split('#')[0] + '#pengumuman-' + state.activeDrawerId, 'Tautan pengumuman disalin.');
      });

      /* Guides Accordion */
      function renderGuides() {
        var items = GUIDES[state.guideRole] || [];
        el('guide-accordion').innerHTML = items.map(function (it, i) {
          var key = state.guideRole + '-' + i;
          var open = state.openFaqKey === key;
          return '<div class="faq-item' + (open ? ' is-open' : '') + '">' +
            '<button type="button" class="faq-btn" data-faq-key="' + key + '" aria-expanded="' + open + '">' +
              '<span>' + esc(it.q) + '</span>' +
              '<svg class="icon icon-sm faq-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
            '</button>' +
            '<div class="faq-collapse"><div class="faq-inner"><p class="faq-body">' + esc(it.a) + '</p></div></div>' +
          '</div>';
        }).join('');
        el('guide-accordion').querySelectorAll('[data-faq-key]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var k = btn.getAttribute('data-faq-key');
            state.openFaqKey = state.openFaqKey === k ? null : k;
            renderGuides();
          });
        });
      }

      document.querySelectorAll('[data-guide-role]').forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          state.guideRole = btn.getAttribute('data-guide-role');
          state.openFaqKey = state.guideRole + '-0';
          el('role-thumb').style.transform = 'translateX(' + (idx * 100) + '%)';
          document.querySelectorAll('[data-guide-role]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
          renderGuides();
        });
      });

      /* Contact Form */
      el('copy-email-btn').addEventListener('click', function () {
        copyText('siakad@smktutwurihandayani.sch.id', 'Alamat email operator disalin.');
      });
      el('contact-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var name = el('c-name').value.trim();
        var role = el('c-role').value;
        var email = el('c-email').value.trim();
        var topic = el('c-topic').value;
        var message = el('c-msg').value.trim();
        var ok = true;
        el('err-c-name').textContent = name.length < 2 ? 'Mohon isi nama lengkap Anda.' : '';
        if (name.length < 2) ok = false;
        el('err-c-email').textContent = email.indexOf('@') === -1 ? 'Masukkan alamat email yang valid.' : '';
        if (email.indexOf('@') === -1) ok = false;
        el('err-c-msg').textContent = message.length < 8 ? 'Mohon tuliskan pesan minimal 8 karakter.' : '';
        if (message.length < 8) ok = false;
        if (!ok) return;
        var submitButton = el('contact-form').querySelector('button[type="submit"]');
        var oldLabel = submitButton ? submitButton.textContent : 'Kirim pesan';
        if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Mengirim pesan...'; }
        try {
          var response = await api.submitPortalContact({ name: name, role: role, email: email, topic: topic, message: message });
          var code = response && response.ticketCode;
          if (!code) throw new Error('Server belum mengembalikan kode tiket. Silakan coba kembali.');
          el('ticket-code').textContent = code;
          el('contact-form').hidden = true;
          el('ticket-box').hidden = false;
          toast('Pesan berhasil disimpan. Kode tiket ' + code);
        } catch (error) {
          el('err-c-msg').textContent = error && error.message ? error.message : 'Pesan belum berhasil dikirim. Coba kembali.';
        } finally {
          if (submitButton) { submitButton.disabled = false; submitButton.textContent = oldLabel; }
        }
      });
      el('copy-ticket-btn').addEventListener('click', function () {
        copyText(el('ticket-code').textContent, 'Kode tiket disalin.');
      });
      el('new-ticket-btn').addEventListener('click', function () {
        el('contact-form').reset();
        el('contact-form').hidden = false;
        el('ticket-box').hidden = true;
      });

      /* Command Palette */
      function buildCmdItems(q) {
        var ql = q.trim().toLowerCase();
        var out = [];
        [
          { group: 'Navigasi', title: 'Beranda', sub: 'Halaman utama', run: function () { location.hash = '#beranda'; } },
          { group: 'Navigasi', title: 'Pengumuman & agenda', sub: 'Kalender & arsip', run: function () { location.hash = '#pengumuman'; } },
          { group: 'Navigasi', title: 'Panduan layanan', sub: 'FAQ per peran', run: function () { location.hash = '#panduan'; } },
          { group: 'Navigasi', title: 'Kontak operator', sub: 'Lokasi & formulir', run: function () { location.hash = '#kontak'; } },
          { group: 'Layanan', title: 'Masuk SIAKAD', sub: 'login.html?service=siakad', run: function () {
            if (typeof onNavigate === 'function') onNavigate('/login?service=siakad');
          }},
          { group: 'Layanan', title: 'Masuk Presensi', sub: 'login.html?service=presensi', run: function () {
            if (typeof onNavigate === 'function') onNavigate('/login?service=presensi');
          }}
        ].forEach(function (item) {
          if (!ql || (item.title + ' ' + item.sub).toLowerCase().indexOf(ql) !== -1) out.push(item);
        });

        ANNOUNCEMENTS.forEach(function (a) {
          if (!ql || (a.title + ' ' + a.category + ' ' + a.summary).toLowerCase().indexOf(ql) !== -1) {
            out.push({ group: 'Pengumuman', title: a.title, sub: a.shortDate, run: function () { openDrawer(a.id); } });
          }
        });

        ['siswa', 'guru', 'wali', 'admin'].forEach(function (role, rIdx) {
          (GUIDES[role] || []).forEach(function (g, gIdx) {
            if (!ql || g.q.toLowerCase().indexOf(ql) !== -1) {
              out.push({ group: 'Panduan', title: g.q, sub: role, run: function () {
                state.guideRole = role;
                state.openFaqKey = role + '-' + gIdx;
                el('role-thumb').style.transform = 'translateX(' + (rIdx * 100) + '%)';
                document.querySelectorAll('[data-guide-role]').forEach(function (b, i) { b.classList.toggle('is-active', i === rIdx); });
                renderGuides();
                location.hash = '#panduan';
              }});
            }
          });
        });

        return out.slice(0, 14);
      }

      function renderCmd() {
        var items = buildCmdItems(el('cmd-input').value);
        state.cmdItems = items;
        if (state.cmdIdx >= items.length) state.cmdIdx = 0;
        var lastGroup = '';
        el('cmd-list').innerHTML = items.length ? items.map(function (it, idx) {
          var gHead = it.group !== lastGroup ? '<div class="cmd-group">' + it.group + '</div>' : '';
          lastGroup = it.group;
          return gHead + '<button type="button" class="cmd-item' + (idx === state.cmdIdx ? ' is-selected' : '') + '" data-cmd-idx="' + idx + '">' +
            '<span>' + esc(it.title) + '</span><span class="cmd-sub">' + esc(it.sub) + '</span></button>';
        }).join('') : '<div class="empty-state" style="padding:24px;">Tidak ada hasil ditemukan.</div>';

        el('cmd-list').querySelectorAll('[data-cmd-idx]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var it = state.cmdItems[parseInt(btn.getAttribute('data-cmd-idx'), 10)];
            closeCmd();
            if (it && it.run) it.run();
          });
        });
      }

      function openCmd() {
        el('cmd-backdrop').hidden = false;
        el('cmd-input').value = '';
        state.cmdIdx = 0;
        renderCmd();
        el('cmd-input').focus();
      }
      function closeCmd() { el('cmd-backdrop').hidden = true; }

      el('cmd-open-btn').addEventListener('click', openCmd);
      el('cmd-close').addEventListener('click', closeCmd);
      el('cmd-backdrop').addEventListener('click', function (e) { if (e.target === el('cmd-backdrop')) closeCmd(); });
      el('cmd-input').addEventListener('input', function () { state.cmdIdx = 0; renderCmd(); });

      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (el('cmd-backdrop').hidden) openCmd(); else closeCmd();
          return;
        }
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && el('cmd-backdrop').hidden) {
          e.preventDefault();
          el('archive-search').focus();
          return;
        }
        if (e.key === 'Escape') {
          if (!el('cmd-backdrop').hidden) closeCmd();
          if (!el('drawer-backdrop').hidden) closeDrawer();
          if (!mobDrawer.hidden) { mobDrawer.hidden = true; mobBtn.setAttribute('aria-expanded', 'false'); }
        }
        if (!el('cmd-backdrop').hidden) {
          if (e.key === 'ArrowDown') { e.preventDefault(); state.cmdIdx = Math.min(state.cmdItems.length - 1, state.cmdIdx + 1); renderCmd(); }
          if (e.key === 'ArrowUp') { e.preventDefault(); state.cmdIdx = Math.max(0, state.cmdIdx - 1); renderCmd(); }
          if (e.key === 'Enter' && state.cmdItems[state.cmdIdx]) {
            e.preventDefault();
            var it = state.cmdItems[state.cmdIdx];
            closeCmd();
            it.run();
          }
        }
      });

      /* Init */
      renderTimeline();
      renderQuickList();
      renderCalendar();
      renderAgenda();
      renderArchive();
      renderGuides();
      EventTarget.prototype.addEventListener = nativeAddEventListener;
      return function cleanupPortalRuntime() {
        trackedGlobalListeners.forEach(function (entry) {
          try { entry.target.removeEventListener(entry.type, entry.listener, entry.options); } catch (error) {}
        });
        trackedTimeouts.forEach(function (id) { try { window.clearTimeout(id); } catch (error) {} });
        trackedIntervals.forEach(function (id) { try { window.clearInterval(id); } catch (error) {} });
        trackedFrames.forEach(function (id) { try { window.cancelAnimationFrame(id); } catch (error) {} });
        if (activeScrollSpy) { try { activeScrollSpy.disconnect(); } catch (error) {} }
      };
}

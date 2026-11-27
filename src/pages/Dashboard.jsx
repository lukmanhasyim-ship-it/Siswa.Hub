import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { format, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { fetchGAS } from '../utils/gasClient';
import { calculateDisciplineStatus, formatIDR } from '../utils/logic';
import { matchesStudentIdentity, preferredStudentKey } from '../utils/studentIdentity';
import StudentCard from '../components/StudentCard';
import { Users, Wallet, AlertTriangle, CheckCircle2, Bell, ChevronRight, Calendar, Info, Clock } from 'lucide-react';
import Loading from '../components/Loading';
import Skeleton, { SkeletonStats, SkeletonDashboard } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area
} from 'recharts';
import { id } from 'date-fns/locale';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({
    siswa: [],
    presensi: [],
    keuangan: [],
    archiveKeuangan: [],
    archiveAbsensi: [],
    archiveDetail: [],
    piket: [],
    terlambat: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        // Fetch all data in parallel using Promise.all
        const [s, p, k, rk, ar, ad, pg, pk, tl] = await Promise.all([
          fetchGAS('GET_ALL', { sheet: 'Master_Siswa' }),
          fetchGAS('GET_ALL', { sheet: 'Presensi' }),
          fetchGAS('GET_ALL', { sheet: 'Keuangan' }),
          fetchGAS('GET_ALL', { sheet: 'Archive_Rekap_Keuangan' }),
          fetchGAS('GET_ALL', { sheet: 'Archive_Rekap_Absensi' }),
          fetchGAS('GET_ALL', { sheet: 'Archive_Detail_Absensi' }),
          fetchGAS('GET_ALL', { sheet: 'Log_Panggilan' }),
          fetchGAS('GET_ALL', { sheet: 'Piket' }),
          fetchGAS('GET_TERLAMBAT', { filter: { tanggal: format(new Date(), 'yyyy-MM-dd') } })
        ]);

        // Trigger notifikasi piket sekali sehari per akun, dan hanya setelah sukses.
        const today = format(new Date(), 'yyyy-MM-dd');
        const notifKey = `last_piket_notif_${user?.email || 'anon'}`;
        if (localStorage.getItem(notifKey) !== today) {
          fetchGAS('SEND_PIKET_NOTIFICATIONS')
            .then(() => localStorage.setItem(notifKey, today))
            .catch(() => {
              // Guard tidak ditulis agar percobaan berikutnya tetap mencoba.
            });
        }
  
        setData({
          siswa: (s.data || []).filter(st => st.Status_Aktif === 'Aktif'),
          presensi: p.data || [],
          keuangan: k.data || [],
          archiveKeuangan: rk.data || [],
          archiveAbsensi: ar.data || [],
          archiveDetail: ad.data || [],
          panggilan: pg.data || [],
          piket: (typeof pk !== 'undefined' ? pk.data : []) || [],
          terlambat: tl.data || []
        });
      } catch (error) {
        console.error('Dashboard load error:', error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user?.email]);

  const getEffectiveStatus = useCallback((p) => {
    if (p.Status_Siang && p.Status_Siang !== '') return p.Status_Siang;
    return p.Status_Pagi || p.Status || '';
  }, []);

  // Stats Calculations - memoized
  const stats = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const todayPresensi = data.presensi.filter(p => p.Tanggal === today);
    const totalSiswa = data.siswa.length;

    const hadirHariIni = todayPresensi.filter(p => getEffectiveStatus(p) === 'H').length;
    const percentageHadir = totalSiswa ? Math.round((hadirHariIni / totalSiswa) * 100) : 0;

    const activeKas = data.keuangan.reduce((acc, curr) => {
      return curr.Tipe === 'Masuk' ? acc + Number(curr.Jumlah) : acc - Number(curr.Jumlah);
    }, 0);

    let archivedBalance = 0;
    if (data.archiveKeuangan.length > 0) {
      archivedBalance = Number(data.archiveKeuangan[data.archiveKeuangan.length - 1].Saldo_Akhir) || 0;
    }

    // Saldo kas minggu ini (net transaksi minggu ini dari sheet Keuangan)
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
    let kasWeekMasuk = 0;
    let kasWeekKeluar = 0;
    data.keuangan.forEach(k => {
      try {
        const d = parseISO(k.Tanggal);
        if (d >= weekStart && d <= weekEnd) {
          const val = Number(k.Jumlah) || 0;
          if (k.Tipe === 'Masuk') kasWeekMasuk += val;
          else if (k.Tipe === 'Keluar') kasWeekKeluar += val;
        }
      } catch {
        // Tanggal invalid diabaikan dalam perhitungan kas minggu ini.
      }
    });
    const kasWeekNet = kasWeekMasuk - kasWeekKeluar;

    // Data for Attendance Pie Chart
    const statusCounts = todayPresensi.reduce((acc, curr) => {
      const status = getEffectiveStatus(curr);
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const pieData = [
      { name: 'Hadir', value: statusCounts['H'] || 0, color: '#10b981' },
      { name: 'Ijin', value: statusCounts['I'] || 0, color: '#f59e0b' },
      { name: 'Sakit', value: statusCounts['S'] || 0, color: '#3b82f6' },
      { name: 'Alfa', value: statusCounts['A'] || 0, color: '#ef4444' },
      { name: 'Bolos', value: statusCounts['B'] || 0, color: '#000000' },
    ].filter(d => d.value > 0);

    // If no presence today, show "No Data" or empty
    if (pieData.length === 0 && totalSiswa > 0) {
       pieData.push({ name: 'Belum Absen', value: totalSiswa, color: '#e2e8f0' });
    }

    // Data for Financial Trend (Last 7 days)
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return format(d, 'yyyy-MM-dd');
    });

    const financialTrendData = last7Days.map(date => {
      const dayData = data.keuangan.filter(k => k.Tanggal === date);
      const masuk = dayData.filter(k => k.Tipe === 'Masuk').reduce((sum, k) => sum + Number(k.Jumlah), 0);
      const keluar = dayData.filter(k => k.Tipe === 'Keluar').reduce((sum, k) => sum + Number(k.Jumlah), 0);
      return {
        date: format(parseISO(date), 'dd MMM', { locale: id }),
        Masuk: masuk,
        Keluar: keluar
      };
    });

    const terlambatHariIni = data.terlambat.length;
    const percentageTerlambat = totalSiswa ? Math.round((terlambatHariIni / totalSiswa) * 100) : 0;

    return { 
      hadirHariIni, 
      totalSiswa, 
      percentageHadir, 
      totalKas: archivedBalance + activeKas, 
      saldoMingguIni: kasWeekNet, 
      kasWeekMasuk, 
      kasWeekKeluar,
      pieData,
      financialTrendData,
      piketHariIni: data.piket.filter(p => p.Hari === ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date().getDay()]),
      terlambatHariIni,
      percentageTerlambat
    };
  }, [data, getEffectiveStatus]);

  // Alerts - memoized (per bulan)
  const alerts = useMemo(() => {
    const result = [];
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    data.siswa.forEach(student => {
      const studentPanggilan = (data.panggilan || [])
        .filter(pg => matchesStudentIdentity(pg, student))
        .sort((a, b) => new Date(b.Tanggal) - new Date(a.Tanggal));

      const latestPg = studentPanggilan[0];
      const cutOffDate = (latestPg && latestPg.Status_Selesai === 'Selesai') ? new Date(latestPg.Tanggal) : null;

      // Presensi bulan berjalan + minggu terakhir bulan sebelumnya (dari archive)
      const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      const prevMonthWeekStart = new Date(prevMonthEnd);
      prevMonthWeekStart.setDate(prevMonthEnd.getDate() - 6);

      const currentMonthRecords = (data.presensi || [])
        .filter(p => p.ID_Siswa === student.ID_Siswa)
        .filter(p => new Date(p.Tanggal) >= monthStart);

      const archiveWeekRecords = (data.archiveDetail || [])
        .filter(p => p.ID_Siswa === student.ID_Siswa)
        .filter(p => {
          const d = new Date(p.Tanggal);
          return d >= prevMonthWeekStart && d <= prevMonthEnd;
        });

      const combinedRecords = [...currentMonthRecords, ...archiveWeekRecords]
        .filter(p => {
          if (!cutOffDate) return true;
          return new Date(p.Tanggal) > cutOffDate;
        });

      const statuses = combinedRecords.map(r => getEffectiveStatus(r));
      const totalAlfas = statuses.filter(s => s === 'A').length;
      const totalBolos = statuses.filter(s => s === 'B').length;

      const alfasList = combinedRecords.filter(r => getEffectiveStatus(r) === 'A').map(r => format(parseISO(r.Tanggal), 'dd/MM'));
      const bolosList = combinedRecords.filter(r => getEffectiveStatus(r) === 'B').map(r => format(parseISO(r.Tanggal), 'dd/MM'));

      const disciplineStatus = calculateDisciplineStatus(statuses, totalBolos);
      const isProcessed = latestPg && latestPg.Status_Selesai !== 'Selesai' && latestPg.Status_Selesai !== 'Ditolak';

      // Tampilkan alert jika: ada pelanggaran bulan ini ATAU ada panggilan pending
      if (disciplineStatus || isProcessed) {
        let reason = "Masalah Kedisiplinan";
        if (totalBolos >= 6) {
          reason = `Ketidakdisiplinan (Bolos) telah mencapai batas maksimal ${totalBolos} kali. [Tanggal: ${bolosList.join(', ')}]`;
        } else if (totalAlfas >= 5) {
          reason = `Akumulasi ketidakhadiran tanpa keterangan (Alfa) mencapai ${totalAlfas} kali. [Tanggal: ${alfasList.join(', ')}]`;
        } else if (totalAlfas >= 3) {
          reason = `Terdapat ${totalAlfas} kali ketidakhadiran tanpa keterangan (Alfa). [Tanggal: ${alfasList.join(', ')}]`;
        }

        const isSelf = String(student.Email).toLowerCase() === String(user.email).toLowerCase();

        if (user.role === 'Wali Kelas' || isSelf) {
          result.push({
            student,
            discipline: isProcessed ? 'Sudah Dipanggil' : disciplineStatus,
            detailReason: reason,
            isProcessed,
            panggilanDetail: latestPg || null
          });
        }
      }
    });
    return result;
  }, [data.siswa, data.presensi, data.archiveDetail, data.panggilan, getEffectiveStatus, user.email, user.role]);

  const handleDirectCall = useCallback((student, discipline, detailReason) => {
    navigate('/panggilan', { 
      state: { 
        idSiswa: preferredStudentKey(student),
        nisn: student.NISN,
        alasan: detailReason
      } 
    });
  }, [navigate]);

  const handleWA = useCallback((student, discipline) => {
    const message = encodeURIComponent(`Halo Bapak/Ibu ${student.Nama_Wali}, saya wali kelas dari ${student.Nama_Siswa}. Ingin menginfokan bahwa putra/putri Bapak/Ibu telah mencapai batas ketidakhadiran (${discipline}). Kami mengundang Bapak/Ibu ke sekolah untuk mendiskusikan hal ini.`);
    const url = `https://wa.me/${student.No_WA_Wali}?text=${message}`;
    window.open(url, '_blank');
  }, []);

  const handleWaStudent = useCallback((student, detailReason) => {
    const message = encodeURIComponent(`Halo ${student.Nama_Siswa}, ini Wali Kelas. Yuk, lebih semangat lagi sekolahnya! Ada catatan kecil terkait ${detailReason}. Mari kita ngobrol santai besok di sekolah ya, Bapak/Ibu guru peduli dengan masa depanmu!`);
    const whatsappNumber = student.No_WA_Siswa || student.No_WA_Wali; // Fallback ke wali jika no siswa kosong
    const url = `https://wa.me/${whatsappNumber}?text=${message}`;
    window.open(url, '_blank');
  }, []);

  const handleRejectCall = useCallback(async (student) => {
    if (!window.confirm(`Abaikan panggilan untuk ${student.Nama_Siswa}? Status akan berubah menjadi Ditolak.`)) {
      return;
    }

    try {
      const pg = (data.panggilan || []).find(p =>
        matchesStudentIdentity(p, student) &&
        p.Status_Selesai !== 'Selesai' &&
        p.Status_Selesai !== 'Ditolak'
      );
      if (!pg) return;

      await fetchGAS('UPDATE', {
        sheet: 'Log_Panggilan',
        id: pg.ID_Panggilan,
        data: {
          Status_Selesai: 'Ditolak',
          Hasil_Pertemuan: 'Panggilan diabaikan oleh Wali Kelas'
        }
      });

      setData(prev => ({
        ...prev,
        panggilan: (prev.panggilan || []).map(p =>
          p.ID_Panggilan === pg.ID_Panggilan
            ? { ...p, Status_Selesai: 'Ditolak', Hasil_Pertemuan: 'Panggilan diabaikan oleh Wali Kelas' }
            : p
        )
      }));
    } catch (error) {
      console.error('Reject panggilan error:', error);
      alert('Gagal mengabaikan panggilan.');
    }
  }, [data.panggilan]);

  if (loading) return <SkeletonDashboard />;

  const firstName = user?.name ? user.name.split(' ')[0] : 'User';
  const isTeacher = user.role === 'Wali Kelas';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Halo, {firstName}! 👋</h2>
          <p className="text-sm text-slate-500 font-medium">
            {isTeacher 
              ? `Berikut ringkasan perkembangan Kelas ${user.managedClass} hari ini.` 
              : `Tetap semangat belajar dan jaga kesehatan ya! Berikut statusmu hari ini.`
            }
          </p>
        </div>
        {user.role === 'Wali Kelas' && (
           <div className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-2xl text-xs font-black uppercase tracking-widest border border-emerald-100">
             Wali Kelas {user.managedClass}
           </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card Kehadiran */}
        <div className="card bg-gradient-to-br from-emerald-600 to-emerald-800 text-white border-none">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-emerald-100 text-sm font-medium">Kehadiran Hari Ini</p>
              <h3 className="text-4xl font-bold mt-2">{stats.percentageHadir}%</h3>
              <p className="text-sm text-emerald-100 mt-1">{stats.hadirHariIni} dari {stats.totalSiswa} Siswa</p>
            </div>
            <div className="bg-white/20 p-3 rounded-full">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        {/* Card Keterlambatan */}
        <div className="card bg-gradient-to-br from-orange-500 to-orange-700 text-white border-none">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-orange-100 text-sm font-medium">Terlambat Hari Ini</p>
              <h3 className="text-4xl font-bold mt-2">{stats.percentageTerlambat}%</h3>
              <p className="text-sm text-orange-100 mt-1">{stats.terlambatHariIni} dari {stats.totalSiswa} Siswa</p>
            </div>
            <div className="bg-white/20 p-3 rounded-full">
              <Clock className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        {/* Card Saldo Minggu Ini */}
        <div className="card bg-gradient-to-br from-indigo-600 to-indigo-800 text-white border-none">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-indigo-100 text-sm font-medium">Saldo Kas</p>
              <h3 className="text-3xl font-bold mt-2">{formatIDR(stats.saldoMingguIni)}</h3>
              <p className="text-sm text-indigo-100 mt-1">
                +{formatIDR(stats.kasWeekMasuk)} / -{formatIDR(stats.kasWeekKeluar)}
              </p>
            </div>
            <div className="bg-white/10 p-3 rounded-full">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        {/* Card Piket Hari Ini */}
        <div className="md:col-span-3 card border-l-4 border-l-emerald-500 overflow-hidden relative group hover:shadow-lg transition-all duration-500">
           <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform">
             <Calendar className="w-24 h-24" />
           </div>
           <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                 <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-800 tracking-tight">Piket Hari Ini</h3>
                <p className="text-xs text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy', { locale: id })}</p>
              </div>
           </div>

           <div className="flex flex-wrap gap-2">
              {stats.piketHariIni.length === 0 ? (
                <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200 w-full animate-pulse">
                   <Info className="w-4 h-4 text-slate-400" />
                   <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Belum ada jadwal piket hari ini</p>
                </div>
              ) : (
                stats.piketHariIni.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-100 rounded-xl">
                    <div className="w-6 h-6 bg-emerald-600 text-white rounded-lg flex items-center justify-center text-[10px] font-black uppercase">
                       {m.Nama_Siswa.charAt(0)}
                    </div>
                    <span className="text-xs font-bold text-emerald-700 tracking-tight">{m.Nama_Siswa}</span>
                  </div>
                ))
              )}
           </div>
           
           {isTeacher && (
             <button 
               onClick={() => navigate('/piket')}
               className="mt-6 flex items-center gap-2 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:gap-3 transition-all"
             >
               Kelola Jadwal Piket <ChevronRight className="w-3 h-3" />
             </button>
           )}
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 card">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-4">Komposisi Presensi</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <PieChart>
                <Pie
                  data={stats.pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2 card">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-4">Tren Transaksi Kas (7 Hari)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <AreaChart data={stats.financialTrendData}>
                <defs>
                  <linearGradient id="colorMasuk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorKeluar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }}
                  tickFormatter={(value) => `Rp${value/1000}k`}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  formatter={(value) => formatIDR(value)}
                />
                <Area type="monotone" dataKey="Masuk" stroke="#10b981" fillOpacity={1} fill="url(#colorMasuk)" strokeWidth={3} />
                <Area type="monotone" dataKey="Keluar" stroke="#ef4444" fillOpacity={1} fill="url(#colorKeluar)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Alert Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-red-100 text-red-600 rounded-xl">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-800 tracking-tight">
              {isTeacher ? 'Alert Kedisiplinan Siswa' : 'Status Kedisiplinanmu'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">{isTeacher ? 'Pantau siswa yang membutuhkan perhatian khusus' : 'Pastikan kehadiranmu tetap terjaga dengan baik'}</p>
          </div>
        </div>
        {alerts.length === 0 ? (
          <EmptyState
            title="Semua Aman!"
            description="Tidak ada siswa yang berada dalam zona merah kedisiplinan hari ini."
            icon={CheckCircle2}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {alerts.map((alert, idx) => (
              <StudentCard
                key={idx}
                student={alert.student}
                disciplineStatus={alert.discipline}
                detailReason={alert.detailReason}
                panggilanDetail={alert.panggilanDetail}
                onContactClick={user.role === 'Wali Kelas' ? (stu) => handleDirectCall(stu, alert.discipline, alert.detailReason) : undefined}
                onWaStudentClick={user.role === 'Wali Kelas' ? (stu) => handleWaStudent(stu, alert.detailReason) : undefined}
                onWaClick={user.role === 'Wali Kelas' ? (stu) => handleWA(stu, alert.discipline) : undefined}
                onReject={user.role === 'Wali Kelas' ? handleRejectCall : undefined}
                canSeeLocation={user.role === 'Wali Kelas'}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

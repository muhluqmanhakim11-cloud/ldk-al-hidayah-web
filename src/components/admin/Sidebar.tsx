"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, Users, UserCog, Briefcase, 
  CalendarDays, Image as ImageIcon, FileText, 
  Settings, Menu, X, Landmark, Flag, Globe, LogOut, Megaphone,
  Layers, ChevronDown, ChevronRight, Tags, Wallet, FileDown, HeartHandshake, BarChart3,
  Film, Bot
} from "lucide-react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import { useState, useEffect } from "react";

function BMKGClockWidget() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!time) return <div className="h-10 bg-gray-100 dark:bg-slate-800 rounded-lg animate-pulse" />;

  const formatter = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta"
  });
  
  const formatted = formatter.format(time).replace(/\./g, ":");

  return (
    <div className="flex flex-col items-center justify-center p-2 bg-gradient-to-r from-blue-600 to-blue-800 rounded-lg shadow-sm text-white">
      <span className="text-[10px] font-medium opacity-80 mb-0.5">Waktu Server (WIB)</span>
      <span className="text-sm font-bold tracking-wider">{formatted}</span>
    </div>
  );
}

interface SidebarProps {
  session: Session | null;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  vercelBadgeUrl?: string | null;
}

export default function Sidebar({ session, isOpen, setIsOpen, vercelBadgeUrl }: SidebarProps) {
  const pathname = usePathname();
  const role = (session?.user as any)?.realRole || session?.user?.role;
  const divisionId = session?.user?.divisionId;
  const [vercelStatus, setVercelStatus] = useState<"passing" | "building" | "failed" | "unknown">("unknown");
  
  // State for Accordion
  const [isDivisionsOpen, setIsDivisionsOpen] = useState(false);

  // Auto-close sidebar on mobile when navigating
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!vercelBadgeUrl) return;
    
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/admin/vercel-status');
        if (res.ok) {
          const data = await res.json();
          setVercelStatus(data.status);
        }
      } catch (err) {
        // ignore
      }
    };
    
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [vercelBadgeUrl]);

  const isSuperAdmin = role === "super_admin";
  const isDkm = role === "admin_dkm";
  const isKader = role === "admin_kaderisasi";
  const isKominfo = role === "admin_kominfo";
  const isPensos = role === "admin_pensos";
  const isSeni = role === "admin_seni_olahraga";
  const isBendahara = role === "admin_bendahara";

  // General Menus
  const mainMenus = [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard, show: true },
    { name: "Riwayat Aktivitas", href: "/admin/log-aktivitas", icon: FileText, show: isSuperAdmin },
    { name: "Profil LDK", href: "/admin/profil", icon: Landmark, show: isSuperAdmin },
    { name: "Pengumuman & Instruksi", href: "/admin/pengumuman", icon: Megaphone, show: isSuperAdmin },
    { name: "Periode", href: "/admin/periode", icon: CalendarDays, show: isSuperAdmin },
    { name: "Struktur Organisasi", href: "/admin/struktur", icon: Briefcase, show: isSuperAdmin },
    { name: "Bidang/Divisi", href: "/admin/bidang", icon: Flag, show: isSuperAdmin },
    { name: "Pengurus", href: "/admin/pengurus", icon: Users, show: isSuperAdmin },
    { name: "Program Kerja", href: "/admin/programs", icon: FileText, show: isSuperAdmin },
    { name: "Agenda / Kegiatan", href: "/admin/events", icon: CalendarDays, show: isSuperAdmin || isKader },
    { name: "Artikel & Berita", href: "/admin/artikel", icon: FileText, show: isSuperAdmin || isKominfo },
    { name: "Reels Dakwah", href: "/admin/reels", icon: Film, show: isSuperAdmin || isKominfo },
    { name: "Dokumentasi & Galeri", href: "/admin/dokumentasi", icon: ImageIcon, show: isSuperAdmin || isKominfo },
    { name: "Recruitment", href: "/admin/recruitment", icon: UserCog, show: isSuperAdmin || isKader },
    { name: "Running Text", href: "/admin/running-text", icon: FileText, show: isSuperAdmin || isKominfo },
    { name: "Hero Images", href: "/admin/hero-images", icon: ImageIcon, show: isSuperAdmin || isKominfo },
    { name: "Catatan Ketua", href: "/admin/ketua/catatan", icon: FileText, show: isSuperAdmin },
    { name: "LDK Reminder Bot", href: "/admin/reminder-bot", icon: Bot, show: isSuperAdmin },
  ].filter(m => m.show);

  // Division Specific Menus
  const divisionMenus = [
    // Dewan Kemakmuran Masjid (DKM)
    { name: "Jadwal Petugas", href: "/admin/dkm/petugas", icon: CalendarDays, show: isSuperAdmin || isDkm, group: "Dewan Kemakmuran Masjid (DKM)" },
    { name: "Inventaris Masjid", href: "/admin/dkm/inventaris", icon: FileText, show: isSuperAdmin || isDkm, group: "Dewan Kemakmuran Masjid (DKM)" },
    { name: "Audit Inventaris", href: "/admin/dkm/audit-inventaris", icon: FileText, show: isSuperAdmin || isDkm, group: "Dewan Kemakmuran Masjid (DKM)" },
    { name: "Piket Kebersihan", href: "/admin/dkm/piket", icon: FileText, show: isSuperAdmin || isDkm, group: "Dewan Kemakmuran Masjid (DKM)" },
    { name: "Catatan DKM", href: "/admin/dkm/catatan", icon: FileText, show: isSuperAdmin || isDkm, group: "Dewan Kemakmuran Masjid (DKM)" },
    
    // Kaderisasi
    { name: "Database Kader", href: "/admin/kaderisasi/database", icon: Users, show: isSuperAdmin || isKader, group: "Kaderisasi" },
    { name: "Absensi Mentoring", href: "/admin/kaderisasi/absensi", icon: FileText, show: isSuperAdmin || isKader, group: "Kaderisasi" },
    { name: "Catatan Kaderisasi", href: "/admin/kaderisasi/catatan", icon: FileText, show: isSuperAdmin || isKader, group: "Kaderisasi" },

    // Kominfo
    { name: "Content Planner", href: "/admin/kominfo/planner", icon: FileText, show: isSuperAdmin || isKominfo, group: "Kominfo" },
    { name: "Catatan Kominfo", href: "/admin/kominfo/catatan", icon: FileText, show: isSuperAdmin || isKominfo, group: "Kominfo" },

    // Pensos
    { name: "Silabus Kajian & IT", href: "/admin/pensos/kajian", icon: FileText, show: isSuperAdmin || isPensos, group: "Pensos" },
    { name: "Log Baksos", href: "/admin/pensos/bansos", icon: FileText, show: isSuperAdmin || isPensos, group: "Pensos" },
    { name: "Kunjungan Tokoh/Ulama", href: "/admin/pensos/kunjungan", icon: Users, show: isSuperAdmin || isPensos, group: "Pensos" },
    { name: "Relasi FSLDK", href: "/admin/pensos/fsldk", icon: Users, show: isSuperAdmin || isPensos, group: "Pensos" },
    { name: "Catatan Pensos", href: "/admin/pensos/catatan", icon: FileText, show: isSuperAdmin || isPensos, group: "Pensos" },
    { name: "Mitra Kami", href: "/admin/pensos/mitra", icon: Users, show: isSuperAdmin || isPensos, group: "Pensos" },

    // Seni & Olahraga
    { name: "Agenda Latihan", href: "/admin/seni-olahraga/agenda", icon: CalendarDays, show: isSuperAdmin || isSeni, group: "Seni & Olahraga" },
    { name: "Catatan Seni & Olahraga", href: "/admin/seni-olahraga/catatan", icon: FileText, show: isSuperAdmin || isSeni, group: "Seni & Olahraga" },

    // Bendahara
    { name: "Laporan Keuangan", href: "/admin/bendahara/laporan", icon: BarChart3, show: isSuperAdmin || isBendahara, group: "Bendahara" },
    { name: "Buku Kas & Transaksi", href: "/admin/bendahara/transactions", icon: Landmark, show: isSuperAdmin || isBendahara, group: "Bendahara" },
    { name: "Database Donatur", href: "/admin/bendahara/donatur", icon: HeartHandshake, show: isSuperAdmin || isBendahara, group: "Bendahara" },
  ].filter(m => m.show);

  const systemMenus = [
    { name: "Users", href: "/admin/users", icon: Users, show: isSuperAdmin },
    { name: "Pengaturan Situs", href: "/admin/settings", icon: Settings, show: isSuperAdmin },
  ].filter(m => m.show);

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`fixed flex flex-col inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 border-r dark:border-slate-800 transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto lg:h-screen ${isOpen ? "translate-x-0 shadow-2xl lg:shadow-none" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex h-16 items-center justify-between px-4 border-b dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img src="/logo-ldk.png" alt="Logo LDK" className="w-8 h-8 object-contain rounded-full bg-white shadow-sm p-0.5 border border-gray-200 dark:border-slate-700" />
            <span className="text-base font-bold text-gray-900 dark:text-gray-100">Admin LDK</span>
          </div>
          <button onClick={() => setIsOpen(false)} className="lg:hidden text-gray-500 dark:text-gray-400">
            <X size={24} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 pb-4 space-y-4 scroll-smooth overscroll-contain [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-gray-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-thumb]:rounded-full">
          
          {/* Main Menus */}
          <div className="space-y-1">
            {mainMenus.map((menu) => {
              const isActive = pathname === menu.href || (menu.href !== "/admin" && pathname.startsWith(menu.href));
              const Icon = menu.icon;
              return (
                <Link 
                  key={menu.name}
                  href={menu.href}
                  className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-colors ${isActive ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800'}`}
                >
                  <Icon size={20} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'} />
                  <span>{menu.name}</span>
                </Link>
              );
            })}
          </div>

          {/* Division Menus */}
          {divisionMenus.length > 0 && (
            <div className="space-y-1">
              {isSuperAdmin ? (
                // Accordion for Super Admin
                <div className="pt-2 border-t dark:border-slate-800">
                  <button 
                    onClick={() => setIsDivisionsOpen(!isDivisionsOpen)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <Layers size={20} className="text-gray-500 dark:text-gray-400" />
                      <span className="font-semibold text-sm">Modul Bidang / Divisi</span>
                    </div>
                    {isDivisionsOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </button>
                  
                  {isDivisionsOpen && (
                    <div className="mt-1 ml-4 pl-3 border-l-2 border-gray-100 dark:border-slate-800 space-y-1">
                      {divisionMenus.map((menu) => {
                        const isActive = pathname === menu.href || pathname.startsWith(menu.href);
                        const Icon = menu.icon;
                        return (
                          <Link 
                            key={menu.name}
                            href={menu.href}
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors text-sm ${isActive ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800'}`}
                          >
                            <Icon size={16} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 dark:text-gray-400'} />
                            <span>{menu.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                // Flat List for Admin Divisi
                <div className="pt-2 border-t space-y-1">
                  <div className="px-3 pb-2 text-xs font-bold text-gray-400 uppercase tracking-wider">
                    Modul Divisi
                  </div>
                  {divisionMenus.map((menu) => {
                    const isActive = pathname === menu.href || pathname.startsWith(menu.href);
                    const Icon = menu.icon;
                    return (
                      <Link 
                        key={menu.name}
                        href={menu.href}
                        className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-colors ${isActive ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800'}`}
                      >
                        <Icon size={20} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'} />
                        <span>{menu.name}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* System Settings */}
          {systemMenus.length > 0 && (
            <div className="pt-2 border-t space-y-1">
              {systemMenus.map((menu) => {
                const isActive = pathname === menu.href || pathname.startsWith(menu.href);
                const Icon = menu.icon;
                return (
                  <Link 
                    key={menu.name}
                    href={menu.href}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-colors ${isActive ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-800'}`}
                  >
                    <Icon size={20} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'} />
                    <span>{menu.name}</span>
                  </Link>
                );
              })}
            </div>
          )}

        </div>

        {/* Footer Area */}
        <div className="shrink-0 w-full p-4 border-t dark:border-slate-800 bg-gray-50 dark:bg-slate-950 dark:bg-slate-900 flex flex-col space-y-3">
          <Link href="/" className="flex items-center space-x-3 text-green-700 dark:text-green-400 dark:text-green-500 hover:text-green-800 dark:hover:text-green-400 font-medium text-sm transition-colors">
            <Globe size={18} />
            <span>Kembali ke Publik</span>
          </Link>

          <div className="flex flex-col p-3 bg-white dark:bg-slate-900 dark:bg-slate-800 border dark:border-slate-700 rounded-lg shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300 leading-none">Status Server</span>
              <div className={`w-2 h-2 rounded-full ${
                vercelStatus === 'building' ? 'bg-yellow-500 animate-pulse' :
                vercelStatus === 'failed' ? 'bg-red-500' :
                'bg-green-500'
              } ${vercelStatus === 'passing' ? 'animate-pulse' : ''}`}></div>
            </div>
            <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium capitalize">
              {vercelStatus === 'unknown' ? 'Sistem Aktif' : vercelStatus === 'passing' ? 'Online & Ready' : vercelStatus}
            </span>
          </div>

          <button 
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex items-center space-x-3 text-red-600 dark:text-red-400 dark:text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium text-sm transition-colors pt-2 border-t dark:border-slate-700"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </>
  );
}

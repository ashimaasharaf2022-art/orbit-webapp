"use client";
import { useEffect, useState } from "react";

import {
  Bell,
  Briefcase,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  GraduationCap,
  Handshake,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  UserRound,
  Users,
  Package,
  ShoppingCart,
} from "lucide-react";

import HomePage from "./components/HomePage";
import ApprovalsPage from "./components/ApprovalsPage";
import MyWorkPage from "./components/MyWorkPage";
import DailyPulsePage from "./components/DailyPulsePage";
import AuthScreen from "./components/AuthScreen";
import ChangePasswordScreen from "./components/ChangePasswordScreen";
import AccountPage from "./components/AccountPage";
import RolesPage from "./components/RolesPage";
import ActivityLogPage from "./components/ActivityLogPage";
import LeavePage from "./components/LeavePage";
import DealsPage from "./components/DealsPage";
import ExpensesPage from "./components/ExpensesPage";
import ProjectFlowPage from "./components/ProjectFlowPage";
import TimesheetPage from "./components/TimesheetPage";
import NoticesPage from "./components/NoticesPage";
import UsersPage from "./components/UsersPage";
import CompaniesPage from "./components/CompaniesPage";
import LeadsPage from "./components/LeadsPage";
import FollowUpsPage from "./components/FollowUpsPage";
import HelpdeskPage from "./components/HelpdeskPage";
import MessagesPage from "./components/MessagesPage";
import InboxPage from "./components/InboxPage";
import CalendarPage from "./components/CalendarPage";
import RecognitionPage from "./components/RecognitionPage";
import GuidePage from "./components/GuidePage";
import ChannelsPage from "./components/ChannelsPage";
import FilesPage from "./components/FilesPage";
import MeetingsPage from "./components/MeetingsPage";
import PlanPage from "./components/PlanPage";
import ChecklistsPage from "./components/ChecklistsPage";
import CrmDirectoryPage from "./components/CrmDirectoryPage";
import CommissionPage from "./components/CommissionPage";
import OperationsPage from "./components/OperationsPage";
import WorkshopsPage from "./components/WorkshopsPage";
import StockPage from "./components/StockPage";
import VendorsPage from "./components/VendorsPage";
import PurchasesPage from "./components/PurchasesPage";
import StockRequestsPage from "./components/StockRequestsPage";
import PurchaseApprovalsPage from "./components/PurchaseApprovalsPage";
import GoodsReceiptsPage from "./components/GoodsReceiptsPage";
import VendorBillsPage from "./components/VendorBillsPage";
import HRManagementPage from "./components/HRManagementPage";
import PayrollPage from "./components/PayrollPage";
import "./components/orbit-modules.css";
import { canOpenPage } from "@/lib/page-access";

import {
  meAction,
  logoutAction,
  switchCompanyAction,
} from "./actions/auth";

import { getCounts } from "./actions/overview";

export type Role = "owner" | "admin" | "hr" | "employee";

const L: Record<Role, string> = {
  owner: "o",
  admin: "a",
  hr: "h",
  employee: "e",
};

const ROLES: Record<Role, { t: string }> = {
  owner: { t: "Superadmin / Owner" },
  admin: { t: "Admin / Manager" },
  hr: { t: "HR" },
  employee: { t: "Employee" },
};

const NAMES: Record<string, string> = {
  o: "Superadmin / Owner",
  a: "Admin / Manager",
  h: "HR",
  e: "Employee",
};

type Item = {
  label: string;
  key: string;
  roles: string;
};

const mk = (s: string): Item[] =>
  s.split("|").map((x) => {
    const [label, key, roles] = x.split(":");

    return {
      label,
      key,
      roles: roles || "oahe",
    };
  });

const NAV: { group: string; icon: any; items: Item[] }[] = [
  {
    group: "Overview",
    icon: LayoutGrid,
    items: mk(
      "Home:home|Owner dashboard:dash-owner:o|Admin dashboard:dash-admin:oa|HR dashboard:dash-hr:oah|My dashboard:dash-me|Calendar:calendar|Inbox:inbox|Notice board:notices|Recognition:recognition|Getting started:guide"
    ),
  },

  {
    group: "Teamwork",
    icon: Users,
    items: mk(
      "Messages:messages|Channels:channels|Files:files|Meetings:meetings"
    ),
  },

  {
    group: "Plan",
    icon: Flag,
    items: mk(
      "Monthly work plan:plan|Annual plan:plan-year"
    ),
  },

  {
    group: "Work",
    icon: Briefcase,
    items: mk(
      "My work:work|Daily pulse:pulse|Projects:projects|Timesheet:timesheets|Checklists:checklists|Expenses:expenses|Team expenses:team-expenses:oa|Helpdesk:helpdesk|Approvals:approvals:oah"
    ),
  },

  {
    group: "CRM",
    icon: Handshake,
    items: mk(
      "Leads:leads|Deals:deals|Institutions:institutions|Contacts:contacts|Follow-ups:follow-ups|Sales commission:commission:oa"
    ),
  },

  {
    group: "Operations",
    icon: GraduationCap,
    items: mk(
      "School sessions:sessions|Week schedule:schedule|School programmes:programmes|Delivery reports:delivery:oa|Workshops and internships:workshops"
    ),
  },

  {
    group: "Inventory",
    icon: Package,
    items: mk("Stock:stock:oahe|Stock requests:stock-requests:oahe"),
  },

  {
    group: "Purchasing",
    icon: ShoppingCart,
    items: mk("Vendors:vendors:oahe|Purchase orders:purchases:oahe|Purchase approvals:purchase-approvals:oa|Goods receipts:goods-receipts:oa|Vendor bills:vendor-bills:oa"),
  },

  {
    group: "HR",
    icon: UserRound,
    items: mk(
      "My leave:my-leave:oahe|Leave approvals:leave:oah|HR management:hr-management:oahe|Payroll:payroll:oah|My payslips:my-payslips:oahe"
    ),
  },

  {
    group: "Admin",
    icon: Settings,
    items: mk(
      "Users:users:oa|Roles and permissions:roles:oa|Activity log:activity:oa"
    ),
  },

  {
    group: "Group",
    icon: Building2,
    items: mk(
      "Companies:companies:o"
    ),
  },
];

const ALL = NAV.flatMap((g) =>
  g.items.map((i) => ({
    ...i,
    group: g.group,
  }))
);

type Me = {
  name: string;
  email: string;
  isSuperadmin: boolean;
  mustChangePassword: boolean;
  companyCode: string;
  role: Role;
  memberId: string;
  companyId: string;
  companyName: string;
  firstCompanyId: string;
  companies: {
    id: string;
    name: string;
    prefix: string;
  }[];
};

export default function Orbit() {
  const [me, setMe] = useState<Me | null>(null);
  const [boot, setBoot] = useState(true);
  const [ver, setVer] = useState(0);
  const [screen, setScreen] = useState("home");
  const [dark, setDark] = useState(false);
  const [mini, setMini] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState("Overview");
  const [q, setQ] = useState("");
  const [cnt, setCnt] = useState({
    approvals: 0,
    inbox: 0,
    notices: 0,
  });
  const loadMe = async () => {
    try {
      const r = await meAction();

      setMe(r.ok ? (r.data as Me) : null);
    } catch {
      setMe(null);
    }

    setBoot(false);
  };
  useEffect(() => {
    loadMe();

    try {
      if (localStorage.getItem("orbit-dark") === "1") {
        setDark(true);
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("orbit-dark", dark ? "1" : "0");
    } catch {}

    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    if (me) {
      getCounts()
        .then((r) => {
          if (r.ok) setCnt(r.data);
        })
        .catch(() => {});
    }
  }, [me, screen, ver]);
  if (boot) return null;
  if (!me) {
    return (
      <AuthScreen
        onDone={() => {
          setScreen("home");
          loadMe();
        }}
      />
    );
  }
  if (me.mustChangePassword) {
    return (
      <ChangePasswordScreen
        onDone={loadMe}
        onSignOut={() => {
          logoutAction().then(() => setMe(null));
        }}
      />
    );
  }
  const role = me.role;
  const company = me.companyId;
  const user = me.name;
  const c = L[role];
  const ok = (s: string) => s.includes(c);
  const okItem = (i: Item) =>
    ok(i.roles) &&
    (i.key === "hr-management" || canOpenPage(role, i.key)) &&
    (i.key !== "companies" || me.isSuperadmin);
  const cur = ALL.find((i) => i.key === screen);
  const nPend = cnt.approvals;
  const nInbox = cnt.inbox;
  const nNotice = cnt.notices;
  const BADGE = (_r: Role, k: string) =>
    k === "inbox"
      ? nInbox
      : k === "approvals"
        ? nPend
        : k === "notices"
          ? nNotice
          : 0;
  const onSwitch = async (id: string) => {
    const r = await switchCompanyAction(id);

    if (r.ok) {
      await loadMe();
      setVer((v) => v + 1);
      setScreen("home");
    }
  };
  const signOut = async () => {
    await logoutAction();
    setMe(null);
    setScreen("home");
    setMenu(false);
  };
  const cos = me.companies;
  const go = (k: string) => {
    setScreen(k);
    setDrawer(false);
    setQ("");

    const g = ALL.find((i) => i.key === k)?.group;

    if (g) setOpen(g);
  };
  const hits = q
    ? ALL.filter(
        (i) =>
          okItem(i) &&
          i.label.toLowerCase().includes(q.toLowerCase())
      ).slice(0, 6)
    : [];

  const body = () => {

    if (screen === "account") {
      return (
        <AccountPage
          name={me.name}
          email={me.email}
          roleTitle={ROLES[role].t}
          companyName={me.companyName}
          dark={dark}
          setDark={setDark}
        />
      );
    }

    if (!cur || !okItem(cur)) {
      return (
        <div className="card">
          <h2 className="text-lg font-semibold">
            Not for your role
          </h2>

          <p className="text-sm text-slate-500">
            This page is for:{" "}
            {cur
              ? cur.roles
                  .split("")
                  .map((x) => NAMES[x])
                  .join(", ")
              : "—"}.
          </p>

          <button
            className="btn mt-3"
            onClick={() => go("home")}
          >
            Back to Home
          </button>
        </div>
      );
    }
    if (screen === "roles") return <RolesPage />;

    if (screen === "activity") return <ActivityLogPage />;

    if (screen === "home" || screen.startsWith("dash-")) {
      return (
        <HomePage
          view={
            screen === "home"
              ? "home"
              : (screen.slice(5) as "owner" | "admin" | "hr" | "me")
          }
          role={role}
          company={company}
          user={user}
          go={go}
        />
      );
    }
    if (screen === "work") {
      return (
        <MyWorkPage
          role={role}
          company={company}
          user={user}
          go={go}
        />
      );
    }

    if (screen === "pulse") {
      return (
        <DailyPulsePage
          role={role}
          company={company}
          user={user}
          go={go}
        />
      );
    }

    if (screen === "approvals") {
      return (
        <ApprovalsPage
          role={role}
          company={company}
          user={user}
          go={go}
        />
      );
    }
    if (screen === "hr-management") return <HRManagementPage role={role} />;
    if (screen === "payroll") return <PayrollPage mode="runs" role={role} />;
    if (screen === "my-payslips") return <PayrollPage mode="my" role={role} />;
    if (screen === "my-leave" || screen === "leave") {
      return (
        <LeavePage
          mode={screen === "leave" ? "approvals" : "my"}
          role={role}
          company={company}
          user={user}
        />
      );
    }
    if (screen === "deals") {
      return <DealsPage role={role} company={company} user={user} />;
    }

    if (screen === "leads") {
      return <LeadsPage role={role} company={company} user={user} />;
    }

    if (screen === "follow-ups") return <FollowUpsPage />;

    if (screen === "institutions" || screen === "contacts") {
      return (
        <CrmDirectoryPage
          mode={screen === "institutions" ? "orgs" : "contacts"}
          role={role}
          company={company}
        />
      );
    }

    if (screen === "commission") return <CommissionPage />;
    if (screen === "expenses" || screen === "team-expenses") {
      return (
        <ExpensesPage
          mode={screen === "expenses" ? "mine" : "team"}
          role={role}
          company={company}
          user={user}
        />
      );
    }

    if (screen === "projects") {
      return <ProjectFlowPage role={role} company={company} user={user} />;
    }

    if (screen === "timesheets") {
      return <TimesheetPage role={role} company={company} user={user} />;
    }

    if (screen === "checklists") {
      return <ChecklistsPage role={role} company={company} user={user} />;
    }
    if (screen === "users") {
      return <UsersPage role={role} joinCode={me.companyCode} />;
    }

    if (screen === "companies") {
      return <CompaniesPage company={company} onSwitch={onSwitch} />;
    }
    if (screen === "notices") return <NoticesPage role={role} company={company} user={user} />;

    if (screen === "helpdesk") return <HelpdeskPage role={role} company={company} user={user} />;

    if (screen === "messages") return <MessagesPage />;

    if (screen === "inbox") return <InboxPage role={role} company={company} user={user} go={go} />;

    if (screen === "calendar") return <CalendarPage />;

    if (screen === "recognition") return <RecognitionPage />;

    if (screen === "guide") return <GuidePage user={user} go={go} />;

    if (screen === "channels") return <ChannelsPage />;

    if (screen === "files") return <FilesPage role={role} company={company} user={user} />;

    if (screen === "meetings") return <MeetingsPage />;
    if (screen === "plan" || screen === "plan-year") {
      return (
        <PlanPage
          mode={screen === "plan" ? "month" : "year"}
          role={role}
          company={company}
          user={user}
        />
      );
    }
    if (["sessions", "schedule", "programmes", "delivery"].includes(screen)) {
      return (
        <OperationsPage
          mode={
            screen === "delivery"
              ? "reports"
              : (screen as "sessions" | "schedule" | "programmes")
          }
          role={role}
          company={company}
          user={user}
        />
      );
    }

    if (screen === "stock") return <StockPage role={role} />;

    if (screen === "stock-requests") return <StockRequestsPage role={role} user={user} />;

    if (screen === "vendors") return <VendorsPage role={role} />;

    if (screen === "purchases") return <PurchasesPage role={role} />;

    if (screen === "purchase-approvals") return <PurchaseApprovalsPage role={role} />;

    if (screen === "goods-receipts") return <GoodsReceiptsPage role={role} />;

    if (screen === "vendor-bills") return <VendorBillsPage role={role} />;

    if (screen === "workshops") {
      return <WorkshopsPage role={role} company={company} />;
    }
    return (
      <div className="card">
        <h2 className="text-lg font-semibold">
          {cur.label}
        </h2>

        <p className="text-sm text-slate-500">
          Screen file comes next. Seen by:{" "}
          {cur.roles
            .split("")
            .map((x) => NAMES[x])
            .join(", ")}.
        </p>
      </div>
    );
  };

  const group = cur?.group;

  const chips: [string, string][] = [
    ...(nPend
      ? [
          [
            `${nPend} to approve`,
            role === "hr" ? "leave" : "approvals",
          ] as [string, string],
        ]
      : []),

    ...(nNotice
      ? [
          [
            `${nNotice} notice to read`,
            "notices",
          ] as [string, string],
        ]
      : []),
  ];

  return (
    <div className="flex min-h-screen bg-[#F4F8F8] dark:bg-[#0C1517]">

      
      <aside
        className={`${drawer ? "flex" : "hidden"} fixed z-40 h-full flex-col overflow-y-auto bg-gradient-to-b from-[#225FAD] to-[#1F6CB4] p-3 text-sm text-slate-100 md:sticky md:top-0 md:flex md:h-screen ${mini ? "md:w-[72px]" : "w-64"}`}
      >
        
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            {mini ? (
              <span className="text-xl text-[#EA6B25]">✦</span>
            ) : (
              <>
                <div className="text-xl font-semibold">
                  Orbit <span className="text-[#EA6B25]">✦</span>
                </div>

                <div className="text-xs text-teal-200">
                  Global Operations
                </div>
              </>
            )}
          </div>

          <button
            className="hidden md:block"
            onClick={() => setMini(!mini)}
          >
            {mini ? (
              <ChevronRight size={16} />
            ) : (
              <ChevronLeft size={16} />
            )}
          </button>
        </div>

        
        <div className="flex-1 space-y-1.5">
          {NAV.map((g) => {
            const its = g.items.filter(okItem);

            if (!its.length) return null;

            const Ic = g.icon;
            const isOpen = open === g.group && !mini;

            const n = its.reduce(
              (a, i) => a + BADGE(role, i.key),
              0
            );

            return (
              <div key={g.group}>
                <button
                  onClick={() => {
                    if (mini) {
                      setMini(false);
                      setOpen(g.group);
                    } else {
                      setOpen(isOpen ? "" : g.group);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 ${isOpen ? "bg-white/10" : "hover:bg-white/5"}`}
                >
                  <Ic size={18} />

                  {!mini && (
                    <>
                      <span className="flex-1 text-left">
                        {g.group}
                      </span>

                      {g.group !== "Overview" && n > 0 && (
                        <span className="rounded-full bg-white px-1.5 text-[11px] font-medium text-[#225FAD]">
                          {n}
                        </span>
                      )}

                      {isOpen ? (
                        <ChevronDown size={14} />
                      ) : (
                        <ChevronRight size={14} />
                      )}
                    </>
                  )}
                </button>

                
                {isOpen && (
                  <div className="ml-5 mt-1 space-y-0.5 border-l border-white/15 pl-2">
                    {its.map((i) => (
                      <button
                        key={i.key}
                        onClick={() => go(i.key)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left ${screen === i.key ? "bg-white font-medium text-[#225FAD]" : "hover:bg-white/10"}`}
                      >
                        {i.label}

                        {BADGE(role, i.key) > 0 && (
                          <span
                            className={`rounded-full px-1.5 text-[11px] ${i.key === "notices" ? "bg-[#EA6B25] text-black" : "bg-white text-[#225FAD]"}`}
                          >
                            {BADGE(role, i.key)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <button
            className="flex items-center gap-2"
            onClick={() => go("account")}
          >
            <User size={16} />
            {!mini && "My account"}
          </button>

          <button
            className="flex items-center gap-2"
            onClick={signOut}
          >
            <LogOut size={16} />
            {!mini && "Sign out"}
          </button>
        </div>
      </aside>


      
      <div className="min-w-0 flex-1">

        
        <header className="sticky top-0 z-30 m-3 mb-0 flex items-center gap-2 rounded-2xl border border-[#D8E5F1] bg-white/90 px-3 py-2 backdrop-blur dark:border-[#1e3238] dark:bg-[#132126]/90">

          
          <button
            className="md:hidden"
            onClick={() => setDrawer(!drawer)}
          >
            <Menu size={20} />
          </button>

          
          {group === "Overview" && (
            <div className="relative max-w-xl flex-1">
              <div className="flex items-center gap-2 rounded-full border border-[#D8E5F1] bg-[#F4F8F8] px-4 py-2 dark:border-[#1e3238] dark:bg-[#0C1517]">
                <Search size={15} className="text-slate-400" />

                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Find a page or start something…"
                  className="w-full bg-transparent text-sm outline-none"
                />

                <kbd className="hidden rounded border px-1 text-[10px] text-slate-400 sm:block">
                  Ctrl K
                </kbd>
              </div>

              {hits.length > 0 && (
                <div className="card absolute left-0 right-0 top-12 p-1">
                  {hits.map((h) => (
                    <button
                      key={h.key}
                      onClick={() => go(h.key)}
                      className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      {h.label}

                      <span className="text-xs text-slate-400">
                        {" "}{h.group}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex-1" />

          
          {me.isSuperadmin && (
            <select
              value={company}
              onChange={(e) => onSwitch(e.target.value)}
              className="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]"
            >
              {cos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}

          
          <div className="hidden rounded-full border border-[#D8E5F1] p-0.5 text-sm sm:flex dark:border-[#1e3238]">
            {[["Light", false, Sun], ["Dark", true, Moon]].map(
              ([n, d, Ic]: any) => (
                <button
                  key={n}
                  onClick={() => setDark(d)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1 ${dark === d ? "bg-[#1F6CB4] text-white" : ""}`}
                >
                  <Ic size={14} />
                  {n}
                </button>
              )
            )}
          </div>

          
          <button
            onClick={() => go("calendar")}
            className="rounded-full border p-2 dark:border-[#1e3238]"
          >
            <Calendar size={16} />
          </button>

          <button
            onClick={() => go("messages")}
            className="rounded-full border p-2 dark:border-[#1e3238]"
          >
            <MessageCircle size={16} />
          </button>

          <button
            onClick={() => go("inbox")}
            className="relative rounded-full border p-2 dark:border-[#1e3238]"
          >
            <Bell size={16} />

            {nInbox > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1 text-[10px] text-white">
                {nInbox}
              </span>
            )}
          </button>

          
          <div className="relative">
            <button
              onClick={() => setMenu(!menu)}
              className="flex items-center gap-2"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F6CB4] text-sm text-white">
                {user.split(" ").map((x) => x[0]).join("")}
              </span>

              <span className="hidden text-left text-sm leading-tight sm:block">
                {user}
                <br />

                <span className="text-xs text-slate-500">
                  {ROLES[role].t}
                </span>
              </span>

              <ChevronDown size={14} />
            </button>

            {menu && (
              <div className="card absolute right-0 top-11 z-50 w-56 space-y-1 p-2 text-sm">
                <div className="px-2 text-xs text-slate-400">
                  {me.email}
                  <br />
                  {me.companyName}
                </div>

                <button
                  onClick={() => {
                    go("account");
                    setMenu(false);
                  }}
                  className="block w-full rounded px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  My account
                </button>

                <button
                  onClick={signOut}
                  className="block w-full rounded px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>


        
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-sm text-slate-500">
            Waiting on you:

            {chips.map(([t, k]) => (
              <button
                key={t}
                onClick={() => go(k)}
                className="rounded-full bg-[#EAF3FB] px-3 py-0.5 text-xs text-[#225FAD]"
              >
                {t}
              </button>
            ))}
          </div>
        )}


        
        {group === "Overview" && (
          <nav className="mx-3 mt-3 flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#D8E5F1] bg-white p-1.5 text-sm dark:border-[#1e3238] dark:bg-[#132126]">
            <span className="flex items-center gap-1 px-3 text-xs font-semibold uppercase tracking-wide">
              <LayoutGrid size={14} />
              Overview
            </span>

            {NAV[0].items.filter(okItem).map((i) => (
              <button
                key={i.key}
                onClick={() => go(i.key)}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 ${screen === i.key ? "bg-[#1F6CB4] text-white" : "hover:bg-slate-100 dark:hover:bg-slate-700"}`}
              >
                {i.label}
              </button>
            ))}
          </nav>
        )}


        
        <main key={ver} className="p-4">
          {body()}
        </main>

      </div>
    </div>
  );
}
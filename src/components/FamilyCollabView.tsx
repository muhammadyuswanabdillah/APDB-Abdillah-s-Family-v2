import { ChangeEvent, FormEvent, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { FamilyExportPackage } from '../lib/familyCollab';
import {
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyCollabMember,
  FamilyCollabSettings,
  FundingSource,
  SavingsGoal,
  ShoppingWishlistItem,
  TransactionItem,
  TransferRecord,
} from '../types/finance';

interface FamilyCollabViewProps {
  uid: string;
  userEmail: string;
  familyName: string;
  collabSettings: FamilyCollabSettings;
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  goals: SavingsGoal[];
  transfers?: TransferRecord[];
  shoppingItems?: ShoppingWishlistItem[];
  debts?: DebtReceivableItem[];
  assets?: FamilyAssetItem[];
  onUpdateCollabSettings: (next: FamilyCollabSettings) => void;
  onUpdateFamilyName: (newFamilyName: string) => Promise<void>;
  onImportFamilyPackage: (pkg: FamilyExportPackage) => Promise<void>;
}

export function FamilyCollabView({
  uid,
  userEmail,
  familyName,
  collabSettings,
  fundingSources,
  transactions,
  budgets,
  reminders,
  goals,
  transfers = [],
  shoppingItems = [],
  debts = [],
  assets = [],
  onUpdateCollabSettings,
  onUpdateFamilyName,
  onImportFamilyPackage,
}: FamilyCollabViewProps) {
  const [familyNameInput, setFamilyNameInput] = useState(familyName);
  const [savingName, setSavingName] = useState(false);
  const [nameSavedMsg, setNameSavedMsg] = useState(false);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Anggota Keluarga');
  const [newMemberEmail, setNewMemberEmail] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [importingPkg, setImportingPkg] = useState(false);

  async function handleSaveFamilyName(e: FormEvent) {
    e.preventDefault();
    if (!familyNameInput.trim()) return;
    setSavingName(true);
    try {
      await onUpdateFamilyName(familyNameInput.trim());
      setNameSavedMsg(true);
      window.setTimeout(() => setNameSavedMsg(false), 2500);
    } finally {
      setSavingName(false);
    }
  }

  function handleAddMember(e: FormEvent) {
    e.preventDefault();
    const cleanName = newMemberName.trim();
    if (!cleanName) return;
    if (collabSettings.members.some((m) => m.name.toLowerCase() === cleanName.toLowerCase())) {
      return;
    }
    const nextMember: FamilyCollabMember = {
      id: `mem-${Date.now()}`,
      name: cleanName.slice(0, 40),
      role: newMemberRole.trim().slice(0, 40) || 'Anggota Keluarga',
      email: newMemberEmail.trim().slice(0, 120),
      addedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateCollabSettings({
      ...collabSettings,
      members: [...collabSettings.members, nextMember],
    });
    setNewMemberName('');
    setNewMemberEmail('');
  }

  function handleDeleteMember(id: string) {
    if (collabSettings.members.length <= 1) return;
    onUpdateCollabSettings({
      ...collabSettings,
      members: collabSettings.members.filter((m) => m.id !== id),
    });
  }

  async function handleCopyUidOrCode(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleExportPackage() {
    const pkg: FamilyExportPackage = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      familyName,
      sourceUid: uid,
      fundingSources: fundingSources.map((s) => ({
        name: s.name,
        accountType: s.accountType,
        initialBalance: s.initialBalance,
      })),
      transactions: transactions.map((t) => ({
        type: t.type,
        category: t.category,
        amount: t.amount,
        fundingSourceName: t.fundingSourceName,
        description: t.description,
        transactionDate: t.transactionDate,
        memberName: t.memberName,
      })),
      budgets: budgets.map((b) => ({
        category: b.category,
        monthlyLimit: b.monthlyLimit,
      })),
      reminders: reminders.map((r) => ({
        title: r.title,
        category: r.category,
        amount: r.amount,
        dueDay: r.dueDay,
        remindDaysBefore: r.remindDaysBefore,
        fundingSourceName: r.fundingSourceName,
        isActive: r.isActive,
        lastPaidMonth: r.lastPaidMonth,
      })),
      goals,
      transfers,
      shoppingItems,
      debts,
      assets,
    };

    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paket-kas-keluarga-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSyncStatus('Paket cadangan & sinkronisasi keluarga (.json) berhasil diunduh.');
  }

  async function handleImportPackageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncError(null);
    setSyncStatus(null);

    if (file.size > 5 * 1024 * 1024) {
      setSyncError('Ukuran file paket cadangan maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    setImportingPkg(true);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FamilyExportPackage;
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.transactions)) {
        throw new Error('Format file paket keluarga tidak valid.');
      }
      if (parsed.transactions.length > 500) {
        throw new Error('Jumlah transaksi dalam 1 file paket dibatasi maksimal 500 catatan.');
      }
      if (Array.isArray(parsed.fundingSources) && parsed.fundingSources.length > 50) {
        throw new Error('Jumlah sumber dana dalam 1 file paket dibatasi maksimal 50 rekening.');
      }
      await onImportFamilyPackage(parsed);
      setSyncStatus(
        `Berhasil mengimpor ${parsed.fundingSources?.length || 0} sumber dana, ${parsed.transactions.length} transaksi, dan ${parsed.goals?.length || 0} target tabungan.`,
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Gagal membaca file paket keluarga.',
      );
    } finally {
      setImportingPkg(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      {/* Family Identity & Multi-Account Overview */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">
                Keluarga & Buku Kas Bersama Multi-Akun
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Kelola daftar anggota pencatat transaksi dan bagikan buku kas antar perangkat atau akun anggota keluarga.
            </p>
          </div>
          <div className="text-xs font-mono text-ink-subtle">
            Akun aktif: <span className="text-ink font-medium">{userEmail}</span>
          </div>
        </div>

        <form onSubmit={handleSaveFamilyName} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor="collab-family-name" className="block text-xs font-medium text-ink-muted">
              Nama Keluarga / Grup Kas
            </label>
            <input
              id="collab-family-name"
              type="text"
              value={familyNameInput}
              onChange={(e) => setFamilyNameInput(e.target.value)}
              maxLength={80}
              className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
            />
          </div>
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-medium text-ink-muted">Kode Keluarga Anda</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={collabSettings.familyCode}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono text-ink bg-surface-hover border border-line rounded-lg"
              />
              <button
                type="button"
                onClick={() => handleCopyUidOrCode(collabSettings.familyCode)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-line rounded-lg bg-surface hover:bg-surface-hover text-ink-muted"
                aria-label="Salin kode keluarga"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={savingName}
              className="w-full px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              {savingName ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </div>
        </form>
        {nameSavedMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Nama keluarga berhasil diperbarui.
          </p>
        )}
      </section>

      {/* Family Members Manager */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-line-subtle pb-3">
          <h3 className="text-base font-semibold text-ink">Daftar Anggota Pencatat</h3>
          <p className="text-xs text-ink-subtle mt-0.5">
            Anggota yang ditambahkan di sini otomatis muncul pada pilihan "Dicatat oleh / Untuk" saat mencatat transaksi.
          </p>
        </div>

        <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Nama anggota (mis. Kakak / Adik)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <input
            type="text"
            value={newMemberRole}
            onChange={(e) => setNewMemberRole(e.target.value)}
            placeholder="Peran (mis. Anak, Bendahara)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <input
            type="email"
            value={newMemberEmail}
            onChange={(e) => setNewMemberEmail(e.target.value)}
            placeholder="Email Google anggota (opsional)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Anggota</span>
          </button>
        </form>

        <div className="divide-y divide-line-subtle">
          {collabSettings.members.map((m) => (
            <div key={m.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{m.name}</p>
                <p className="text-xs text-ink-subtle truncate">
                  {m.role}
                  {m.email ? ` · ${m.email}` : ''}
                </p>
              </div>
              {collabSettings.members.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteMember(m.id)}
                  className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg shrink-0"
                  aria-label={`Hapus anggota ${m.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Account Sync Package + Cloud Guide */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-semibold text-ink">
            Sinkronisasi Paket Data Keluarga (.JSON)
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            Bagikan seluruh catatan (sumber dana, transaksi, anggaran, pengingat, dan target tabungan) ke akun Google anggota keluarga lain atau buat cadangan penuh kapan saja.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportPackage}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Paket Keluarga</span>
            </button>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg cursor-pointer">
              <Upload className="w-4 h-4 text-brand" />
              <span>{importingPkg ? 'Mengimpor...' : 'Impor Paket dari Anggota'}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportPackageFile}
                disabled={importingPkg}
                className="hidden"
              />
            </label>
          </div>

          {syncStatus && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
              {syncStatus}
            </p>
          )}
          {syncError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {syncError}
            </p>
          )}
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-3">
          <h3 className="text-base font-semibold text-ink">
            Cara Pakai Akun Google Bersama (Real-Time)
          </h3>
          <ol className="space-y-2 text-xs text-ink-muted leading-relaxed">
            <li>
              <strong className="text-ink">1. Pakai satu akun Google keluarga bersama:</strong> Ayah dan Ibu cukup masuk dengan akun Google keluarga yang sama di HP masing-masing agar seluruh transaksi langsung tersinkronisasi real-time via Firestore.
            </li>
            <li>
              <strong className="text-ink">2. Pakai akun Google terpisah:</strong> Gunakan menu <em>Ekspor / Impor Paket Keluarga</em> di samping atau sinkronkan ke satu file <em>Google Sheets Bersama</em> yang dibagikan ke email pasangan.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}

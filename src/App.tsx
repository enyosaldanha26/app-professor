import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2 } from 'lucide-react';
import type {
  ActiveTab,
  AppData,
  AppTheme,
  GuitarRole,
  PaymentDefaults,
  Song,
  Student,
  StudentBilling,
  StudentSongProgress,
  SyncStatus,
} from './types';
import {
  calculateDiscountedAmount,
  computePlanPricing,
  createId,
  formatDateBR,
  getTodayLocalISO,
} from './utils/date';
import { getSampleData } from './utils/sampleData';
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './services/firebase';
import {
  createEmptyAppData,
  loadLocalData,
  saveLocalData,
  saveUserData,
  subscribeUserData,
} from './services/storage';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { StudentsTab } from './components/StudentsTab';
import type { StudentFormValues } from './components/StudentFormModal';
import type { SongFormValues } from './components/SongFormModal';

const FirebaseConfigModal = lazy(() =>
  import('./components/FirebaseConfigModal').then((m) => ({
    default: m.FirebaseConfigModal,
  })),
);
const AccountModal = lazy(() =>
  import('./components/AccountModal').then((m) => ({ default: m.AccountModal })),
);
const PlanningTab = lazy(() =>
  import('./components/PlanningTab').then((m) => ({ default: m.PlanningTab })),
);
const StudentDetailView = lazy(() =>
  import('./components/StudentDetailView').then((m) => ({
    default: m.StudentDetailView,
  })),
);
const StudentFormModal = lazy(() =>
  import('./components/StudentFormModal').then((m) => ({
    default: m.StudentFormModal,
  })),
);
const SongsTab = lazy(() =>
  import('./components/SongsTab').then((m) => ({ default: m.SongsTab })),
);
const SongFormModal = lazy(() =>
  import('./components/SongFormModal').then((m) => ({
    default: m.SongFormModal,
  })),
);
const SongPickerModal = lazy(() =>
  import('./components/SongPickerModal').then((m) => ({
    default: m.SongPickerModal,
  })),
);
const CalendarTab = lazy(() =>
  import('./components/CalendarTab').then((m) => ({ default: m.CalendarTab })),
);
const PaymentsTab = lazy(() =>
  import('./components/PaymentsTab').then((m) => ({ default: m.PaymentsTab })),
);
const PaymentPinGate = lazy(() =>
  import('./components/PaymentPinGate').then((m) => ({
    default: m.PaymentPinGate,
  })),
);

const LOCAL_MODE_KEY = 'acorde_local_mode_v1';
const THEME_STORAGE_KEY = 'acorde_theme_v1';

interface SongPrefillContext {
  title: string;
  artist: string;
  attachToStudentId?: string;
  attachTarget?: 'working' | 'next' | 'future';
  removeTodoIndex?: number;
  removeFutureIndex?: number;
}

function linkStudentsInFamily(
  students: Student[],
  studentId: string,
  linkedStudentId?: string,
  now = new Date().toISOString(),
): Student[] {
  const target = students.find((s) => s.id === studentId);
  if (!target) return students;

  const oldGroupId = target.billing?.familyGroupId;
  const sibling = linkedStudentId
    ? students.find((s) => s.id === linkedStudentId && s.id !== studentId)
    : undefined;

  if (sibling) {
    const siblingGroupId = sibling.billing?.familyGroupId;
    const groupId = oldGroupId || siblingGroupId || createId('fam');
    const mergeSourceGroupId =
      siblingGroupId && siblingGroupId !== groupId ? siblingGroupId : undefined;

    return students.map((s) => {
      const shouldInclude =
        s.id === studentId ||
        s.id === sibling.id ||
        (mergeSourceGroupId && s.billing?.familyGroupId === mergeSourceGroupId);
      if (!shouldInclude) return s;

      const nextBilling: StudentBilling = {
        ...(s.billing || {
          plan: 'Pacote Semestral',
          baseAmount: 0,
          discountPercent: 0,
          finalAmount: 0,
          dueDay: 10,
          familyRelation: 'Individual',
        }),
        familyGroupId: groupId,
      };
      return { ...s, billing: nextBilling, updatedAt: now };
    });
  }

  let nextStudents = students.map((s) => {
    if (s.id !== studentId || !s.billing?.familyGroupId) return s;
    const nextBilling = { ...s.billing };
    delete nextBilling.familyGroupId;
    return { ...s, billing: nextBilling, updatedAt: now };
  });

  if (oldGroupId) {
    const remaining = nextStudents.filter((s) => s.billing?.familyGroupId === oldGroupId);
    if (remaining.length === 1) {
      nextStudents = nextStudents.map((s) => {
        if (s.id !== remaining[0].id || !s.billing) return s;
        const nextBilling = { ...s.billing };
        delete nextBilling.familyGroupId;
        return { ...s, billing: nextBilling, updatedAt: now };
      });
    }
  }

  return nextStudents;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLocalMode, setIsLocalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [firebaseReady, setFirebaseReady] = useState<boolean>(() => isFirebaseConfigured());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [appData, setAppData] = useState<AppData>(() => loadLocalData());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');

  const [activeTab, setActiveTab] = useState<ActiveTab>('alunos');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [isStudentFormOpen, setIsStudentFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const [isSongFormOpen, setIsSongFormOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [songPrefill, setSongPrefill] = useState<SongPrefillContext | null>(null);

  const [songPickerState, setSongPickerState] = useState<{
    isOpen: boolean;
    target: 'working' | 'next' | 'future';
  }>({ isOpen: false, target: 'working' });
  const [isPaymentUnlocked, setIsPaymentUnlocked] = useState(false);

  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<AppTheme>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignora erro de storage
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const cloudDebounceRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Escuta autenticação Firebase quando configurado
  useEffect(() => {
    if (!firebaseReady) {
      setAuthReady(true);
      setUser(null);
      return;
    }

    const unsubscribe = subscribeAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setAuthError(null);
      }
    });

    return () => unsubscribe();
  }, [firebaseReady]);

  // Escuta dados na nuvem quando autenticado
  useEffect(() => {
    if (!user) {
      setSyncStatus('local');
      return;
    }

    setSyncStatus('syncing');
    const unsubscribe = subscribeUserData(
      user.uid,
      (cloudData) => {
        setAppData(cloudData);
        setSyncStatus('synced');
      },
      (err) => {
        console.error('Erro na sincronização com Firestore:', err);
        setSyncStatus('error');
        notify('Não foi possível sincronizar agora. Dados mantidos localmente.');
      },
    );

    return () => unsubscribe();
  }, [user, notify]);

  useEffect(() => {
    return () => {
      if (cloudDebounceRef.current) window.clearTimeout(cloudDebounceRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const persistData = useCallback(
    (nextData: AppData, immediate = true) => {
      const withTimestamp: AppData = {
        ...nextData,
        updatedAt: new Date().toISOString(),
      };
      setAppData(withTimestamp);
      saveLocalData(withTimestamp);

      if (!user) {
        setSyncStatus('local');
        return;
      }

      setSyncStatus('syncing');
      if (cloudDebounceRef.current) {
        window.clearTimeout(cloudDebounceRef.current);
      }

      const executeCloudSave = () => {
        void saveUserData(user.uid, withTimestamp)
          .then(() => setSyncStatus('synced'))
          .catch((err) => {
            console.error('Erro ao salvar na nuvem:', err);
            setSyncStatus('error');
          });
      };

      if (immediate) {
        executeCloudSave();
      } else {
        cloudDebounceRef.current = window.setTimeout(executeCloudSave, 450);
      }
    },
    [user],
  );

  const selectedStudent = useMemo(
    () => appData.students.find((s) => s.id === selectedStudentId) || null,
    [appData.students, selectedStudentId],
  );

  const planningCount = useMemo(
    () =>
      appData.students.filter(
        (s) =>
          !s.nextLessonNothingNew &&
          (s.nextLessonToLearn.length > 0 ||
            s.nextLessonSongIds.length > 0 ||
            s.nextLessonNotes.trim().length > 0),
      ).length,
    [appData.students],
  );

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível entrar com sua conta Google.';
      setAuthError(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUseLocalMode = () => {
    try {
      localStorage.setItem(LOCAL_MODE_KEY, 'true');
    } catch {
      // ignora erro de storage
    }
    setIsLocalMode(true);
    setAuthError(null);
  };

  const handleLogout = async () => {
    if (user) {
      await signOutUser();
    }
    try {
      localStorage.removeItem(LOCAL_MODE_KEY);
    } catch {
      // ignora erro de storage
    }
    setIsLocalMode(false);
    setSelectedStudentId(null);
    setActiveTab('alunos');
    setIsPaymentUnlocked(false);
  };

  const handleSaveStudent = (values: StudentFormValues, existingId?: string) => {
    const now = new Date().toISOString();
    const { plan, whatsapp, ...studentFields } = values;
    const cleanedWhatsapp = whatsapp.trim();
    const primaryLessonType = studentFields.lessonTypes[0] || 'Violão';

    if (existingId) {
      const updatedStudents = appData.students.map((s) => {
        if (s.id !== existingId) return s;

        const prevBilling = s.billing;
        const hasConfiguredAmounts = Boolean(
          prevBilling &&
            (typeof prevBilling.finalAmount === 'number' ||
              typeof prevBilling.baseAmount === 'number' ||
              typeof prevBilling.packageTotalAmount === 'number'),
        );

        let nextBilling: StudentBilling;
        if (hasConfiguredAmounts && prevBilling) {
          if (prevBilling.plan === plan) {
            nextBilling = prevBilling;
          } else {
            const cond = plan === 'Pacote Semestral' ? '6x' : 'À vista';
            const pricing = computePlanPricing(
              studentFields.durationMinutes,
              plan,
              appData.paymentDefaults,
              undefined,
              cond,
            );
            const discountPct = prevBilling.discountPercent || 0;
            const totalAfterDiscount = calculateDiscountedAmount(
              pricing.packageTotalAmount,
              discountPct,
            );
            const finalInstallment =
              Math.round((totalAfterDiscount / pricing.installments) * 100) / 100;

            nextBilling = {
              plan,
              packageLessons: pricing.lessons,
              paymentCondition: cond,
              installments: pricing.installments,
              packageTotalAmount: pricing.packageTotalAmount,
              baseAmount: pricing.baseAmount,
              discountPercent: discountPct,
              finalAmount: finalInstallment,
              dueDay: prevBilling.dueDay || 10,
              familyRelation: prevBilling.familyRelation || 'Individual',
            };
            if (prevBilling.guardianName) {
              nextBilling.guardianName = prevBilling.guardianName;
            }
            if (prevBilling.familyGroupId) {
              nextBilling.familyGroupId = prevBilling.familyGroupId;
            }
          }
        } else {
          nextBilling = { plan };
        }

        const nextStudent: Student = {
          ...s,
          ...studentFields,
          lessonType: primaryLessonType,
          billing: nextBilling,
          updatedAt: now,
        };
        if (cleanedWhatsapp) {
          nextStudent.whatsapp = cleanedWhatsapp;
        } else {
          delete nextStudent.whatsapp;
        }
        return nextStudent;
      });
      persistData({ ...appData, students: updatedStudents }, true);
      notify('Dados do aluno atualizados!');
    } else {
      const newStudent: Student = {
        id: createId('student'),
        ...studentFields,
        lessonType: primaryLessonType,
        workingSongIds: [],
        songProgress: [],
        lessonNotes: '',
        nextLessonSongIds: [],
        nextLessonSongRoles: {},
        nextLessonToLearn: [],
        nextLessonNotes: '',
        nextLessonNothingNew: false,
        futureSongIds: [],
        futureSongsCustom: [],
        history: [],
        billing: { plan },
        paymentRecords: {},
        createdAt: now,
        updatedAt: now,
      };
      if (cleanedWhatsapp) {
        newStudent.whatsapp = cleanedWhatsapp;
      }
      persistData({ ...appData, students: [newStudent, ...appData.students] }, true);
      setSelectedStudentId(newStudent.id);
      notify(`${newStudent.name} adicionado(a)!`);
    }

    setIsStudentFormOpen(false);
    setEditingStudent(null);
  };

  const handleUpdateStudent = (updated: Student, immediate = false) => {
    const updatedStudents = appData.students.map((s) =>
      s.id === updated.id ? updated : s,
    );
    // Debounce na nuvem para digitação fluida em anotações; imediato em cliques de estado
    persistData({ ...appData, students: updatedStudents }, immediate);
  };

  const handleUpdateStudentsBatch = (updatedBatch: Student[]) => {
    const map = new Map(updatedBatch.map((s) => [s.id, s]));
    const updatedStudents = appData.students.map((s) => map.get(s.id) || s);
    persistData({ ...appData, students: updatedStudents }, true);
  };

  const handleSaveStudentBilling = (
    studentId: string,
    billing: StudentBilling,
    durationMinutes: number,
    linkedStudentId?: string,
  ) => {
    const target = appData.students.find((s) => s.id === studentId);
    if (!target) return;
    const now = new Date().toISOString();
    const updatedStudents = appData.students.map((s) =>
      s.id === studentId ? { ...s, billing, durationMinutes, updatedAt: now } : s,
    );
    const linkedList = linkStudentsInFamily(updatedStudents, studentId, linkedStudentId, now);
    persistData({ ...appData, students: linkedList }, true);
    notify(`Cobrança de ${target.name} atualizada!`);
  };

  const handleUpdatePaymentDefaults = (defaults: PaymentDefaults) => {
    persistData({ ...appData, paymentDefaults: defaults }, true);
    notify('Valores padrão de pagamento salvos!');
  };

  const handleUpdatePaymentPin = (nextPin: string) => {
    persistData({ ...appData, paymentPin: nextPin }, true);
    if (!nextPin) {
      setIsPaymentUnlocked(true);
      notify('Proteção por senha do Pagamento removida.');
    } else {
      notify('Senha de 4 dígitos do Pagamento salva!');
    }
  };

  const handleResetPaymentPin = () => {
    persistData({ ...appData, paymentPin: '' }, true);
    setIsPaymentUnlocked(false);
    notify('Senha do Pagamento redefinida. Crie uma nova ao abrir Pagamento.');
  };

  const handleToggleNoClassDate = (dateISO: string) => {
    const current = appData.noClassDates || [];
    const exists = current.includes(dateISO);
    const nextDates = exists
      ? current.filter((d) => d !== dateISO)
      : [...current, dateISO].sort();
    persistData({ ...appData, noClassDates: nextDates }, true);
    notify(
      exists
        ? `Marcação de dia sem aula removida (${formatDateBR(dateISO)}).`
        : `Dia ${formatDateBR(dateISO)} marcado como sem aula.`,
    );
  };

  const handleSetNoClassDates = (nextDates: string[], feedback?: string) => {
    const cleanDates = Array.from(
      new Set(nextDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))),
    ).sort();
    persistData({ ...appData, noClassDates: cleanDates }, true);
    if (feedback) {
      notify(feedback);
    }
  };

  const handleDeleteStudent = (studentId: string) => {
    const target = appData.students.find((s) => s.id === studentId);
    const updatedStudents = appData.students.filter((s) => s.id !== studentId);
    persistData({ ...appData, students: updatedStudents }, true);
    setSelectedStudentId(null);
    notify(target ? `${target.name} removido(a).` : 'Aluno removido.');
  };

  const handleSaveSong = (values: SongFormValues, existingId?: string) => {
    const buildSongFields = () => {
      const base: Omit<Song, 'id' | 'createdAt'> = {
        instruments: values.instruments,
        title: values.title,
        artist: values.artist,
        level: values.level,
        chordCount: values.chordCount,
        chords: values.chords,
        strumming: values.strumming,
        hasBarre: values.hasBarre,
        notes: values.notes,
      };
      if (values.musicalKey) {
        base.musicalKey = values.musicalKey;
      }
      if (typeof values.capo === 'number' && values.capo >= 1) {
        base.capo = values.capo;
      }
      if (values.referenceUrl) {
        base.referenceUrl = values.referenceUrl;
      }
      return base;
    };

    if (existingId) {
      const updatedSongs = appData.songs.map((song) => {
        if (song.id !== existingId) return song;
        return {
          id: song.id,
          createdAt: song.createdAt,
          ...buildSongFields(),
        };
      });
      persistData({ ...appData, songs: updatedSongs }, true);
      notify('Música atualizada!');
    } else {
      const newSong: Song = {
        id: createId('song'),
        ...buildSongFields(),
        createdAt: new Date().toISOString(),
      };

      let updatedStudents = appData.students;
      if (songPrefill?.attachToStudentId && songPrefill.attachTarget) {
        const today = getTodayLocalISO();
        updatedStudents = appData.students.map((student) => {
          if (student.id !== songPrefill.attachToStudentId) return student;
          const nextStudent = { ...student, updatedAt: new Date().toISOString() };
          if (songPrefill.attachTarget === 'working') {
            const newProgressEntry: StudentSongProgress = {
              id: createId('prog'),
              songId: newSong.id,
              startedAt: today,
              status: 'active',
            };
            const nextProgress = [...student.songProgress, newProgressEntry];
            nextStudent.songProgress = nextProgress;
            nextStudent.workingSongIds = Array.from(
              new Set(
                nextProgress
                  .filter((p) => p.status === 'active')
                  .map((p) => p.songId),
              ),
            );
            if (typeof songPrefill.removeFutureIndex === 'number') {
              nextStudent.futureSongsCustom = (student.futureSongsCustom || []).filter(
                (_, idx) => idx !== songPrefill.removeFutureIndex,
              );
            }
          } else if (songPrefill.attachTarget === 'future') {
            nextStudent.futureSongIds = Array.from(
              new Set([...(student.futureSongIds || []), newSong.id]),
            );
          } else {
            nextStudent.nextLessonNothingNew = false;
            nextStudent.nextLessonSongIds = Array.from(
              new Set([...student.nextLessonSongIds, newSong.id]),
            );
            if (typeof songPrefill.removeTodoIndex === 'number') {
              nextStudent.nextLessonToLearn = student.nextLessonToLearn.filter(
                (_, idx) => idx !== songPrefill.removeTodoIndex,
              );
            }
          }
          return nextStudent;
        });
      }

      persistData(
        {
          ...appData,
          songs: [newSong, ...appData.songs],
          students: updatedStudents,
        },
        true,
      );
      notify(`"${newSong.title}" adicionada ao repertório!`);
    }

    setIsSongFormOpen(false);
    setEditingSong(null);
    setSongPrefill(null);
  };

  const handleDeleteSong = (songId: string) => {
    const target = appData.songs.find((s) => s.id === songId);
    const updatedSongs = appData.songs.filter((s) => s.id !== songId);
    const updatedStudents = appData.students.map((student) => {
      const nextProgress = student.songProgress.filter((p) => p.songId !== songId);
      const nextRoles = { ...(student.nextLessonSongRoles || {}) };
      delete nextRoles[songId];
      return {
        ...student,
        songProgress: nextProgress,
        workingSongIds: student.workingSongIds.filter((id) => id !== songId),
        nextLessonSongIds: student.nextLessonSongIds.filter((id) => id !== songId),
        nextLessonSongRoles: nextRoles,
        futureSongIds: (student.futureSongIds || []).filter((id) => id !== songId),
      };
    });
    persistData({ ...appData, songs: updatedSongs, students: updatedStudents }, true);
    notify(target ? `"${target.title}" removida.` : 'Música removida.');
  };

  const handleLoadSamples = () => {
    const sample = getSampleData();
    const existingSongIds = new Set(appData.songs.map((s) => s.id));
    const existingStudentIds = new Set(appData.students.map((s) => s.id));
    const merged: AppData = {
      songs: [
        ...appData.songs,
        ...sample.songs.filter((s) => !existingSongIds.has(s.id)),
      ],
      students: [
        ...appData.students,
        ...sample.students.filter((s) => !existingStudentIds.has(s.id)),
      ],
      customRhythms: appData.customRhythms,
      paymentDefaults: appData.paymentDefaults,
      paymentPin: appData.paymentPin,
      noClassDates: appData.noClassDates || [],
      updatedAt: new Date().toISOString(),
    };
    persistData(merged, true);
    notify('Exemplos carregados! Você pode editar ou excluir quando quiser.');
  };

  const handleQuickCreateSongFromTodo = (itemText: string, index: number) => {
    if (!selectedStudent) return;
    const parts = itemText.split(' - ');
    const title = parts[0]?.trim() || itemText.trim();
    const artist = parts.slice(1).join(' - ').trim();
    setEditingSong(null);
    setSongPrefill({
      title,
      artist,
      attachToStudentId: selectedStudent.id,
      attachTarget: 'next',
      removeTodoIndex: index,
    });
    setIsSongFormOpen(true);
  };

  const handleQuickStartCustomFutureSong = (itemText: string, index: number) => {
    if (!selectedStudent) return;
    const trimmed = itemText.trim();
    const sepIdx = trimmed.lastIndexOf(' - ');
    const title = sepIdx > 0 ? trimmed.slice(0, sepIdx).trim() : trimmed;
    const artist = sepIdx > 0 ? trimmed.slice(sepIdx + 3).trim() : '';
    setEditingSong(null);
    setSongPrefill({
      title,
      artist,
      attachToStudentId: selectedStudent.id,
      attachTarget: 'working',
      removeFutureIndex: index,
    });
    setIsSongFormOpen(true);
  };

  const handleConfirmSongPicker = (
    songIds: string[],
    roles: Record<string, GuitarRole | undefined>,
  ) => {
    if (!selectedStudent) return;
    const now = new Date().toISOString();
    const today = getTodayLocalISO();
    const uniqueSelectedIds = Array.from(new Set(songIds));
    let updated: Student;

    if (songPickerState.target === 'working') {
      const completedEntries = selectedStudent.songProgress.filter(
        (p) => p.status === 'completed',
      );
      const existingActiveBySong = new Map(
        selectedStudent.songProgress
          .filter((p) => p.status === 'active')
          .map((p) => [p.songId, p]),
      );

      const nextActiveEntries: StudentSongProgress[] = uniqueSelectedIds.map((songId) => {
        const existing = existingActiveBySong.get(songId);
        const selectedRole = roles[songId];
        const base: StudentSongProgress = existing
          ? {
              id: existing.id,
              songId: existing.songId,
              startedAt: existing.startedAt,
              status: 'active',
            }
          : {
              id: createId('prog'),
              songId,
              startedAt: today,
              status: 'active',
            };
        if (selectedRole) {
          base.guitarRole = selectedRole;
        }
        if (existing?.customKey) {
          base.customKey = existing.customKey;
        }
        if (typeof existing?.customCapo === 'number') {
          base.customCapo = existing.customCapo;
        }
        return base;
      });

      const nextSongProgress = [...nextActiveEntries, ...completedEntries];
      updated = {
        ...selectedStudent,
        songProgress: nextSongProgress,
        workingSongIds: uniqueSelectedIds,
        updatedAt: now,
      };
    } else if (songPickerState.target === 'future') {
      updated = {
        ...selectedStudent,
        futureSongIds: uniqueSelectedIds,
        updatedAt: now,
      };
    } else {
      const filteredRoles: Record<string, GuitarRole> = {};
      for (const id of uniqueSelectedIds) {
        const role = roles[id];
        if (role === 'Base' || role === 'Riff' || role === 'Solo') {
          filteredRoles[id] = role;
        }
      }
      updated = {
        ...selectedStudent,
        nextLessonSongIds: uniqueSelectedIds,
        nextLessonSongRoles: filteredRoles,
        nextLessonNothingNew:
          uniqueSelectedIds.length > 0 ? false : selectedStudent.nextLessonNothingNew,
        updatedAt: now,
      };
    }

    const updatedStudents = appData.students.map((s) =>
      s.id === updated.id ? updated : s,
    );
    persistData({ ...appData, students: updatedStudents }, true);
    setSongPickerState((prev) => ({ ...prev, isOpen: false }));
    notify('Músicas atualizadas!');
  };

  const songPickerSelectedIds = useMemo(() => {
    if (!selectedStudent) return [];
    if (songPickerState.target === 'working') {
      return Array.from(
        new Set(
          selectedStudent.songProgress
            .filter((p) => p.status === 'active')
            .map((p) => p.songId),
        ),
      );
    }
    if (songPickerState.target === 'future') {
      return selectedStudent.futureSongIds || [];
    }
    return selectedStudent.nextLessonSongIds;
  }, [selectedStudent, songPickerState.target]);

  const songPickerInitialRoles = useMemo(() => {
    if (!selectedStudent) return {};
    const roles: Record<string, GuitarRole | undefined> = {};
    if (songPickerState.target === 'working') {
      for (const entry of selectedStudent.songProgress) {
        if (entry.status === 'active' && entry.guitarRole) {
          roles[entry.songId] = entry.guitarRole;
        }
      }
    } else if (songPickerState.target === 'next') {
      for (const [id, role] of Object.entries(selectedStudent.nextLessonSongRoles || {})) {
        roles[id] = role;
      }
    }
    return roles;
  }, [selectedStudent, songPickerState.target]);

  const isAuthenticatedOrLocal = Boolean(user) || isLocalMode;

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-stone-600">Carregando Gestor de Aulas...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {!isAuthenticatedOrLocal ? (
        <LoginScreen
          isConfigured={firebaseReady}
          isLoading={authLoading}
          authError={authError}
          onGoogleLogin={handleGoogleLogin}
          onUseLocalMode={handleUseLocalMode}
          onOpenFirebaseConfig={() => setIsFirebaseModalOpen(true)}
        />
      ) : (
        <Layout
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'alunos') {
              setSelectedStudentId(null);
            }
            if (tab !== 'pagamento') {
              setIsPaymentUnlocked(false);
            }
          }}
          studentCount={appData.students.length}
          planningCount={planningCount}
          songCount={appData.songs.length}
          user={user}
          syncStatus={syncStatus}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenAccount={() => setIsAccountModalOpen(true)}
        >
          <Suspense
            fallback={
              <div className="py-12 flex justify-center">
                <div className="w-7 h-7 rounded-full border-3 border-amber-200 border-t-amber-600 animate-spin" />
              </div>
            }
          >
            {activeTab === 'alunos' && selectedStudent ? (
              <StudentDetailView
                student={selectedStudent}
                songs={appData.songs}
                defaultPackageLessons={appData.paymentDefaults.packageLessonCount}
                onBack={() => setSelectedStudentId(null)}
                onEdit={() => {
                  setEditingStudent(selectedStudent);
                  setIsStudentFormOpen(true);
                }}
                onDelete={() => handleDeleteStudent(selectedStudent.id)}
                onUpdateStudent={handleUpdateStudent}
                onOpenSongPicker={(target) =>
                  setSongPickerState({ isOpen: true, target })
                }
                onQuickCreateSongFromTodo={handleQuickCreateSongFromTodo}
                onQuickStartCustomFutureSong={handleQuickStartCustomFutureSong}
                onNotify={notify}
              />
            ) : activeTab === 'alunos' ? (
              <StudentsTab
                students={appData.students}
                songs={appData.songs}
                onAddStudent={() => {
                  setEditingStudent(null);
                  setIsStudentFormOpen(true);
                }}
                onSelectStudent={(id) => setSelectedStudentId(id)}
                onLoadSamples={handleLoadSamples}
              />
            ) : activeTab === 'planejamento' ? (
              <PlanningTab
                students={appData.students}
                songs={appData.songs}
                onSelectStudent={(id) => {
                  setSelectedStudentId(id);
                  setActiveTab('alunos');
                }}
                onNotify={notify}
              />
            ) : activeTab === 'musicas' ? (
              <SongsTab
                songs={appData.songs}
                students={appData.students}
                onAddSong={() => {
                  setEditingSong(null);
                  setSongPrefill(null);
                  setIsSongFormOpen(true);
                }}
                onEditSong={(song) => {
                  setEditingSong(song);
                  setSongPrefill(null);
                  setIsSongFormOpen(true);
                }}
                onDeleteSong={handleDeleteSong}
                onLoadSamples={handleLoadSamples}
              />
            ) : activeTab === 'calendario' ? (
              <CalendarTab
                students={appData.students}
                noClassDates={appData.noClassDates || []}
                defaultPackageLessons={appData.paymentDefaults.packageLessonCount}
                onToggleNoClassDate={handleToggleNoClassDate}
                onSetNoClassDates={handleSetNoClassDates}
                onSelectStudent={(id) => {
                  setSelectedStudentId(id);
                  setActiveTab('alunos');
                }}
                onUpdateStudent={handleUpdateStudent}
                onNotify={notify}
              />
            ) : !isPaymentUnlocked ? (
              <PaymentPinGate
                savedPin={appData.paymentPin}
                onSetPin={handleUpdatePaymentPin}
                onUnlock={() => setIsPaymentUnlocked(true)}
              />
            ) : (
              <PaymentsTab
                students={appData.students}
                paymentDefaults={appData.paymentDefaults}
                paymentPin={appData.paymentPin}
                onUpdateStudent={handleUpdateStudent}
                onUpdateStudentsBatch={handleUpdateStudentsBatch}
                onSaveStudentBilling={handleSaveStudentBilling}
                onUpdatePaymentDefaults={handleUpdatePaymentDefaults}
                onUpdatePaymentPin={handleUpdatePaymentPin}
                onLockPayments={() => setIsPaymentUnlocked(false)}
                onSelectStudent={(id) => {
                  setSelectedStudentId(id);
                  setActiveTab('alunos');
                  setIsPaymentUnlocked(false);
                }}
                onNotify={notify}
              />
            )}
          </Suspense>
        </Layout>
      )}

      {/* Modais carregados sob demanda */}
      <Suspense fallback={null}>
        {isStudentFormOpen && (
          <StudentFormModal
            isOpen={isStudentFormOpen}
            initialStudent={editingStudent}
            onClose={() => {
              setIsStudentFormOpen(false);
              setEditingStudent(null);
            }}
            onSave={handleSaveStudent}
          />
        )}

        {isSongFormOpen && (
          <SongFormModal
            isOpen={isSongFormOpen}
            initialSong={editingSong}
            prefillTitle={songPrefill?.title}
            prefillArtist={songPrefill?.artist}
            onClose={() => {
              setIsSongFormOpen(false);
              setEditingSong(null);
              setSongPrefill(null);
            }}
            onSave={handleSaveSong}
          />
        )}

        {selectedStudent && songPickerState.isOpen && (
          <SongPickerModal
            isOpen={songPickerState.isOpen}
            title={
              songPickerState.target === 'working'
                ? 'Músicas do conteúdo da aula'
                : songPickerState.target === 'future'
                  ? 'Músicas para o repertório futuro'
                  : 'Músicas para a próxima aula'
            }
            songs={appData.songs}
            selectedIds={songPickerSelectedIds}
            allowGuitarRole={
              songPickerState.target !== 'future' &&
              selectedStudent.lessonTypes.includes('Guitarra')
            }
            initialRoles={songPickerInitialRoles}
            onClose={() => setSongPickerState((prev) => ({ ...prev, isOpen: false }))}
            onConfirm={handleConfirmSongPicker}
            onCreateNewSong={() => {
              const target = songPickerState.target;
              setSongPickerState((prev) => ({ ...prev, isOpen: false }));
              setEditingSong(null);
              setSongPrefill({
                title: '',
                artist: '',
                attachToStudentId: selectedStudent.id,
                attachTarget: target,
              });
              setIsSongFormOpen(true);
            }}
          />
        )}

        {isFirebaseModalOpen && (
          <FirebaseConfigModal
            isOpen={isFirebaseModalOpen}
            onClose={() => setIsFirebaseModalOpen(false)}
            onConfigured={(needsReload) => {
              setIsFirebaseModalOpen(false);
              setFirebaseReady(true);
              if (needsReload) {
                window.location.reload();
              } else {
                notify('Firebase configurado! Agora você já pode entrar com Google.');
              }
            }}
          />
        )}

        {isAccountModalOpen && (
          <AccountModal
            isOpen={isAccountModalOpen}
            user={user}
            isLocalMode={isLocalMode}
            isFirebaseReady={firebaseReady}
            syncStatus={syncStatus}
            appData={appData}
            hasPaymentPin={Boolean(appData.paymentPin)}
            theme={theme}
            onChangeTheme={setTheme}
            onClose={() => setIsAccountModalOpen(false)}
            onGoogleLogin={handleGoogleLogin}
            onOpenFirebaseConfig={() => setIsFirebaseModalOpen(true)}
            onImportData={(imported) => {
              persistData(imported || createEmptyAppData(), true);
            }}
            onResetPaymentPin={handleResetPaymentPin}
            onLogout={handleLogout}
            onNotify={notify}
          />
        )}
      </Suspense>

      {/* Toast flutuante */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] rounded-2xl bg-stone-900 text-white px-4 py-3 shadow-lg flex items-center gap-2.5 text-sm font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}

export default App;

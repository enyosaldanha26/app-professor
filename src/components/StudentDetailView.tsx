import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  History,
  Link2,
  ListMusic,
  Loader2,
  MessageCircle,
  Minus,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GuitarRole,
  LessonCanceledBy,
  LessonRecord,
  MakeupEligibility,
  MakeupReason,
  Song,
  SongPerformance,
  Student,
  StudentSongProgress,
} from '../types';
import {
  CAPO_OPTIONS,
  GUITAR_ROLES,
  MAKEUP_REASONS,
  MUSICAL_KEYS,
  buildWhatsAppUrl,
  createId,
  formatCapoLabel,
  formatChordCountLabel,
  formatDateBR,
  formatDayMonthBR,
  formatSongLabel,
  formatTimeBR,
  formatTimeWithTeacher,
  formatWeeksLabel,
  getCurrentMonthKey,
  getInstrumentStyles,
  getPackageLessonProgress,
  getPerformanceStyles,
  getPlaylistPlatformLabel,
  getSongLevelStyles,
  getStudentAge,
  getTodayLocalISO,
  isLessonPresent,
  normalizeExternalUrl,
} from '../utils/date';
import {
  fetchSpotifyTracks,
  getSpotifyImportKey,
  isImportableSpotifyUrl,
  mergeImportedTracksIntoFuture,
} from '../services/spotify';
import { CompleteSongModal } from './CompleteSongModal';
import { StudentProfileModal } from './StudentProfileModal';

const FUTURE_PREVIEW_LIMIT = 8;
const FUTURE_EDIT_CUSTOM_LIMIT = 15;

interface StudentDetailViewProps {
  student: Student;
  songs: Song[];
  defaultPackageLessons?: number;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUpdateStudent: (updated: Student, immediate?: boolean) => void;
  onOpenSongPicker: (target: 'working' | 'next' | 'future') => void;
  onQuickCreateSongFromTodo: (itemText: string, index: number) => void;
  onQuickStartCustomFutureSong: (itemText: string, index: number) => void;
  onNotify: (message: string) => void;
}

export function StudentDetailView({
  student,
  songs,
  defaultPackageLessons = 20,
  onBack,
  onEdit,
  onDelete,
  onUpdateStudent,
  onOpenSongPicker,
  onQuickCreateSongFromTodo,
  onQuickStartCustomFutureSong,
  onNotify,
}: StudentDetailViewProps) {
  const [isEditingContent, setIsEditingContent] = useState(false);
  const [isEditingNext, setIsEditingNext] = useState(false);
  const [isEditingFuture, setIsEditingFuture] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showLessonSummary, setShowLessonSummary] = useState(false);
  const [isSchedulingMakeup, setIsSchedulingMakeup] = useState(false);
  const [makeupDateInput, setMakeupDateInput] = useState<string>(() =>
    getTodayLocalISO(),
  );
  const [makeupTimeInput, setMakeupTimeInput] = useState<string>(
    () => student.time || '15:00',
  );
  const [nextSongInput, setNextSongInput] = useState('');
  const [futureSongInput, setFutureSongInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [completingEntryId, setCompletingEntryId] = useState<string | null>(null);
  const [lessonDate, setLessonDate] = useState<string>(() => getTodayLocalISO());

  const studentRef = useRef(student);
  studentRef.current = student;
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const spotifyAbortRef = useRef<AbortController | null>(null);
  const lastAutoImportedKeyRef = useRef<string>(
    getSpotifyImportKey(student.futurePlaylistUrl),
  );

  const [isImportingSpotify, setIsImportingSpotify] = useState(false);
  const [spotifyImportFeedback, setSpotifyImportFeedback] = useState<string | null>(null);
  const [spotifyImportError, setSpotifyImportError] = useState<string | null>(null);
  const [lastImportUndo, setLastImportUndo] = useState<{
    studentId: string;
    prevFutureSongIds: string[];
    prevFutureSongsCustom: string[];
  } | null>(null);
  const [showAllFutureSongs, setShowAllFutureSongs] = useState(false);
  const [showAllEditFutureCustom, setShowAllEditFutureCustom] = useState(false);
  const [futureSearchQuery, setFutureSearchQuery] = useState('');
  const [confirmClearFutureCustom, setConfirmClearFutureCustom] = useState(false);

  useEffect(() => {
    spotifyAbortRef.current?.abort();
    spotifyAbortRef.current = null;
    lastAutoImportedKeyRef.current = getSpotifyImportKey(studentRef.current.futurePlaylistUrl);

    setIsEditingContent(false);
    setIsEditingNext(false);
    setIsEditingFuture(false);
    setIsProfileOpen(false);
    setShowLessonSummary(false);
    setIsSchedulingMakeup(false);
    setMakeupTimeInput(studentRef.current.time || '15:00');
    setConfirmDelete(false);
    setNextSongInput('');
    setFutureSongInput('');
    setCompletingEntryId(null);
    setLessonDate(getTodayLocalISO());
    setIsImportingSpotify(false);
    setSpotifyImportFeedback(null);
    setSpotifyImportError(null);
    setLastImportUndo(null);
    setShowAllFutureSongs(false);
    setShowAllEditFutureCustom(false);
    setFutureSearchQuery('');
    setConfirmClearFutureCustom(false);
  }, [student.id]);

  useEffect(() => {
    return () => {
      spotifyAbortRef.current?.abort();
    };
  }, []);

  const primaryStyles = getInstrumentStyles(
    student.lessonTypes[0] || student.lessonType,
  );
  const hasGuitar = student.lessonTypes.includes('Guitarra');

  const songMap = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);

  const activeProgress = useMemo(
    () =>
      student.songProgress.filter(
        (entry) => entry.status === 'active' && songMap.has(entry.songId),
      ),
    [student.songProgress, songMap],
  );

  const completedProgress = useMemo(
    () =>
      student.songProgress
        .filter((entry) => entry.status === 'completed' && songMap.has(entry.songId))
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [student.songProgress, songMap],
  );

  const nextSongsFromLibrary = useMemo(
    () =>
      student.nextLessonSongIds
        .map((id) => songMap.get(id))
        .filter((s): s is Song => Boolean(s)),
    [student.nextLessonSongIds, songMap],
  );

  const futureSongsFromLibrary = useMemo(
    () =>
      (student.futureSongIds || [])
        .map((id) => songMap.get(id))
        .filter((s): s is Song => Boolean(s)),
    [student.futureSongIds, songMap],
  );

  const studentAge = getStudentAge(student);
  const timeWithTeacher = formatTimeWithTeacher(student.startedMonth);
  const futurePlaylistHref = normalizeExternalUrl(student.futurePlaylistUrl);
  const playlistPlatform = getPlaylistPlatformLabel(student.futurePlaylistUrl);
  const isSpotifyLink = isImportableSpotifyUrl(student.futurePlaylistUrl);
  const futureCount =
    futureSongsFromLibrary.length + (student.futureSongsCustom || []).length;
  const isFutureEmpty = futureCount === 0 && !futurePlaylistHref;

  const customFutureEntries = useMemo(
    () =>
      (student.futureSongsCustom || []).map((item, originalIndex) => ({
        item,
        originalIndex,
      })),
    [student.futureSongsCustom],
  );

  const visibleLibraryFuture = useMemo(
    () =>
      showAllFutureSongs || futureCount <= FUTURE_PREVIEW_LIMIT
        ? futureSongsFromLibrary
        : futureSongsFromLibrary.slice(0, FUTURE_PREVIEW_LIMIT),
    [showAllFutureSongs, futureCount, futureSongsFromLibrary],
  );

  const visibleCustomFuture = useMemo(() => {
    if (showAllFutureSongs || futureCount <= FUTURE_PREVIEW_LIMIT) {
      return customFutureEntries;
    }
    const remainingSlots = Math.max(0, FUTURE_PREVIEW_LIMIT - visibleLibraryFuture.length);
    return customFutureEntries.slice(0, remainingSlots);
  }, [showAllFutureSongs, futureCount, customFutureEntries, visibleLibraryFuture.length]);

  const normalizedFutureQuery = futureSearchQuery.trim().toLowerCase();

  const filteredLibraryFuture = useMemo(
    () =>
      normalizedFutureQuery
        ? futureSongsFromLibrary.filter((song) =>
            formatSongLabel(song).toLowerCase().includes(normalizedFutureQuery),
          )
        : futureSongsFromLibrary,
    [futureSongsFromLibrary, normalizedFutureQuery],
  );

  const filteredCustomFuture = useMemo(
    () =>
      normalizedFutureQuery
        ? customFutureEntries.filter((entry) =>
            entry.item.toLowerCase().includes(normalizedFutureQuery),
          )
        : customFutureEntries,
    [customFutureEntries, normalizedFutureQuery],
  );

  const displayedEditCustomFuture = useMemo(() => {
    if (
      normalizedFutureQuery ||
      showAllEditFutureCustom ||
      filteredCustomFuture.length <= FUTURE_EDIT_CUSTOM_LIMIT
    ) {
      return filteredCustomFuture;
    }
    return filteredCustomFuture.slice(0, FUTURE_EDIT_CUSTOM_LIMIT);
  }, [normalizedFutureQuery, showAllEditFutureCustom, filteredCustomFuture]);

  const existingRecordForDate = useMemo(
    () => student.history.find((rec) => rec.date === lessonDate) || null,
    [student.history, lessonDate],
  );
  const pendingContentCount = useMemo(
    () =>
      student.history.filter(
        (rec) => isLessonPresent(rec) && rec.contentPending,
      ).length,
    [student.history],
  );
  const givenLessonsCount = useMemo(
    () => student.history.filter((rec) => isLessonPresent(rec)).length,
    [student.history],
  );
  const missedLessonsCount = useMemo(
    () => student.history.filter((rec) => rec.attendance === 'missed').length,
    [student.history],
  );
  const packageProgress = useMemo(
    () =>
      getPackageLessonProgress(
        student,
        lessonDate ? lessonDate.slice(0, 7) : getCurrentMonthKey(),
        defaultPackageLessons,
      ),
    [student, lessonDate, defaultPackageLessons],
  );

  const lessonSummaryText = useMemo(() => {
    const firstName = student.name.split(' ')[0];
    const targetDate = formatDateBR(lessonDate || getTodayLocalISO());
    const lines: string[] = [
      `Olá! Resumo da aula de ${firstName} (${targetDate}):`,
    ];

    if (activeProgress.length > 0) {
      const musicList = activeProgress
        .map((entry) => {
          const s = songMap.get(entry.songId);
          if (!s) return '';
          const effKey = entry.customKey || s.musicalKey;
          const effCapo =
            typeof entry.customCapo === 'number' ? entry.customCapo : s.capo;
          const extras = [
            effKey ? `Tom: ${effKey}` : '',
            formatCapoLabel(effCapo),
            entry.guitarRole || '',
          ]
            .filter(Boolean)
            .join(', ');
          return extras ? `${formatSongLabel(s)} (${extras})` : formatSongLabel(s);
        })
        .filter(Boolean);
      if (musicList.length > 0) {
        lines.push(`• Músicas trabalhadas: ${musicList.join('; ')}`);
      }
    }

    if (student.lessonNotes.trim()) {
      lines.push(`• O que praticar / anotações: ${student.lessonNotes.trim()}`);
    }

    if (!student.nextLessonNothingNew) {
      const nextParts: string[] = [];
      if (student.nextLessonToLearn.length > 0) {
        nextParts.push(student.nextLessonToLearn.join(', '));
      }
      if (nextSongsFromLibrary.length > 0) {
        nextParts.push(nextSongsFromLibrary.map(formatSongLabel).join(', '));
      }
      if (nextParts.length > 0) {
        lines.push(`• Próxima aula: ${nextParts.join('; ')}`);
      }
      if (student.nextLessonNotes.trim()) {
        lines.push(`• Lembrete: ${student.nextLessonNotes.trim()}`);
      }
    } else {
      lines.push('• Próxima aula: Continuar com o mesmo repertório.');
    }

    lines.push('Bons treinos! 🎸');
    return lines.join('\n');
  }, [
    student.name,
    student.lessonNotes,
    student.nextLessonNothingNew,
    student.nextLessonToLearn,
    student.nextLessonNotes,
    lessonDate,
    activeProgress,
    songMap,
    nextSongsFromLibrary,
  ]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(lessonSummaryText);
    } catch {
      const area = document.createElement('textarea');
      area.value = lessonSummaryText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    onNotify('Resumo da aula copiado! Só colar no WhatsApp.');
  };

  const cleanupLinkedMakeup = (
    history: LessonRecord[],
    removedRec: LessonRecord,
  ): LessonRecord[] => {
    if (removedRec.isMakeupForDate) {
      return history.map((r) => {
        if (
          r.attendance === 'missed' &&
          r.date === removedRec.isMakeupForDate &&
          r.makeupCompletedDate === removedRec.date
        ) {
          const copy = { ...r };
          delete copy.makeupCompletedDate;
          delete copy.makeupCompletedTime;
          return copy;
        }
        return r;
      });
    }
    if (removedRec.attendance === 'missed' && removedRec.makeupCompletedDate) {
      return history.map((r) => {
        if (
          isLessonPresent(r) &&
          r.date === removedRec.makeupCompletedDate &&
          r.isMakeupForDate === removedRec.date
        ) {
          const copy = { ...r };
          delete copy.isMakeupForDate;
          return copy;
        }
        return r;
      });
    }
    return history;
  };

  const handleRecordLesson = (contentPending: boolean) => {
    const targetDate = lessonDate || getTodayLocalISO();
    const activeSongIds = activeProgress.map((entry) => entry.songId);
    const existing = student.history.find((rec) => rec.date === targetDate);

    const baseRecord: LessonRecord = {
      id: existing?.id || createId('lesson'),
      date: targetDate,
      attendance: 'present',
      songIds: contentPending ? existing?.songIds || activeSongIds : activeSongIds,
      notes: contentPending ? existing?.notes || '' : student.lessonNotes,
      nextLessonSongIds: [...student.nextLessonSongIds],
      nextLessonToLearn: [...student.nextLessonToLearn],
      nextLessonNotes: student.nextLessonNotes,
      paymentStatus: existing?.paymentStatus || 'pending',
    };
    if (contentPending) {
      baseRecord.contentPending = true;
    }
    if (existing?.isMakeupForDate) {
      baseRecord.isMakeupForDate = existing.isMakeupForDate;
    }
    if (existing?.time) {
      baseRecord.time = existing.time;
    }
    if (existing?.paidAt) baseRecord.paidAt = existing.paidAt;
    if (typeof existing?.amountPaid === 'number') {
      baseRecord.amountPaid = existing.amountPaid;
    }
    if (existing?.paymentMethod) baseRecord.paymentMethod = existing.paymentMethod;
    if (existing?.paymentNote) baseRecord.paymentNote = existing.paymentNote;

    let nextHistory = existing
      ? student.history.map((rec) => (rec.id === existing.id ? baseRecord : rec))
      : [baseRecord, ...student.history];
    if (existing?.attendance === 'missed') {
      nextHistory = cleanupLinkedMakeup(nextHistory, existing);
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      contentPending
        ? `Aula de ${formatDateBR(targetDate)} marcada como dada (conteúdo pendente)!`
        : `Aula de ${formatDateBR(targetDate)} validada!`,
    );
  };

  const handleMarkMissedLesson = () => {
    const targetDate = lessonDate || getTodayLocalISO();
    const existing = student.history.find((rec) => rec.date === targetDate);
    const missedRecord: LessonRecord = {
      id: existing?.id || createId('lesson'),
      date: targetDate,
      attendance: 'missed',
      songIds: [],
      notes: '',
      nextLessonSongIds: [],
      nextLessonToLearn: [],
      nextLessonNotes: '',
    };
    let nextHistory = existing
      ? student.history.map((rec) => (rec.id === existing.id ? missedRecord : rec))
      : [missedRecord, ...student.history];
    if (existing) {
      nextHistory = cleanupLinkedMakeup(nextHistory, existing);
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(`Marcado que não fez aula em ${formatDateBR(targetDate)}.`);
  };

  const handleMarkNoClassLesson = () => {
    const targetDate = lessonDate || getTodayLocalISO();
    const existing = student.history.find((rec) => rec.date === targetDate);
    const noClassRecord: LessonRecord = {
      id: existing?.id || createId('lesson'),
      date: targetDate,
      attendance: 'no_class',
      songIds: [],
      notes: '',
      nextLessonSongIds: [],
      nextLessonToLearn: [],
      nextLessonNotes: '',
    };
    let nextHistory = existing
      ? student.history.map((rec) => (rec.id === existing.id ? noClassRecord : rec))
      : [noClassRecord, ...student.history];
    if (existing) {
      nextHistory = cleanupLinkedMakeup(nextHistory, existing);
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(`Marcado como sem aula em ${formatDateBR(targetDate)}.`);
  };

  const handleSetCanceledBy = (
    record: LessonRecord,
    canceledBy: LessonCanceledBy,
  ) => {
    const nextHistory = student.history.map((rec) => {
      if (rec.id !== record.id) return rec;
      const updated: LessonRecord = {
        ...rec,
        canceledBy,
      };
      if (canceledBy === 'teacher') {
        updated.makeupEligibility = 'eligible';
        delete updated.makeupReason;
      } else if (rec.canceledBy === 'teacher') {
        delete updated.makeupEligibility;
        delete updated.makeupReason;
        delete updated.makeupCompletedDate;
        delete updated.makeupCompletedTime;
      }
      return updated;
    });
    if (canceledBy === 'student' && record.canceledBy === 'teacher') {
      setIsSchedulingMakeup(false);
    }
    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      canceledBy === 'teacher'
        ? 'Desmarcada pelo professor — aula com reposição garantida.'
        : 'Desmarcada pelo aluno — escolha se terá reposição.',
    );
  };

  const handleSetMissedEligibility = (
    record: LessonRecord,
    eligibility: MakeupEligibility,
  ) => {
    const nextHistory = student.history.map((rec) => {
      if (rec.id !== record.id) return rec;
      const updated: LessonRecord = {
        ...rec,
        canceledBy: rec.canceledBy || 'student',
        makeupEligibility: eligibility,
      };
      if (eligibility === 'ineligible') {
        delete updated.makeupReason;
        delete updated.makeupCompletedDate;
        delete updated.makeupCompletedTime;
      }
      return updated;
    });
    if (eligibility === 'ineligible') {
      setIsSchedulingMakeup(false);
    }
    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      eligibility === 'eligible'
        ? 'Falta marcada com direito a reposição.'
        : 'Falta marcada sem reposição.',
    );
  };

  const handleSetMissedReason = (record: LessonRecord, reason: MakeupReason) => {
    const nextHistory = student.history.map((rec) => {
      if (rec.id !== record.id) return rec;
      const updated: LessonRecord = {
        ...rec,
        canceledBy: rec.canceledBy || 'student',
        makeupEligibility: 'eligible',
      };
      if (rec.makeupReason === reason) {
        delete updated.makeupReason;
      } else {
        updated.makeupReason = reason;
      }
      return updated;
    });
    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleConfirmMakeup = (
    missedRecord: LessonRecord,
    makeupDateISO: string,
    makeupTime: string,
  ) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(makeupDateISO)) {
      onNotify('Escolha uma data válida para a reposição.');
      return;
    }
    const existingOnMakeup = student.history.find(
      (rec) => rec.date === makeupDateISO,
    );
    if (existingOnMakeup && isLessonPresent(existingOnMakeup)) {
      onNotify(
        `Já existe aula registrada em ${formatDateBR(makeupDateISO)}.`,
      );
      return;
    }

    const cleanTime = /^\d{2}:\d{2}$/.test(makeupTime.trim())
      ? makeupTime.trim()
      : student.time || '';

    const makeupRec: LessonRecord = {
      id: existingOnMakeup?.id || createId('lesson'),
      date: makeupDateISO,
      attendance: 'present',
      songIds: [],
      notes: '',
      nextLessonSongIds: [...student.nextLessonSongIds],
      nextLessonToLearn: [...student.nextLessonToLearn],
      nextLessonNotes: student.nextLessonNotes,
      contentPending: true,
      isMakeupForDate: missedRecord.date,
      paymentStatus: 'pending',
    };
    if (cleanTime) {
      makeupRec.time = cleanTime;
    }

    let nextHistory = student.history.map((rec) => {
      if (rec.id === missedRecord.id) {
        const updatedMissed: LessonRecord = {
          ...rec,
          makeupEligibility: 'eligible' as const,
          makeupCompletedDate: makeupDateISO,
        };
        if (cleanTime) {
          updatedMissed.makeupCompletedTime = cleanTime;
        }
        return updatedMissed;
      }
      if (existingOnMakeup && rec.id === existingOnMakeup.id) {
        return makeupRec;
      }
      return rec;
    });
    if (!existingOnMakeup) {
      nextHistory = [makeupRec, ...nextHistory];
    }
    nextHistory.sort((a, b) => b.date.localeCompare(a.date));

    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setIsSchedulingMakeup(false);
    onNotify(
      `Reposição registrada para ${formatDateBR(makeupDateISO)}${
        cleanTime ? ` às ${formatTimeBR(cleanTime)}` : ''
      }!`,
    );
  };

  const handleDeleteLessonRecord = (recordId: string) => {
    const targetRec = student.history.find((rec) => rec.id === recordId);
    let nextHistory = student.history.filter((rec) => rec.id !== recordId);
    if (targetRec) {
      nextHistory = cleanupLinkedMakeup(nextHistory, targetRec);
    }
    onUpdateStudent(
      {
        ...student,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify('Registro de aula removido.');
  };

  const completingEntry = useMemo(
    () => student.songProgress.find((entry) => entry.id === completingEntryId) || null,
    [student.songProgress, completingEntryId],
  );

  const completingSong = completingEntry ? songMap.get(completingEntry.songId) : null;

  const isNextEmpty =
    !student.nextLessonNothingNew &&
    student.nextLessonToLearn.length === 0 &&
    nextSongsFromLibrary.length === 0 &&
    !student.nextLessonNotes.trim();

  const updateProgressList = (
    nextProgress: StudentSongProgress[],
    immediate = true,
  ) => {
    const activeIds = Array.from(
      new Set(
        nextProgress
          .filter((item) => item.status === 'active')
          .map((item) => item.songId),
      ),
    );
    onUpdateStudent(
      {
        ...student,
        songProgress: nextProgress,
        workingSongIds: activeIds,
        updatedAt: new Date().toISOString(),
      },
      immediate,
    );
  };

  const handleRemoveActiveEntry = (entryId: string) => {
    const nextProgress = student.songProgress.filter((item) => item.id !== entryId);
    updateProgressList(nextProgress, true);
  };

  const handleToggleActiveGuitarRole = (entryId: string, role: GuitarRole) => {
    const nextProgress = student.songProgress.map((item) => {
      if (item.id !== entryId) return item;
      const nextItem: StudentSongProgress = { ...item };
      if (item.guitarRole === role) {
        delete nextItem.guitarRole;
      } else {
        nextItem.guitarRole = role;
      }
      return nextItem;
    });
    updateProgressList(nextProgress, true);
  };

  const handleUpdateSongAdaptation = (
    entryId: string,
    patch: { customKey?: string; customCapo?: number | null },
  ) => {
    const nextProgress = student.songProgress.map((item) => {
      if (item.id !== entryId) return item;
      const nextItem: StudentSongProgress = { ...item };
      if ('customKey' in patch) {
        const val = (patch.customKey || '').trim();
        if (val) {
          nextItem.customKey = val;
        } else {
          delete nextItem.customKey;
        }
      }
      if ('customCapo' in patch) {
        if (typeof patch.customCapo === 'number' && patch.customCapo >= 1) {
          nextItem.customCapo = patch.customCapo;
        } else {
          delete nextItem.customCapo;
        }
      }
      return nextItem;
    });
    updateProgressList(nextProgress, true);
  };

  const handleConfirmCompletion = (
    performance: SongPerformance,
    completedAt: string,
  ) => {
    if (!completingEntry) return;
    const nextProgress = student.songProgress.map((item) =>
      item.id === completingEntry.id
        ? {
            ...item,
            status: 'completed' as const,
            performance,
            completedAt: completedAt || getTodayLocalISO(),
          }
        : item,
    );
    updateProgressList(nextProgress, true);
    setCompletingEntryId(null);
    onNotify(`Música concluída com desempenho "${performance}"!`);
  };

  const handleReopenCompletedSong = (entryId: string) => {
    const nextProgress = student.songProgress.map((item) => {
      if (item.id !== entryId) return item;
      const reopened: StudentSongProgress = {
        id: item.id,
        songId: item.songId,
        startedAt: item.startedAt,
        status: 'active',
      };
      if (item.guitarRole) reopened.guitarRole = item.guitarRole;
      if (item.customKey) reopened.customKey = item.customKey;
      if (typeof item.customCapo === 'number') {
        reopened.customCapo = item.customCapo;
      }
      return reopened;
    });
    updateProgressList(nextProgress, true);
    onNotify('Música retomada no conteúdo da aula.');
  };

  const handleToggleNextNothingNew = () => {
    onUpdateStudent(
      {
        ...student,
        nextLessonNothingNew: !student.nextLessonNothingNew,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleAddNextTodo = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = nextSongInput.trim();
    if (!trimmed) return;
    onUpdateStudent(
      {
        ...student,
        nextLessonNothingNew: false,
        nextLessonToLearn: [...student.nextLessonToLearn, trimmed],
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setNextSongInput('');
  };

  const handleRemoveNextTodo = (index: number) => {
    onUpdateStudent(
      {
        ...student,
        nextLessonToLearn: student.nextLessonToLearn.filter((_, idx) => idx !== index),
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleRemoveNextLibrarySong = (songId: string) => {
    const nextRoles = { ...(student.nextLessonSongRoles || {}) };
    delete nextRoles[songId];
    onUpdateStudent(
      {
        ...student,
        nextLessonSongIds: student.nextLessonSongIds.filter((id) => id !== songId),
        nextLessonSongRoles: nextRoles,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleToggleNextLibraryRole = (songId: string, role: GuitarRole) => {
    const nextRoles = { ...(student.nextLessonSongRoles || {}) };
    if (nextRoles[songId] === role) {
      delete nextRoles[songId];
    } else {
      nextRoles[songId] = role;
    }
    onUpdateStudent(
      {
        ...student,
        nextLessonSongRoles: nextRoles,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleAddFutureCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = futureSongInput.trim();
    if (!trimmed) return;
    const current = student.futureSongsCustom || [];
    onUpdateStudent(
      {
        ...student,
        futureSongsCustom: [...current, trimmed],
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setFutureSongInput('');
  };

  const handleRemoveFutureCustom = (index: number) => {
    const current = student.futureSongsCustom || [];
    onUpdateStudent(
      {
        ...student,
        futureSongsCustom: current.filter((_, idx) => idx !== index),
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleRemoveFutureLibrarySong = (songId: string) => {
    onUpdateStudent(
      {
        ...student,
        futureSongIds: (student.futureSongIds || []).filter((id) => id !== songId),
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleStartFutureLibrarySong = (song: Song) => {
    const nextFutureIds = (student.futureSongIds || []).filter((id) => id !== song.id);
    const alreadyActive = student.songProgress.some(
      (entry) => entry.songId === song.id && entry.status === 'active',
    );
    if (alreadyActive) {
      onUpdateStudent(
        {
          ...student,
          futureSongIds: nextFutureIds,
          updatedAt: new Date().toISOString(),
        },
        true,
      );
      onNotify(`"${song.title}" já está no conteúdo da aula.`);
      return;
    }

    const newEntry: StudentSongProgress = {
      id: `prog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      songId: song.id,
      startedAt: getTodayLocalISO(),
      status: 'active',
    };
    const nextProgress = [...student.songProgress, newEntry];
    const activeIds = Array.from(
      new Set(
        nextProgress
          .filter((item) => item.status === 'active')
          .map((item) => item.songId),
      ),
    );
    onUpdateStudent(
      {
        ...student,
        futureSongIds: nextFutureIds,
        songProgress: nextProgress,
        workingSongIds: activeIds,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(`"${song.title}" movida para o conteúdo da aula!`);
  };

  const handleImportSpotifyPlaylist = async (urlOverride?: string) => {
    const rawUrl = (urlOverride ?? studentRef.current.futurePlaylistUrl ?? '').trim();
    if (!isImportableSpotifyUrl(rawUrl)) {
      setSpotifyImportError(
        'Cole um link válido de playlist do Spotify (ex.: https://open.spotify.com/playlist/...).',
      );
      return;
    }

    spotifyAbortRef.current?.abort();
    const controller = new AbortController();
    spotifyAbortRef.current = controller;

    const targetStudentId = studentRef.current.id;
    lastAutoImportedKeyRef.current = getSpotifyImportKey(rawUrl);
    setIsImportingSpotify(true);
    setSpotifyImportError(null);
    setSpotifyImportFeedback(null);

    try {
      const result = await fetchSpotifyTracks(rawUrl, controller.signal);
      if (controller.signal.aborted || studentRef.current.id !== targetStudentId) {
        return;
      }

      const latest = studentRef.current;
      const merged = mergeImportedTracksIntoFuture({
        tracks: result.tracks,
        librarySongs: songsRef.current,
        existingFutureSongIds: latest.futureSongIds || [],
        existingFutureSongsCustom: latest.futureSongsCustom || [],
      });

      if (merged.addedTotalCount > 0) {
        setLastImportUndo({
          studentId: latest.id,
          prevFutureSongIds: [...(latest.futureSongIds || [])],
          prevFutureSongsCustom: [...(latest.futureSongsCustom || [])],
        });

        const nextStudent: Student = {
          ...latest,
          futureSongIds: merged.nextFutureSongIds,
          futureSongsCustom: merged.nextFutureSongsCustom,
          futurePlaylistUrl: rawUrl,
          updatedAt: new Date().toISOString(),
        };
        onUpdateStudent(nextStudent, true);

        const namePrefix = result.playlistName ? `Playlist "${result.playlistName}": ` : '';
        const catalogNote =
          merged.addedLibraryCount > 0
            ? ` (${merged.addedLibraryCount} já no catálogo)`
            : '';
        const skippedNote =
          merged.skippedCount > 0 ? ` • ${merged.skippedCount} já estava(m) na lista` : '';
        const limitNote = result.maybeTruncatedAt100
          ? ' • limite de 100 faixas do preview público'
          : '';
        const msg = `${namePrefix}${merged.addedTotalCount} música(s) adicionada(s)${catalogNote}${skippedNote}${limitNote}.`;
        setSpotifyImportFeedback(msg);
        onNotify(`${merged.addedTotalCount} música(s) importada(s) do Spotify!`);
      } else {
        if (latest.futurePlaylistUrl !== rawUrl) {
          onUpdateStudent(
            {
              ...latest,
              futurePlaylistUrl: rawUrl,
              updatedAt: new Date().toISOString(),
            },
            true,
          );
        }
        const alreadyMsg = `Todas as ${result.tracks.length} música(s) da playlist já estavam no Repertório Futuro.`;
        setSpotifyImportFeedback(alreadyMsg);
        onNotify(alreadyMsg);
      }
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      setSpotifyImportError(
        err instanceof Error ? err.message : 'Erro ao importar playlist do Spotify.',
      );
    } finally {
      if (spotifyAbortRef.current === controller) {
        spotifyAbortRef.current = null;
        setIsImportingSpotify(false);
      }
    }
  };

  useEffect(() => {
    if (!isEditingFuture) return;
    const rawUrl = (student.futurePlaylistUrl || '').trim();
    const key = getSpotifyImportKey(rawUrl);
    if (!key) {
      if (!rawUrl) {
        lastAutoImportedKeyRef.current = '';
      }
      return;
    }
    if (key === lastAutoImportedKeyRef.current) return;

    const timer = window.setTimeout(() => {
      const currentUrl = (studentRef.current.futurePlaylistUrl || '').trim();
      const currentKey = getSpotifyImportKey(currentUrl);
      if (!currentKey || currentKey === lastAutoImportedKeyRef.current) return;
      void handleImportSpotifyPlaylist(currentUrl);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [student.futurePlaylistUrl, isEditingFuture]);

  const handleUndoSpotifyImport = () => {
    if (!lastImportUndo || lastImportUndo.studentId !== student.id) return;
    onUpdateStudent(
      {
        ...student,
        futureSongIds: lastImportUndo.prevFutureSongIds,
        futureSongsCustom: lastImportUndo.prevFutureSongsCustom,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setLastImportUndo(null);
    setSpotifyImportFeedback(null);
    onNotify('Importação da playlist desfeita.');
  };

  const handleClearAllFutureCustom = () => {
    onUpdateStudent(
      {
        ...student,
        futureSongsCustom: [],
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setConfirmClearFutureCustom(false);
    setShowAllEditFutureCustom(false);
    setFutureSearchQuery('');
    onNotify('Músicas anotadas do repertório futuro removidas.');
  };

  return (
    <div className="space-y-4">
      {/* Topo com Voltar / Excluir */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] rounded-2xl bg-white border border-stone-200 hover:bg-stone-50 px-3.5 py-2 text-sm font-semibold text-stone-700 inline-flex items-center gap-2 shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Alunos</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmDelete((prev) => !prev)}
          aria-label="Excluir aluno"
          className="min-h-[40px] w-[40px] rounded-2xl bg-white border border-stone-200 hover:bg-rose-50 hover:border-rose-200 text-stone-500 hover:text-rose-600 flex items-center justify-center shadow-2xs cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {confirmDelete && (
        <div className="rounded-3xl bg-rose-50 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-semibold text-rose-900">
            Tem certeza que deseja excluir <strong>{student.name}</strong>?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl bg-white border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Confirmar exclusão
            </button>
          </div>
        </div>
      )}

      {/* Cabeçalho compacto clicável do Aluno */}
      <button
        type="button"
        onClick={() => setIsProfileOpen(true)}
        className={`w-full text-left bg-white hover:bg-amber-50/40 active:scale-[0.995] transition rounded-3xl border border-stone-200/80 border-l-4 ${primaryStyles.border} px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3 cursor-pointer`}
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-stone-900 leading-snug">
                {student.name}
              </h1>
              {studentAge !== '' && (
                <span className="text-xs font-semibold text-stone-500">
                  • {studentAge} {studentAge === 1 ? 'ano' : 'anos'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {student.lessonTypes.map((type) => {
                const badgeStyles = getInstrumentStyles(type);
                return (
                  <span
                    key={type}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeStyles.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${badgeStyles.dot}`} />
                    {type}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-600">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                {student.dayOfWeek}
              </span>
              <span className="text-stone-300">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {formatTimeBR(student.time)}
              </span>
              <span className="text-stone-300">•</span>
              <span>{student.durationMinutes} min</span>
              {timeWithTeacher && (
                <>
                  <span className="text-stone-300">•</span>
                  <span className="font-bold text-emerald-700">{timeWithTeacher}</span>
                </>
              )}
            </div>
            <span className="text-[11px] font-semibold text-amber-700">
              Ver ficha e repertório
            </span>
          </div>
        </div>

        <ChevronRight className="w-5 h-5 text-stone-400 shrink-0" />
      </button>

      {/* Registrar aula dada / Validar aula */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-sm font-bold text-stone-900">Registrar aula dada</h2>
                {packageProgress.targetLessons !== null && (
                  <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                    {packageProgress.consumedCount}/{packageProgress.targetLessons} {packageProgress.periodLabel}
                  </span>
                )}
                {pendingContentCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {pendingContentCount} sem conteúdo
                  </span>
                )}
                {packageProgress.pendingMakeupCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                    {packageProgress.pendingMakeupCount} repos. pendente
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-500">
                {givenLessonsCount} {givenLessonsCount === 1 ? 'aula dada' : 'aulas dadas'}
                {missedLessonsCount > 0
                  ? ` • ${missedLessonsCount} ${missedLessonsCount === 1 ? 'falta' : 'faltas'}`
                  : ''}
                {packageProgress.ineligibleMissedCount > 0
                  ? ` (${packageProgress.ineligibleMissedCount} sem repos.)`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Data da aula"
              value={lessonDate}
              max={getTodayLocalISO()}
              onChange={(e) => setLessonDate(e.target.value)}
              className="min-h-[36px] rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {lessonDate !== getTodayLocalISO() && (
              <button
                type="button"
                onClick={() => setLessonDate(getTodayLocalISO())}
                className="min-h-[36px] rounded-xl bg-amber-100 hover:bg-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-900 cursor-pointer"
              >
                Hoje
              </button>
            )}
          </div>
        </div>

        {packageProgress.targetLessons !== null && (
          <div className="space-y-1">
            <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (packageProgress.consumedCount /
                        Math.max(1, packageProgress.targetLessons)) *
                        100,
                    ),
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {existingRecordForDate ? (
          existingRecordForDate.attendance === 'no_class' ? (
            <div className="rounded-2xl bg-stone-100 border border-stone-300 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-700">
                  <Minus className="w-4 h-4 text-stone-500" />
                  Sem aula em {formatDateBR(lessonDate)} (feriado / combinado)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRecordLesson(true)}
                  className="min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  Marcar como feita
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLessonRecord(existingRecordForDate.id)}
                  className="min-h-[36px] rounded-xl bg-white border border-stone-200 hover:bg-stone-200/70 text-stone-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Desfazer
                </button>
              </div>
            </div>
          ) : existingRecordForDate.attendance === 'missed' ? (
            <div className="rounded-2xl bg-rose-50/80 border border-rose-200 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-800">
                  <Ban className="w-4 h-4 text-rose-600" />
                  Não fez aula em {formatDateBR(lessonDate)}
                </span>
                {existingRecordForDate.makeupCompletedDate && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      <Check className="w-3 h-3" strokeWidth={2.8} />
                      Reposta em {formatDateBR(existingRecordForDate.makeupCompletedDate)}
                      {existingRecordForDate.makeupCompletedTime
                        ? ` às ${formatTimeBR(existingRecordForDate.makeupCompletedTime)}`
                        : ''}
                    </span>
                    {existingRecordForDate.canceledBy && (
                      <span className="inline-flex items-center rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                        {existingRecordForDate.canceledBy === 'teacher'
                          ? 'Professor'
                          : 'Aluno'}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {!existingRecordForDate.makeupCompletedDate && (() => {
                const canceledBy = existingRecordForDate.canceledBy;
                const eligibility = existingRecordForDate.makeupEligibility;
                return (
                  <div className="rounded-xl bg-white/85 border border-rose-200/80 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold text-stone-700">
                        Desmarcada por:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={canceledBy === 'teacher'}
                          onClick={() =>
                            handleSetCanceledBy(existingRecordForDate, 'teacher')
                          }
                          className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                            canceledBy === 'teacher'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50'
                          }`}
                        >
                          Professor
                        </button>
                        <button
                          type="button"
                          aria-pressed={canceledBy === 'student'}
                          onClick={() =>
                            handleSetCanceledBy(existingRecordForDate, 'student')
                          }
                          className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                            canceledBy === 'student'
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          Aluno
                        </button>
                      </div>
                    </div>

                    {canceledBy === 'teacher' && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-stone-100">
                        <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-900">
                          Com reposição (professor)
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setIsSchedulingMakeup((prev) => !prev);
                            setMakeupDateInput(getTodayLocalISO());
                            setMakeupTimeInput(student.time || '15:00');
                          }}
                          className="min-h-[28px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>
                            {isSchedulingMakeup ? 'Fechar' : 'Marcar reposição'}
                          </span>
                        </button>
                      </div>
                    )}

                    {(canceledBy === 'student' ||
                      (!canceledBy && Boolean(eligibility))) && (
                      <div className="space-y-2 pt-1.5 border-t border-stone-100">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-stone-700">
                            Reposição (regra 24h / doença):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-pressed={eligibility === 'eligible'}
                              onClick={() =>
                                handleSetMissedEligibility(
                                  existingRecordForDate,
                                  'eligible',
                                )
                              }
                              className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                eligibility === 'eligible'
                                  ? 'bg-sky-600 text-white border-sky-600'
                                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-sky-50'
                              }`}
                            >
                              Com reposição
                            </button>
                            <button
                              type="button"
                              aria-pressed={eligibility === 'ineligible'}
                              onClick={() =>
                                handleSetMissedEligibility(
                                  existingRecordForDate,
                                  'ineligible',
                                )
                              }
                              className={`min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                                eligibility === 'ineligible'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-rose-50'
                              }`}
                            >
                              Sem reposição
                            </button>
                          </div>
                        </div>

                        {eligibility === 'eligible' && (
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              {MAKEUP_REASONS.map((reason) => {
                                const active =
                                  existingRecordForDate.makeupReason === reason;
                                return (
                                  <button
                                    key={reason}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                      handleSetMissedReason(
                                        existingRecordForDate,
                                        reason,
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                      active
                                        ? 'bg-sky-100 text-sky-900 border-sky-300'
                                        : 'bg-white text-stone-600 border-stone-200'
                                    }`}
                                  >
                                    {reason}
                                  </button>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setIsSchedulingMakeup((prev) => !prev);
                                setMakeupDateInput(getTodayLocalISO());
                                setMakeupTimeInput(student.time || '15:00');
                              }}
                              className="min-h-[28px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>
                                {isSchedulingMakeup ? 'Fechar' : 'Marcar reposição'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {eligibility === 'eligible' && isSchedulingMakeup && (
                      <div className="space-y-2 pt-1.5 border-t border-stone-100">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Dia
                            </label>
                            <input
                              type="date"
                              aria-label="Data da reposição"
                              value={makeupDateInput}
                              onChange={(e) => setMakeupDateInput(e.target.value)}
                              className="w-full min-h-[34px] rounded-xl border border-stone-200 px-2 py-1 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Horário
                            </label>
                            <input
                              type="time"
                              aria-label="Horário da reposição"
                              value={makeupTimeInput}
                              onChange={(e) => setMakeupTimeInput(e.target.value)}
                              className="w-full min-h-[34px] rounded-xl border border-stone-200 px-2 py-1 text-xs font-semibold"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleConfirmMakeup(
                              existingRecordForDate,
                              makeupDateInput,
                              makeupTimeInput,
                            )
                          }
                          className="w-full min-h-[34px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-bold cursor-pointer"
                        >
                          Confirmar reposição
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRecordLesson(true)}
                  className="min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  Marcar como feita
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLessonRecord(existingRecordForDate.id)}
                  className="min-h-[36px] rounded-xl bg-white border border-stone-200 hover:bg-rose-100 text-stone-700 hover:text-rose-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Desfazer
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Aula dada registrada em {formatDateBR(lessonDate)}
                  </span>
                  {existingRecordForDate.isMakeupForDate && (
                    <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                      Reposição de {formatDayMonthBR(existingRecordForDate.isMakeupForDate)}
                    </span>
                  )}
                  {existingRecordForDate.contentPending && (
                    <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      Conteúdo pendente
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {existingRecordForDate.contentPending && (
                  <button
                    type="button"
                    onClick={() => setIsEditingContent(true)}
                    className="min-h-[36px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Colocar conteúdo agora
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRecordLesson(false)}
                  className="min-h-[36px] rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100/70 text-emerald-900 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Atualizar conteúdo
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLessonRecord(existingRecordForDate.id)}
                  className="min-h-[36px] rounded-xl bg-white border border-stone-200 hover:bg-rose-50 hover:border-rose-200 text-stone-600 hover:text-rose-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Desfazer
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] text-stone-500">
              Ainda não registrada em <strong>{formatDateBR(lessonDate)}</strong> — só conta como aula dada ao validar abaixo.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRecordLesson(false)}
                className="min-h-[42px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Validar aula (com conteúdo)</span>
              </button>
              <button
                type="button"
                onClick={() => handleRecordLesson(true)}
                className="min-h-[42px] rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold px-3.5 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Aula dada (conteúdo depois)</span>
              </button>
              <button
                type="button"
                onClick={handleMarkMissedLesson}
                className="min-h-[42px] rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold px-3.5 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Não fez aula</span>
              </button>
              <button
                type="button"
                onClick={handleMarkNoClassLesson}
                className="min-h-[42px] rounded-2xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-700 text-xs font-bold px-3.5 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4 text-stone-500 shrink-0" />
                <span>Sem aula</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Conteúdo da aula */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-stone-900">Conteúdo da aula</h2>
              <p className="text-xs text-stone-500 truncate">
                Músicas e anotações atuais do aluno
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditingContent && (
              <button
                type="button"
                aria-expanded={showLessonSummary}
                onClick={() => setShowLessonSummary((prev) => !prev)}
                className={`min-h-[38px] rounded-2xl px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                  showLessonSummary
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Resumo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsEditingContent((prev) => !prev);
                setShowLessonSummary(false);
              }}
              className={`min-h-[38px] rounded-2xl px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                isEditingContent
                  ? 'bg-stone-900 text-white hover:bg-stone-800'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80'
              }`}
            >
              {isEditingContent ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Concluir</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                  <span>Editar</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showLessonSummary && !isEditingContent && (
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-emerald-900">
                Resumo da aula para enviar ao aluno/pais
              </p>
              <button
                type="button"
                onClick={() => setShowLessonSummary(false)}
                className="text-[11px] font-bold text-stone-500 hover:text-stone-800 cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-stone-700 bg-white/90 border border-emerald-200/70 rounded-xl p-2.5 leading-relaxed">
              {lessonSummaryText}
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildWhatsAppUrl(student.whatsapp, lessonSummaryText)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Enviar no WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="min-h-[38px] rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-amber-600" />
                <span>Copiar</span>
              </button>
            </div>
          </div>
        )}

        {isEditingContent && (
          <button
            type="button"
            onClick={() => onOpenSongPicker('working')}
            className="w-full min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-4 py-2.5 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Selecionar música</span>
          </button>
        )}

        {activeProgress.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-4 text-center">
            <p className="text-sm text-stone-500">
              Nenhuma música em andamento no momento.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeProgress.map((entry) => {
              const song = songMap.get(entry.songId);
              if (!song) return null;
              const effectiveKey = entry.customKey || song.musicalKey || '';
              const isCustomKey = Boolean(
                entry.customKey && entry.customKey !== song.musicalKey,
              );
              const effectiveCapo =
                typeof entry.customCapo === 'number'
                  ? entry.customCapo
                  : song.capo;
              const capoLabel = formatCapoLabel(effectiveCapo);
              const refUrl = normalizeExternalUrl(song.referenceUrl);

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50/60 px-3.5 py-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-sm text-stone-900">
                          {formatSongLabel(song)}
                        </p>
                        {entry.guitarRole && (
                          <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                            {entry.guitarRole}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getSongLevelStyles(song.level)}`}
                        >
                          {song.level}
                        </span>
                        {song.strumming && (
                          <span className="inline-flex items-center rounded-md bg-white border border-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                            Batida: {song.strumming}
                          </span>
                        )}
                        {formatChordCountLabel(song.chordCount) && (
                          <span className="inline-flex items-center rounded-md bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            {formatChordCountLabel(song.chordCount)}
                          </span>
                        )}
                        {song.hasBarre && (
                          <span className="inline-flex items-center rounded-md bg-orange-100 border border-orange-200 px-2 py-0.5 text-[11px] font-bold text-orange-900">
                            Pestana
                          </span>
                        )}
                        {effectiveKey && (
                          <span className="inline-flex items-center rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                            Tom: {effectiveKey}
                            {isCustomKey ? ' (adapt.)' : ''}
                          </span>
                        )}
                        {capoLabel && (
                          <span className="inline-flex items-center rounded-md bg-violet-50 border border-violet-200 px-2 py-0.5 text-[11px] font-bold text-violet-800">
                            {capoLabel}
                          </span>
                        )}
                        {refUrl && (
                          <a
                            href={refUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 hover:bg-indigo-100/70 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800 transition"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Cifra / Vídeo</span>
                          </a>
                        )}
                        <span className="inline-flex items-center rounded-md bg-stone-200/70 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                          Início: {formatDateBR(entry.startedAt)} ({formatWeeksLabel(entry.startedAt)})
                        </span>
                      </div>

                      {song.chords && (
                        <p className="mt-1 text-[11px] text-stone-500">
                          Acordes: {song.chords}
                        </p>
                      )}
                    </div>

                    {isEditingContent ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveActiveEntry(entry.id)}
                        aria-label={`Remover ${song.title}`}
                        className="w-8 h-8 rounded-full hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCompletingEntryId(entry.id)}
                        className="min-h-[36px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Concluir</span>
                      </button>
                    )}
                  </div>

                  {isEditingContent && hasGuitar && (
                    <div className="pt-1.5 border-t border-stone-200/70 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-indigo-800">
                        Opção na guitarra:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {GUITAR_ROLES.map((role) => {
                          const selected = entry.guitarRole === role;
                          return (
                            <button
                              key={role}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleToggleActiveGuitarRole(entry.id, role)}
                              className={`min-h-[30px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                selected
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                              }`}
                            >
                              {role}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isEditingContent && (
                    <div className="pt-1.5 border-t border-stone-200/70 grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                          Tom p/ aluno
                        </label>
                        <select
                          value={entry.customKey || ''}
                          onChange={(e) =>
                            handleUpdateSongAdaptation(entry.id, {
                              customKey: e.target.value,
                            })
                          }
                          className="w-full min-h-[32px] rounded-xl border border-stone-200 bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="">
                            {song.musicalKey ? `Padrão (${song.musicalKey})` : 'Padrão'}
                          </option>
                          {MUSICAL_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                          Capo p/ aluno
                        </label>
                        <select
                          value={entry.customCapo ?? ''}
                          onChange={(e) =>
                            handleUpdateSongAdaptation(entry.id, {
                              customCapo: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          className="w-full min-h-[32px] rounded-xl border border-stone-200 bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="">
                            {song.capo ? `Padrão (${song.capo}ª)` : 'Sem capo'}
                          </option>
                          {CAPO_OPTIONS.map((fret) => (
                            <option key={fret} value={fret}>
                              {fret}ª casa
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {isEditingContent ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                Anotações do conteúdo / evolução
              </label>
              <textarea
                rows={3}
                value={student.lessonNotes}
                onChange={(e) =>
                  onUpdateStudent(
                    {
                      ...student,
                      lessonNotes: e.target.value,
                      updatedAt: new Date().toISOString(),
                    },
                    false,
                  )
                }
                placeholder="Ex: Treinou troca de acordes G -> Em, batida pop rock, postura da mão esquerda..."
                className="w-full rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  handleRecordLesson(false);
                  setIsEditingContent(false);
                }}
                className="flex-1 min-h-[42px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 px-4 cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>
                  Salvar e validar aula (
                  {lessonDate === getTodayLocalISO() ? 'hoje' : formatDateBR(lessonDate)})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingContent(false)}
                className="min-h-[42px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold px-4 cursor-pointer"
              >
                Apenas fechar
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-stone-50/80 border border-stone-200/60 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1">
              Anotações
            </p>
            {student.lessonNotes.trim() ? (
              <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                {student.lessonNotes}
              </p>
            ) : (
              <p className="text-xs text-stone-400">Nenhuma anotação registrada.</p>
            )}
          </div>
        )}
      </section>

      {/* Próxima aula */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <ListMusic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-stone-900">Próxima aula</h2>
              <p className="text-xs text-stone-500 truncate">
                O que tirar e trazer para o próximo encontro
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingNext((prev) => !prev)}
            className={`min-h-[38px] rounded-2xl px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
              isEditingNext
                ? 'bg-stone-900 text-white hover:bg-stone-800'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80'
            }`}
          >
            {isEditingNext ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Concluir</span>
              </>
            ) : isNextEmpty ? (
              <>
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                <span>Adicionar</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Editar</span>
              </>
            )}
          </button>
        </div>

        {!isEditingNext ? (
          <div className="space-y-2.5">
            {student.nextLessonNothingNew ? (
              <div className="rounded-2xl bg-stone-100 border border-stone-200 px-4 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-stone-800 text-white flex items-center justify-center shrink-0">
                  <Ban className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">Não trazer nada novo</p>
                  <p className="text-xs text-stone-500">
                    Continuar trabalhando o conteúdo atual na próxima aula
                  </p>
                </div>
              </div>
            ) : (
              <>
                {student.nextLessonToLearn.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Tirar para trazer
                    </p>
                    {student.nextLessonToLearn.map((item, idx) => (
                      <div
                        key={`${item}-${idx}`}
                        className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-800"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                )}

                {nextSongsFromLibrary.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Do repertório
                    </p>
                    {nextSongsFromLibrary.map((song) => {
                      const role = student.nextLessonSongRoles?.[song.id];
                      const capoLabel = formatCapoLabel(song.capo);
                      const refUrl = normalizeExternalUrl(song.referenceUrl);
                      return (
                        <div
                          key={song.id}
                          className="rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-stone-900">
                                {formatSongLabel(song)}
                              </p>
                              {role && (
                                <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                                  {role}
                                </span>
                              )}
                            </div>
                            {refUrl && (
                              <a
                                href={refUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Cifra / Vídeo</span>
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {[
                              song.instruments.join(' / '),
                              song.level,
                              song.strumming ? `Batida: ${song.strumming}` : '',
                              formatChordCountLabel(song.chordCount),
                              song.hasBarre ? 'Pestana' : '',
                              song.musicalKey ? `Tom: ${song.musicalKey}` : '',
                              capoLabel,
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {student.nextLessonNotes.trim() ? (
              <div className="rounded-2xl bg-stone-50/80 border border-stone-200/60 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1">
                  Lembretes
                </p>
                <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                  {student.nextLessonNotes}
                </p>
              </div>
            ) : (
              !student.nextLessonNothingNew &&
              student.nextLessonToLearn.length === 0 &&
              nextSongsFromLibrary.length === 0 && (
                <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-4 text-center">
                  <p className="text-sm text-stone-500">
                    Nada planejado para a próxima aula.
                  </p>
                </div>
              )
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Opção: Não trazer nada novo */}
            <button
              type="button"
              aria-pressed={student.nextLessonNothingNew}
              onClick={handleToggleNextNothingNew}
              className={`w-full min-h-[48px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                student.nextLessonNothingNew
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Ban
                  className={`w-4 h-4 shrink-0 ${
                    student.nextLessonNothingNew ? 'text-amber-400' : 'text-stone-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold">Não trazer nada novo</p>
                  <p
                    className={`text-[11px] ${
                      student.nextLessonNothingNew ? 'text-stone-300' : 'text-stone-500'
                    }`}
                  >
                    Continuar com o mesmo conteúdo atual
                  </p>
                </div>
              </div>
              <div
                className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                  student.nextLessonNothingNew
                    ? 'bg-amber-500 border-amber-500 text-stone-950'
                    : 'bg-white border-stone-300 text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={3} />
              </div>
            </button>

            {!student.nextLessonNothingNew && (
              <>
                <div className="flex flex-col sm:flex-row gap-2">
                  <form onSubmit={handleAddNextTodo} className="flex-1 flex gap-2">
                    <input
                      type="text"
                      value={nextSongInput}
                      onChange={(e) => setNextSongInput(e.target.value)}
                      placeholder="Música para tirar e trazer..."
                      className="flex-1 min-h-[44px] rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <button
                      type="submit"
                      aria-label="Adicionar música para tirar"
                      className="min-h-[44px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm px-3.5 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => onOpenSongPicker('next')}
                    className="min-h-[44px] rounded-2xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold text-xs px-3.5 py-2 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-600" />
                    <span>Escolher do repertório</span>
                  </button>
                </div>

                {student.nextLessonToLearn.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Tirar para trazer
                    </p>
                    {student.nextLessonToLearn.map((item, idx) => (
                      <div
                        key={`${item}-${idx}`}
                        className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-sm font-semibold text-stone-800">{item}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onQuickCreateSongFromTodo(item, idx)}
                            className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-100/70 text-[11px] font-semibold text-indigo-700 cursor-pointer"
                          >
                            Cadastrar em Músicas
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveNextTodo(idx)}
                            aria-label={`Remover ${item}`}
                            className="w-7 h-7 rounded-full hover:bg-rose-100 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {nextSongsFromLibrary.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Do repertório para a próxima aula
                    </p>
                    {nextSongsFromLibrary.map((song) => {
                      const role = student.nextLessonSongRoles?.[song.id];
                      return (
                        <div
                          key={song.id}
                          className="rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-bold text-stone-900 truncate">
                                  {formatSongLabel(song)}
                                </p>
                                {role && (
                                  <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                                    {role}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-stone-500">
                                {[
                                  song.instruments.join(' / '),
                                  song.level,
                                  song.strumming ? `Batida: ${song.strumming}` : '',
                                  formatChordCountLabel(song.chordCount),
                                  song.hasBarre ? 'Pestana' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveNextLibrarySong(song.id)}
                              aria-label={`Remover ${song.title}`}
                              className="w-8 h-8 rounded-full hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {hasGuitar && (
                            <div className="pt-1.5 border-t border-stone-200/70 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-indigo-800">
                                Opção na guitarra:
                              </span>
                              <div className="flex items-center gap-1.5">
                                {GUITAR_ROLES.map((opt) => {
                                  const selected = role === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={selected}
                                      onClick={() => handleToggleNextLibraryRole(song.id, opt)}
                                      className={`min-h-[30px] px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                        selected
                                          ? 'bg-indigo-600 text-white border-indigo-600'
                                          : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                Lembretes para a próxima aula
              </label>
              <textarea
                rows={2}
                value={student.nextLessonNotes}
                onChange={(e) =>
                  onUpdateStudent(
                    {
                      ...student,
                      nextLessonNotes: e.target.value,
                      updatedAt: new Date().toISOString(),
                    },
                    false,
                  )
                }
                placeholder="Ex: Imprimir cifra simplificada, levar palheta nova..."
                className="w-full rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsEditingNext(false)}
              className="w-full min-h-[42px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer"
            >
              Concluir edição
            </button>
          </div>
        )}
      </section>

      {/* Repertório Futuro */}
      <section className="bg-white rounded-3xl border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-stone-900">
                Repertório Futuro
              </h2>
              <p className="text-xs text-stone-500">
                {isFutureEmpty
                  ? 'Músicas e playlist que o aluno tem interesse em aprender'
                  : futureCount === 0 && futurePlaylistHref
                    ? 'Playlist vinculada na lista de desejos'
                    : `${futureCount} música(s) na lista de desejos${futurePlaylistHref ? ' • Playlist' : ''}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingFuture((prev) => !prev)}
            className={`min-h-[34px] rounded-xl px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer transition ${
              isEditingFuture
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
            }`}
          >
            {isEditingFuture ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Fechar</span>
              </>
            ) : (
              <>
                {isFutureEmpty ? <Plus className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{isFutureEmpty ? 'Adicionar' : 'Editar'}</span>
              </>
            )}
          </button>
        </div>

        {!isEditingFuture ? (
          isFutureEmpty ? (
            <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 px-3.5 py-3.5 text-center">
              <p className="text-xs text-stone-500">
                Nenhuma música no repertório futuro. Toque em <strong>Adicionar</strong> para anotar os pedidos do aluno ou importar uma playlist do Spotify.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {futurePlaylistHref && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={futurePlaylistHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex-1 min-w-0 rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                        playlistPlatform.isSpotify
                          ? 'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-200 text-emerald-900'
                          : 'bg-violet-50/60 hover:bg-violet-100/70 border-violet-200 text-violet-900'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Link2
                          className={`w-4 h-4 shrink-0 ${
                            playlistPlatform.isSpotify ? 'text-emerald-600' : 'text-violet-600'
                          }`}
                        />
                        <span className="text-xs sm:text-sm font-bold truncate">
                          {playlistPlatform.label}
                        </span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </a>

                    {isSpotifyLink && (
                      <button
                        type="button"
                        onClick={() => void handleImportSpotifyPlaylist()}
                        disabled={isImportingSpotify}
                        aria-label="Importar músicas da playlist do Spotify"
                        className="min-h-[42px] rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 disabled:opacity-60 text-emerald-800 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                      >
                        {isImportingSpotify ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>{isImportingSpotify ? 'Buscando...' : 'Sincronizar'}</span>
                      </button>
                    )}
                  </div>

                  {spotifyImportFeedback && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                      <span className="min-w-0 flex-1 break-words">
                        {spotifyImportFeedback}
                      </span>
                      {lastImportUndo?.studentId === student.id && (
                        <button
                          type="button"
                          onClick={handleUndoSpotifyImport}
                          className="font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                        >
                          Desfazer
                        </button>
                      )}
                    </div>
                  )}

                  {spotifyImportError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2 text-xs text-rose-800">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                      <span className="min-w-0 flex-1 break-words">{spotifyImportError}</span>
                    </div>
                  )}
                </div>
              )}

              {visibleLibraryFuture.map((song) => (
                <div
                  key={song.id}
                  className="rounded-2xl border border-violet-200/70 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-stone-900 break-words">
                      {formatSongLabel(song)}
                    </p>
                    <p className="text-xs text-stone-500">
                      {[
                        song.instruments.join(' / '),
                        song.level,
                        song.strumming ? `Batida: ${song.strumming}` : '',
                        formatChordCountLabel(song.chordCount),
                        song.hasBarre ? 'Pestana' : '',
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartFutureLibrarySong(song)}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl bg-white border border-violet-200 hover:bg-violet-100/70 text-[11px] font-bold text-violet-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Iniciar</span>
                  </button>
                </div>
              ))}

              {visibleCustomFuture.map(({ item, originalIndex }) => (
                <div
                  key={`${item}-${originalIndex}`}
                  className="rounded-2xl border border-violet-200/70 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="min-w-0 flex-1 text-sm font-semibold text-stone-800 break-words">
                    {item}
                  </span>
                  <button
                    type="button"
                    onClick={() => onQuickStartCustomFutureSong(item, originalIndex)}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl bg-white border border-violet-200 hover:bg-violet-100/70 text-[11px] font-bold text-violet-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Iniciar</span>
                  </button>
                </div>
              ))}

              {futureCount > FUTURE_PREVIEW_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllFutureSongs((prev) => !prev)}
                  className="w-full min-h-[38px] rounded-2xl border border-violet-200/80 bg-violet-50/40 hover:bg-violet-100/70 text-violet-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  {showAllFutureSongs ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      <span>Mostrar menos</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      <span>Ver todas as {futureCount} músicas</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row gap-2">
              <form onSubmit={handleAddFutureCustom} className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={futureSongInput}
                  onChange={(e) => setFutureSongInput(e.target.value)}
                  placeholder="Música que o aluno quer aprender..."
                  className="flex-1 min-h-[44px] rounded-2xl border border-stone-200 bg-stone-50 focus:bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  aria-label="Adicionar ao repertório futuro"
                  className="min-h-[44px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm px-3.5 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>

              <button
                type="button"
                onClick={() => onOpenSongPicker('future')}
                className="min-h-[44px] rounded-2xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold text-xs px-3.5 py-2 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-violet-600" />
                <span>Escolher do repertório</span>
              </button>
            </div>

            {/* Link de playlist (Spotify, YouTube Music, etc.) */}
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-700">
                  <Link2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Link da playlist (Spotify, YouTube, etc.)</span>
                </label>
                {futurePlaylistHref && (
                  <a
                    href={futurePlaylistHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline shrink-0"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Abrir</span>
                  </a>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="url"
                  value={student.futurePlaylistUrl || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val.trim()) {
                      lastAutoImportedKeyRef.current = '';
                      setSpotifyImportError(null);
                      setSpotifyImportFeedback(null);
                    }
                    const nextStudent = {
                      ...student,
                      updatedAt: new Date().toISOString(),
                    };
                    if (val.trim()) {
                      nextStudent.futurePlaylistUrl = val;
                    } else {
                      delete nextStudent.futurePlaylistUrl;
                    }
                    onUpdateStudent(nextStudent, false);
                  }}
                  placeholder="https://open.spotify.com/playlist/..."
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                {Boolean(student.futurePlaylistUrl) && (
                  <button
                    type="button"
                    aria-label="Limpar link da playlist"
                    onClick={() => {
                      spotifyAbortRef.current?.abort();
                      spotifyAbortRef.current = null;
                      lastAutoImportedKeyRef.current = '';
                      setIsImportingSpotify(false);
                      setSpotifyImportFeedback(null);
                      setSpotifyImportError(null);
                      setLastImportUndo(null);
                      const nextStudent = {
                        ...student,
                        updatedAt: new Date().toISOString(),
                      };
                      delete nextStudent.futurePlaylistUrl;
                      onUpdateStudent(nextStudent, true);
                    }}
                    className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!isSpotifyLink && (
                <p className="text-[11px] text-stone-500">
                  Cole um link público do Spotify para importar as músicas automaticamente.
                </p>
              )}

              {isSpotifyLink && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isImportingSpotify}
                    onClick={() => void handleImportSpotifyPlaylist()}
                    className="flex-1 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-75 text-white text-xs font-bold px-3 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    {isImportingSpotify ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Buscando músicas do Spotify...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Importar músicas do Spotify</span>
                      </>
                    )}
                  </button>

                  {isImportingSpotify && (
                    <button
                      type="button"
                      onClick={() => spotifyAbortRef.current?.abort()}
                      className="min-h-[38px] rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold px-3 py-2 shrink-0 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              )}

              {spotifyImportFeedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                  <span className="min-w-0 flex-1 break-words">{spotifyImportFeedback}</span>
                  {lastImportUndo?.studentId === student.id && (
                    <button
                      type="button"
                      onClick={handleUndoSpotifyImport}
                      className="font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Desfazer
                    </button>
                  )}
                </div>
              )}

              {spotifyImportError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span className="min-w-0 flex-1 break-words">{spotifyImportError}</span>
                </div>
              )}
            </div>

            {futureCount > 10 && (
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={futureSearchQuery}
                  onChange={(e) => setFutureSearchQuery(e.target.value)}
                  placeholder="Filtrar músicas do repertório futuro..."
                  className="w-full min-h-[38px] rounded-xl border border-stone-200 bg-stone-50 focus:bg-white pl-9 pr-8 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                {futureSearchQuery && (
                  <button
                    type="button"
                    aria-label="Limpar filtro do repertório futuro"
                    onClick={() => setFutureSearchQuery('')}
                    className="w-7 h-7 rounded-full hover:bg-stone-200 text-stone-400 hover:text-stone-700 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {filteredLibraryFuture.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Do catálogo de músicas ({filteredLibraryFuture.length})
                </p>
                {filteredLibraryFuture.map((song) => (
                  <div
                    key={song.id}
                    className="rounded-2xl border border-violet-200/70 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-stone-900 break-words">
                        {formatSongLabel(song)}
                      </p>
                      <p className="text-xs text-stone-500">
                        {song.instruments.join(' / ')} • {song.level}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartFutureLibrarySong(song)}
                        className="px-2.5 py-1 rounded-xl bg-white border border-violet-200 hover:bg-violet-100/70 text-[11px] font-semibold text-violet-800 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>Iniciar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFutureLibrarySong(song.id)}
                        aria-label={`Remover ${song.title}`}
                        className="w-7 h-7 rounded-full hover:bg-rose-100 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(student.futureSongsCustom || []).length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    Anotadas manualmente ({(student.futureSongsCustom || []).length})
                  </p>
                  {(student.futureSongsCustom || []).length > 1 &&
                    (!confirmClearFutureCustom ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearFutureCustom(true)}
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Limpar todas
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-rose-700">
                          Remover todas?
                        </span>
                        <button
                          type="button"
                          onClick={handleClearAllFutureCustom}
                          className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearFutureCustom(false)}
                          className="px-2 py-0.5 rounded-lg border border-stone-200 bg-white text-stone-600 text-[11px] font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ))}
                </div>

                {filteredCustomFuture.length === 0 && normalizedFutureQuery ? (
                  <p className="text-xs text-stone-500 text-center py-2">
                    Nenhuma música encontrada para "{futureSearchQuery.trim()}".
                  </p>
                ) : (
                  displayedEditCustomFuture.map(({ item, originalIndex }) => (
                    <div
                      key={`${item}-${originalIndex}`}
                      className="rounded-2xl border border-violet-200/70 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="min-w-0 flex-1 text-sm font-semibold text-stone-800 break-words">
                        {item}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onQuickStartCustomFutureSong(item, originalIndex)}
                          className="px-2.5 py-1 rounded-xl bg-white border border-violet-200 hover:bg-violet-100/70 text-[11px] font-semibold text-violet-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>Iniciar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFutureCustom(originalIndex)}
                          aria-label={`Remover ${item}`}
                          className="w-7 h-7 rounded-full hover:bg-rose-100 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}

                {!normalizedFutureQuery &&
                  filteredCustomFuture.length > FUTURE_EDIT_CUSTOM_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setShowAllEditFutureCustom((prev) => !prev)}
                      className="w-full min-h-[36px] rounded-xl border border-violet-200/80 bg-violet-50/40 hover:bg-violet-100/70 text-violet-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      {showAllEditFutureCustom ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Mostrar menos</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>Mostrar todas as {filteredCustomFuture.length} anotadas</span>
                        </>
                      )}
                    </button>
                  )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsEditingFuture(false)}
              className="w-full min-h-[42px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer"
            >
              Concluir edição
            </button>
          </div>
        )}
      </section>

      {/* Músicas concluídas */}
      {completedProgress.length > 0 && (
        <section className="bg-white rounded-3xl border border-stone-200/80 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Músicas concluídas ({completedProgress.length})
              </h2>
              <p className="text-xs text-stone-500">
                Toque no desempenho para ajustar ou retomar a música
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {completedProgress.map((entry) => {
              const song = songMap.get(entry.songId);
              if (!song) return null;
              const perf = entry.performance || 'Satisfatória';
              const perfStyles = getPerformanceStyles(perf);

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-sm text-stone-900">
                        {formatSongLabel(song)}
                      </p>
                      {entry.guitarRole && (
                        <span className="inline-flex items-center rounded-md bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                          {entry.guitarRole}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-stone-500">
                      Início: {formatDateBR(entry.startedAt)}
                      {entry.completedAt ? ` • Concluída: ${formatDateBR(entry.completedAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCompletingEntryId(entry.id)}
                      className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-bold cursor-pointer ${perfStyles.badge}`}
                    >
                      {perf}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReopenCompletedSong(entry.id)}
                      title="Retomar para Conteúdo da aula"
                      aria-label={`Retomar ${song.title}`}
                      className="w-8 h-8 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Histórico de aulas */}
      {student.history.length > 0 && (
        <section className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-stone-50/60 transition cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2">
              <History className="w-5 h-5 text-amber-600" />
              <span className="font-bold text-sm text-stone-900">
                Histórico de aulas ({student.history.length})
              </span>
              {pendingContentCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {pendingContentCount} conteúdo pendente
                </span>
              )}
            </div>
            {historyOpen ? (
              <ChevronUp className="w-5 h-5 text-stone-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-stone-400" />
            )}
          </button>

          {historyOpen && (
            <div className="px-5 pb-5 space-y-3 border-t border-stone-100 pt-3">
              {student.history.map((record) => {
                const recordSongs = record.songIds
                  .map((id) => songMap.get(id))
                  .filter((s): s is Song => Boolean(s));

                return (
                  <div
                    key={record.id}
                    className="rounded-2xl bg-stone-50 border border-stone-200/70 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-extrabold text-amber-700">
                          {formatDateBR(record.date)}
                        </p>
                        {record.attendance === 'no_class' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 border border-stone-300 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                            <Minus className="w-2.5 h-2.5" />
                            Sem aula
                          </span>
                        ) : record.attendance === 'missed' ? (
                          <>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                record.canceledBy === 'teacher'
                                  ? 'bg-amber-100 border-amber-200 text-amber-900'
                                  : 'bg-rose-100 border-rose-200 text-rose-800'
                              }`}
                            >
                              {record.canceledBy === 'teacher'
                                ? 'Desmarcada (Professor)'
                                : record.canceledBy === 'student'
                                  ? 'Desmarcada (Aluno)'
                                  : 'Não fez aula'}
                            </span>
                            {record.makeupCompletedDate ? (
                              <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Reposta em {formatDayMonthBR(record.makeupCompletedDate)}
                                {record.makeupCompletedTime
                                  ? ` às ${formatTimeBR(record.makeupCompletedTime)}`
                                  : ''}
                              </span>
                            ) : record.makeupEligibility === 'eligible' ? (
                              <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                Com reposição
                                {record.makeupReason ? ` (${record.makeupReason})` : ''}
                              </span>
                            ) : record.makeupEligibility === 'ineligible' ? (
                              <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                                Sem reposição
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {record.isMakeupForDate && (
                              <span className="inline-flex items-center rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                Reposição de {formatDayMonthBR(record.isMakeupForDate)}
                                {record.time ? ` • ${formatTimeBR(record.time)}` : ''}
                              </span>
                            )}
                            {record.contentPending && (
                              <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                Conteúdo pendente
                              </span>
                            )}
                            {student.billing?.plan === 'Aula Individual' && (
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  record.paymentStatus === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {record.paymentStatus === 'paid'
                                  ? `Pago${record.paidAt ? ` em ${formatDateBR(record.paidAt)}` : ''}`
                                  : 'Pagamento pendente'}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isLessonPresent(record) && record.contentPending && (
                          <button
                            type="button"
                            onClick={() => {
                              setLessonDate(record.date);
                              setIsEditingContent(true);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-[11px] font-bold text-amber-900 cursor-pointer"
                          >
                            Colocar conteúdo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteLessonRecord(record.id)}
                          aria-label={`Excluir registro de ${formatDateBR(record.date)}`}
                          className="w-7 h-7 rounded-full hover:bg-rose-100 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {recordSongs.length > 0 && (
                      <p className="text-xs text-stone-700">
                        <strong>Músicas:</strong>{' '}
                        {recordSongs.map((s) => formatSongLabel(s)).join(', ')}
                      </p>
                    )}
                    {record.notes && (
                      <p className="text-xs text-stone-600 whitespace-pre-line">{record.notes}</p>
                    )}
                    {record.nextLessonToLearn.length > 0 && (
                      <p className="text-xs text-indigo-700">
                        <strong>Próxima aula:</strong> {record.nextLessonToLearn.join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal de ficha e repertório do aluno */}
      <StudentProfileModal
        isOpen={isProfileOpen}
        student={student}
        songs={songs}
        onClose={() => setIsProfileOpen(false)}
        onEditStudent={() => {
          setIsProfileOpen(false);
          onEdit();
        }}
        onCompleteSong={(entryId) => setCompletingEntryId(entryId)}
        onReopenSong={handleReopenCompletedSong}
      />

      {/* Modal de conclusão / desempenho */}
      {completingEntry && completingSong && (
        <CompleteSongModal
          isOpen={Boolean(completingEntry)}
          songLabel={formatSongLabel(completingSong)}
          startedAt={completingEntry.startedAt}
          guitarRole={completingEntry.guitarRole}
          initialPerformance={completingEntry.performance}
          initialCompletedAt={completingEntry.completedAt}
          isEditing={completingEntry.status === 'completed'}
          onClose={() => setCompletingEntryId(null)}
          onConfirm={handleConfirmCompletion}
        />
      )}
    </div>
  );
}

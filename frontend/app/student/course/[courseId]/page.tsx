"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  ChevronDown,
  ChevronUp,
  Maximize,
  Pause,
  Play,
  Settings as SettingsIcon,
  Shield,
  Square,
  Video,
  Volume2,
} from "lucide-react";
import { apiFetch, BACKEND_URL } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import { Button } from "../../../ui/button";
import { CameraPermissionModal, PermissionSettings } from "../../CameraPermissionModal";
import { DemographicResearchCard } from "../../DemographicResearchCard";
import { PdfCanvasViewer } from "../../PdfCanvasViewer";
import { OcularCalibrationScreen } from "./OcularCalibrationScreen";
import { readCourseProgress, restoreCourseProgress, type CourseProgress } from "./study-progress";
import { getConsentStatus, recordConsent, revokeCaptureConsent, type ConsentStatus } from "../../../lib/consent";
import { BoundedCaptureQueue } from "../../../lib/bounded-capture-queue.mjs";
import {
  BROWSER_EXTRACTOR_ENABLED,
  BOUNDED_CAPTURE_QUEUE_ENABLED,
  CAPTURE_DEADLINE_MS,
  ADAPTIVE_SCHEDULER_ENABLED,
  EDGE_FIXED_PROFILE,
  EDGE_PROFILES_ENABLED,
  EDGE_SHADOW_REPORTING_ENABLED,
  DEVICE_BUDGET_TELEMETRY_ENABLED,
  NORMALIZED_FEATURES_V1_ENABLED,
  QUALITY_GATE_V1_ENABLED,
} from "../../../lib/capture-features";
import { BrowserFeatureExtractor } from "../../../lib/browser-feature-extractor.mjs";
import { buildNormalizedEvent } from "../../../lib/feature-normalization.mjs";
import type { AttentionEventV2 } from "../../../lib/event-contract.mjs";
import { evaluateFrame, evaluateWindow } from "../../../lib/quality-gate.mjs";
import { constraintsForProfile, EDGE_PROFILES, EdgeProfileController } from "../../../lib/edge-profiles.mjs";
import type { EdgeProfileName } from "../../../lib/edge-profiles.mjs";
import { DeviceBudgetCollector } from "../../../lib/device-budget-telemetry.mjs";
import { AdaptiveScheduler } from "../../../lib/adaptive-scheduler.mjs";
import {
  OCULAR_CALIBRATION_VERSION,
  OcularLocalValidationSession,
  type OcularValidationPhase,
  type OcularValidationSummary,
} from "../../../lib/ocular-local-validation.mjs";
import {
  clearOcularCalibrationReuse,
  readOcularCalibrationReuse,
  writeOcularCalibrationReuse,
} from "../../../lib/ocular-calibration-reuse.mjs";
import {
  MASKED_GRU_SHADOW_ENABLED,
  loadMaskedGRUShadow,
  type MaskedGRUShadowEngine,
  type MaskedGRUShadowResult,
  type SafeMaskedGRUShadowFallback,
} from "../../../lib/masked-gru-shadow.mjs";
import {
  buildEdgeShadowReport,
  shouldPersistNormalizedObservation,
  shouldReportEdgeShadow,
} from "../../../lib/edge-shadow-report.mjs";
import {
  CONSERVATIVE_INTERVENTIONS_ENABLED,
  RESEARCH_SESSION_CALIBRATION_REQUIRED,
} from "../../../lib/features";
import type {
  CourseApi,
  CourseLessonApi,
  CourseMaterialApi,
  CourseModuleApi,
  EnrollmentApi,
  EnrollmentDataApi,
  MaterialMetadata,
  SessionApi,
} from "../../../lib/api-types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../../ui/tooltip";

type CourseModule = {
  id: number;
  title: string;
  order: number;
  durationMinutes: number;
};

type CourseLesson = {
  id: number;
  title: string;
  order: number;
  moduleId: number;
  moduleOrder: number;
};

type CourseMaterial = {
  id: number;
  title: string;
  description: string;
  materialType: "pdf" | "video" | "test";
  url: string;
  metadata: MaterialMetadata;
  lessonId: number;
};

type LessonSummary = {
  id: number;
  title: string;
  materialType: "pdf" | "video" | "test";
  duration: string;
  completed: boolean;
};

type StudyState = "ready" | "studying" | "paused" | "ending";

const OCULAR_CALIBRATION_INTERVAL_MS = 250;

const toYoutubeEmbed = (url: string) => {
  if (!url) return "";
  if (url.includes("embed/")) return url;
  
  // Handle youtube.com/watch?v=VIDEO_ID format
  if (url.includes("watch?v=")) {
    const match = url.match(/v=([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return `https://www.youtube.com/embed/${match[1]}`;
  }
  
  // Handle youtu.be/VIDEO_ID format
  if (url.includes("youtu.be/")) {
    const id = url.split("youtu.be/")[1].split("?")[0].split("&")[0];
    if (id) return `https://www.youtube.com/embed/${id}`;
  }
  
  return url;
};

type CameraOption = { deviceId: string; label: string };

function cameraFailureMessage(error: unknown) {
  if (!(error instanceof DOMException)) {
    return "No fue posible iniciar la cámara. Intenta nuevamente.";
  }
  switch (error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "El navegador bloqueó el acceso a la cámara. Revisa el permiso del sitio y vuelve a intentarlo.";
    case "NotFoundError":
      return "No se detectó una cámara disponible en este navegador.";
    case "NotReadableError":
      return "La cámara está siendo usada por otra aplicación o pestaña.";
    case "OverconstrainedError":
      return "La cámara no admite la configuración solicitada. Selecciona otro dispositivo e inténtalo otra vez.";
    default:
      return "La cámara no pudo iniciarse. Verifica que el dispositivo esté disponible e inténtalo nuevamente.";
  }
}
type BatteryManagerLike = { level: number };
type InterventionSuggestion = {
  message: string;
  explanation: string;
};

const browserFamilyFromUserAgent = (userAgent: string) => {
  if (/firefox/i.test(userAgent)) return "firefox";
  if (/edg/i.test(userAgent)) return "edge";
  if (/chrome|chromium|crios/i.test(userAgent)) return "chromium";
  if (/safari/i.test(userAgent)) return "safari";
  return "unknown";
};

const readBatteryLevel = async () => {
  const getBattery = (navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> }).getBattery;
  if (!getBattery) return null;
  try {
    const battery = await getBattery.call(navigator);
    return Number.isFinite(battery.level) ? battery.level : null;
  } catch {
    return null;
  }
};

const pageIsHidden = () => document.visibilityState === "hidden";

export default function CoursePage() {
  const params = useParams();
  const courseId = Number(params.courseId);
  return <CourseStudy key={courseId} courseId={courseId} />;
}

function CourseStudy({ courseId }: { courseId: number }) {
  const router = useRouter();
  const { token } = useAuth();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureQueueRef = useRef<BoundedCaptureQueue | null>(null);
  const cameraActiveRef = useRef(false);
  const cameraGenerationRef = useRef(0);
  const browserExtractorRef = useRef<BrowserFeatureExtractor | null>(null);
  const consentVersionRef = useRef<string | null>(null);
  const latestNormalizedEventRef = useRef<AttentionEventV2 | null>(null);
  const qualityWindowRef = useRef<Array<Awaited<ReturnType<BrowserFeatureExtractor["extract"]>>>>([]);
  const edgeProfileControllerRef = useRef<EdgeProfileController | null>(null);
  const deviceBudgetCollectorRef = useRef<DeviceBudgetCollector | null>(null);
  const adaptiveSchedulerRef = useRef<AdaptiveScheduler | null>(null);
  const ocularValidationRef = useRef<OcularLocalValidationSession | null>(null);
  const calibratedContextRef = useRef<{ courseId: number; cameraId: string } | null>(null);
  const calibrationCameraIdRef = useRef("");
  const calibrationActiveRef = useRef(false);
  const calibrationStartedAtRef = useRef(0);
  const maskedGRUShadowRef = useRef<MaskedGRUShadowEngine | SafeMaskedGRUShadowFallback | null>(null);
  const maskedGRUShadowLoadRef = useRef<ReturnType<typeof loadMaskedGRUShadow> | null>(null);
  const maskedGRUShadowQueueRef = useRef<Promise<void>>(Promise.resolve());
  const lastEdgeShadowReportAtRef = useRef<number | null>(null);
  const studyWindowStartedAtRef = useRef<number | null>(null);
  const sessionEndedAtRef = useRef<string | null>(null);
  const batteryLevelRef = useRef<number | null>(null);
  const sessionRef = useRef<number | null>(null);
  const studyStateRef = useRef<StudyState>("ready");
  const startStudyPending = useRef(false);
  const progressRef = useRef<CourseProgress | null>(null);
  const contentViewRef = useRef<{
    id: number | null;
    startedAt: number;
    contentType: "pdf" | "video" | "quiz";
    contentId: string;
  } | null>(null);

  const [courseTitle, setCourseTitle] = useState("Curso");
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [enrollmentId, setEnrollmentId] = useState<number | null>(null);
  const [enrollmentData, setEnrollmentData] = useState<EnrollmentDataApi>({});
  const [enrollmentLoaded, setEnrollmentLoaded] = useState(false);
  const [enrollmentCompleted, setEnrollmentCompleted] = useState(false);
  const [completedLessonIds, setCompletedLessonIds] = useState<number[]>([]);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [lessonInitialized, setLessonInitialized] = useState(false);

  const [permissionOpen, setPermissionOpen] = useState(true);
  const [ocularCalibrationOpen, setOcularCalibrationOpen] = useState(false);
  const [courseReady, setCourseReady] = useState(false);
  const [studyState, setStudyState] = useState<StudyState>("ready");
  const [studyStarting, setStudyStarting] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [cameraRunning, setCameraRunning] = useState(false);
  const setStudyPhase = (next: StudyState) => {
    studyStateRef.current = next;
    setStudyState(next);
  };
  const [sessionPreparing, setSessionPreparing] = useState(true);
  const [sessionPreparationError, setSessionPreparationError] = useState<string | null>(null);
  const [cameraRequestBusy, setCameraRequestBusy] = useState(false);
  const [calibrationReuseNotice, setCalibrationReuseNotice] = useState<string | null>(null);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus | null>(null);
  const [permissionSettings, setPermissionSettings] = useState<PermissionSettings>({
    enableCamera: false,
    enableAttentionTracking: false,
    saveAnalytics: false,
    shareWithInstructor: false,
    researchUse: false,
  });
  const [showCameraSettings, setShowCameraSettings] = useState(false);
  const [openModules, setOpenModules] = useState<Record<number, boolean>>({});

  const [readingTime, setReadingTime] = useState(0);
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState<number | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizNotice, setQuizNotice] = useState<string | null>(null);
  const [courseCompletedOpen, setCourseCompletedOpen] = useState(false);
  const [, setAttentionStatus] = useState<"ok" | "no_face" | "pending" | "error">("pending");
  const [, setCaptureTransportStatus] = useState<
    "idle" | "queued" | "sending" | "degraded" | "stopped"
  >("stopped");
  const [, setMaskedGRUShadowStatus] = useState<"disabled" | "loading" | "ready" | "fallback">(
    MASKED_GRU_SHADOW_ENABLED ? "loading" : "disabled",
  );
  const [, setMaskedGRUShadowResult] = useState<MaskedGRUShadowResult | null>(null);
  const [, setEdgeShadowReportStatus] = useState<"idle" | "sending" | "sent" | "degraded">("idle");
  const [edgeProfile, setEdgeProfile] = useState<EdgeProfileName>("low");
  const [ocularValidationPhase, setOcularValidationPhase] = useState<OcularValidationPhase>("frontal");
  const [ocularValidationSummary, setOcularValidationSummary] = useState<OcularValidationSummary | null>(null);
  const [calibrationSubmitting, setCalibrationSubmitting] = useState(false);
  const [calibrationSubmitError, setCalibrationSubmitError] = useState<string | null>(null);
  const [availableCameras, setAvailableCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [interventionSuggestion, setInterventionSuggestion] = useState<InterventionSuggestion | null>(null);

  useEffect(() => {
    if (!token) {
      router.push("/login");
    }
    
  }, [token, router]);

  useEffect(() => {
    if (!token) {
      setConsentStatus(null);
      return;
    }
    let active = true;
    getConsentStatus(token)
      .then((status) => {
        if (active) setConsentStatus(status);
      })
      .catch(() => {
        if (active) setConsentStatus(null);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    const init = async () => {
      if (!token || !courseId || sessionRef.current) return;
      setSessionPreparing(true);
      setSessionPreparationError(null);
      try {
        const me = await apiFetch<{ id: number }>("/api/me/", {}, token);
        const resolvedUserId = me.id || null;
        setUserId(resolvedUserId);
        const enrollments = await apiFetch<EnrollmentApi[]>("/api/enrollments/", {}, token);
        let enrollment = (enrollments || []).find((e) => e.course && e.course.id === courseId);
        if (!enrollment) {
          enrollment = await apiFetch<EnrollmentApi>(
            "/api/enrollments/",
            {
              method: "POST",
              body: JSON.stringify({ course_id: courseId }),
            },
            token
          );
        }
        if (enrollment.id) {
          setEnrollmentId(enrollment.id);
          setEnrollmentData(enrollment.enrollment_data || {});
          setEnrollmentCompleted(enrollment.status === "completed");
          setEnrollmentLoaded(true);
        }
        if (enrollment.status === "completed") {
          setPermissionOpen(false);
          return;
        }
        if (enrollment.status === "active") {
          const session = await apiFetch<SessionApi>(
            "/api/sessions/",
            {
              method: "POST",
              body: JSON.stringify({ course_id: courseId }),
            },
            token
          );
          if (session.id) {
            sessionRef.current = session.id;
            setSessionId(session.id);
          } else {
            throw new Error("El servidor no confirmó una sesión activa.");
          }
        } else {
          throw new Error("La matrícula no está activa para iniciar una sesión de investigación.");
        }
      } catch (err) {
        console.error(err);
        setSessionPreparationError(err instanceof Error ? err.message : "No se pudo preparar la sesión de investigación.");
        setEnrollmentLoaded(true);
      } finally {
        setSessionPreparing(false);
      }
    };
    init();
  }, [token, courseId]);

  const progressKey = userId !== null ? `course-study-progress:${userId}:${courseId}` : null;
  useEffect(() => {
    if (!enrollmentLoaded || lessonInitialized || !lessons.length) return;
    const orderedIds = [...lessons]
      .sort((a, b) => (a.moduleOrder - b.moduleOrder) || (a.order - b.order) || (a.id - b.id))
      .map((lesson) => lesson.id);
    const cached = progressKey ? readCourseProgress(progressKey) : null;
    const progress = restoreCourseProgress(orderedIds, enrollmentData, cached, enrollmentCompleted);
    progressRef.current = progress;
    setSelectedLessonId(progress.last_lesson_id);
    setCompletedLessonIds(progress.completed_lesson_ids);
    setLessonInitialized(true);
  }, [enrollmentLoaded, lessons, lessonInitialized, progressKey, enrollmentData, enrollmentCompleted]);

  useEffect(() => {
    const load = async () => {
      if (!token || !courseId) return;
      setLoading(true);
      setError(null);
      try {
        const [course, modulesData, lessonsData, materialsData] = await Promise.all([
          apiFetch<CourseApi>(`/api/courses/${courseId}/`, {}, token),
          apiFetch<CourseModuleApi[]>("/api/course-modules/", {}, token),
          apiFetch<CourseLessonApi[]>("/api/course-lessons/", {}, token),
          apiFetch<CourseMaterialApi[]>("/api/course-materials/", {}, token),
        ]);
        setCourseTitle(course.title || "Curso");
        const mappedModules = (modulesData || [])
          .filter((m) => m.course.id === courseId)
          .map((m) => ({
            id: m.id,
            title: m.title,
            order: m.order || 0,
            durationMinutes: Math.round((m.duration_hours || 0) * 60),
          }));
        setModules(mappedModules);
        const mappedLessons = (lessonsData || [])
          .filter((l) => l.module.course.id === courseId)
          .map((l) => ({
            id: l.id,
            title: l.title,
            order: l.order || 0,
            moduleId: l.module.id,
            moduleOrder: mappedModules.find((m) => m.id === l.module.id)?.order || 0,
          }));
        const mappedMaterials = (materialsData || [])
          .filter((mat) => mat.lesson.module.course.id === courseId)
          .map((mat) => ({
            id: mat.id,
            title: mat.title,
            description: mat.description || "",
            materialType: mat.material_type,
            url: mat.url || "",
            metadata: mat.metadata || {},
            lessonId: mat.lesson.id,
          }));
        setLessons(mappedLessons);
        setMaterials(mappedMaterials);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "No se pudo cargar el curso";
        setError(msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token, courseId]);

  const sortedLessons = useMemo(() => {
    return [...lessons].sort((a, b) => (a.moduleOrder - b.moduleOrder) || (a.order - b.order) || (a.id - b.id));
  }, [lessons]);

  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) || null;
  const lessonMaterials = materials.filter((m) => m.lessonId === selectedLessonId);
  const currentMaterial = lessonMaterials[0] || null;

  const currentLessonIndex = sortedLessons.findIndex((l) => l.id === selectedLessonId);
  const completedLessons = completedLessonIds.length;

  const lessonsSummary: LessonSummary[] = useMemo(() => {
    return sortedLessons.map((lesson) => {
      const material = materials.find((m) => m.lessonId === lesson.id);
      return {
        id: lesson.id,
        title: lesson.title,
        materialType: material?.materialType ?? "pdf",
        duration: "15 min",
        completed: completedLessonIds.includes(lesson.id),
      };
    });
  }, [sortedLessons, materials, completedLessonIds]);

  const groupedLessons = useMemo(() => {
    const modulesMap = new Map<number, CourseModule>();
    modules.forEach((m) => modulesMap.set(m.id, m));
    const byModule: Record<number, LessonSummary[]> = {};
    lessonsSummary.forEach((lesson) => {
      const lessonMeta = lessons.find((l) => l.id === lesson.id);
      const moduleId = lessonMeta?.moduleId || 0;
      if (!byModule[moduleId]) byModule[moduleId] = [];
      byModule[moduleId].push(lesson);
    });
    Object.values(byModule).forEach((list) => {
      list.sort((a, b) => {
        const aMeta = lessons.find((l) => l.id === a.id);
        const bMeta = lessons.find((l) => l.id === b.id);
        return (aMeta?.moduleOrder || 0) - (bMeta?.moduleOrder || 0) || (aMeta?.order || 0) - (bMeta?.order || 0);
      });
    });
    const orderedModules = [...modules].sort((a, b) => a.order - b.order);
    const moduleList = orderedModules.map((m) => ({
      id: m.id,
      title: m.title || `Módulo ${m.order + 1}`,
      lessons: byModule[m.id] || [],
    }));
    const unassigned = byModule[0] || [];
    if (unassigned.length) {
      moduleList.push({ id: 0, title: "Lecciónes", lessons: unassigned });
    }
    return moduleList;
  }, [modules, lessonsSummary, lessons]);

  useEffect(() => {
    setReadingTime(0);
    setPdfData(null);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizScore(null);
    setQuizCorrectCount(null);
    setQuizError(null);
    setQuizNotice(null);
  }, [selectedLessonId]);

  useEffect(() => {
    if (!modules.length) return;
    setOpenModules((prev) => {
      if (Object.keys(prev).length) return prev;
      const first = modules[0].id;
      return first ? { [first]: true } : prev;
    });
  }, [modules]);

  useEffect(() => {
    if (!selectedLessonId) return;
    const lesson = lessons.find((item) => item.id === selectedLessonId);
    if (!lesson?.moduleId) return;
    setOpenModules((prev) => ({ ...prev, [lesson.moduleId]: true }));
  }, [selectedLessonId, lessons]);

  useEffect(() => {
    if (!currentMaterial || currentMaterial.materialType !== "pdf") return;
    if (!token) return;

    let cancelled = false;
    const loadPdf = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/course-materials/${currentMaterial.id}/download/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = new Uint8Array(await res.arrayBuffer());
        if (!cancelled) setPdfData(data);
      } catch (err) {
        console.error(err);
      }
    };
    loadPdf();

    return () => {
      cancelled = true;
    };
  }, [currentMaterial, token]);

  useEffect(() => {
    if (studyState === "studying" && currentMaterial?.materialType === "pdf") {
      const interval = setInterval(() => {
        setReadingTime((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [studyState, currentMaterial]);

  const persistContentView = useCallback(async (view = contentViewRef.current, endedAt = Date.now()) => {
    if (!token || !view?.id) return;
    if (contentViewRef.current === view) contentViewRef.current = null;
    try {
      await apiFetch(`/api/content-views/${view.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          ended_at: new Date(endedAt).toISOString(),
          duration_seconds: Math.max(1, Math.round((endedAt - view.startedAt) / 1000)),
        }),
        keepalive: true,
      }, token);
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  useEffect(() => {
    if (!courseReady || permissionOpen || ocularCalibrationOpen || studyState !== "studying" || !currentMaterial || !sessionId || !token) return;
    let cancelled = false;
    let stoppedAt: number | null = null;
    const startedAt = Date.now();
    const contentType = currentMaterial.materialType === "test" ? "quiz" : currentMaterial.materialType;
    const contentId = `material:${currentMaterial.id}`;
    apiFetch<{ id: number }>("/api/content-views/", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, content_type: contentType, content_id: contentId }),
    }, token).then(({ id }) => {
      const view = { id, startedAt, contentType, contentId } as const;
      if (cancelled || studyStateRef.current !== "studying") {
        void persistContentView(view, stoppedAt ?? Date.now());
      } else {
        contentViewRef.current = view;
      }
    }).catch((err) => console.error(err));

    return () => {
      cancelled = true;
      stoppedAt = Date.now();
      void persistContentView();
    };
  }, [courseReady, studyState, currentMaterial, ocularCalibrationOpen, permissionOpen, persistContentView, sessionId, token]);

  useEffect(() => {
    if (
      !CONSERVATIVE_INTERVENTIONS_ENABLED || studyState !== "studying" ||
      !token ||
      !sessionId ||
      !permissionSettings.enableCamera ||
      !permissionSettings.enableAttentionTracking ||
      !permissionSettings.saveAnalytics ||
      currentMaterial?.materialType === "test"
    ) {
      setInterventionSuggestion(null);
      return;
    }
    let cancelled = false;
    let inFlight = false;
    const evaluate = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const decision = await apiFetch<{
          state: "presented" | "suppressed";
          message?: string;
          explanation?: string;
        }>(
          "/api/interventions/evaluate/",
          { method: "POST", body: JSON.stringify({ session_id: sessionId }) },
          token,
        );
        if (!cancelled && decision.state === "presented" && decision.message && decision.explanation) {
          setInterventionSuggestion({ message: decision.message, explanation: decision.explanation });
        }
      } catch {
        // El panel sigue siendo utilizable; un fallo nunca genera una sugerencia local improvisada.
        if (!cancelled) setInterventionSuggestion(null);
      } finally {
        inFlight = false;
      }
    };
    void evaluate();
    const interval = window.setInterval(evaluate, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    token,
    sessionId,
    currentMaterial?.id,
    currentMaterial?.materialType,
    studyState,
    permissionSettings.enableCamera,
    permissionSettings.enableAttentionTracking,
    permissionSettings.saveAnalytics,
  ]);

  const stopCamera = () => {
    cameraGenerationRef.current += 1;
    if (frameTimerRef.current) {
      clearInterval(frameTimerRef.current);
      frameTimerRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    cameraActiveRef.current = false;
    setCameraRunning(false);
    captureQueueRef.current?.stop();
    captureQueueRef.current = null;
    browserExtractorRef.current?.close();
    browserExtractorRef.current = null;
    latestNormalizedEventRef.current = null;
    deviceBudgetCollectorRef.current = null;
    adaptiveSchedulerRef.current = null;
    maskedGRUShadowRef.current?.reset();
    maskedGRUShadowRef.current = null;
    maskedGRUShadowLoadRef.current = null;
    maskedGRUShadowQueueRef.current = Promise.resolve();
    lastEdgeShadowReportAtRef.current = null;
    studyWindowStartedAtRef.current = null;
    setEdgeShadowReportStatus("idle");
    setMaskedGRUShadowStatus(MASKED_GRU_SHADOW_ENABLED ? "loading" : "disabled");
    setMaskedGRUShadowResult(null);
    batteryLevelRef.current = null;
    qualityWindowRef.current = [];
    setCaptureTransportStatus("stopped");
    setAttentionStatus("pending");
  };

  const startFrameTimer = (intervalMs: number) => {
    if (frameTimerRef.current) clearInterval(frameTimerRef.current);
    frameTimerRef.current = setInterval(() => {
      if (cameraActiveRef.current && videoRef.current?.readyState === videoRef.current?.HAVE_ENOUGH_DATA) {
        processLocalFrame();
      }
    }, intervalMs);
  };

  const processLocalFrame = () => {
    if (!videoRef.current) return;
    const queue = captureQueueRef.current;
    if (!queue) return;

    const generation = cameraGenerationRef.current;
    const calibrating = calibrationActiveRef.current;
    if (!calibrating && studyStateRef.current !== "studying") return;
    const resourceSampleStartedAt = performance.now();
    queue.enqueue(async () => {
      const video = videoRef.current;
      if (!video) throw new Error("capture_stopped");
      browserExtractorRef.current ||= new BrowserFeatureExtractor();
      return browserExtractorRef.current.extract(video);
    }).then((outcome) => {
      if (generation !== cameraGenerationRef.current || !cameraActiveRef.current || pageIsHidden()) return;
      if (calibrating !== calibrationActiveRef.current || (!calibrating && studyStateRef.current !== "studying")) return;
      if (ADAPTIVE_SCHEDULER_ENABLED || (DEVICE_BUDGET_TELEMETRY_ENABLED && permissionSettings.saveAnalytics)) {
        deviceBudgetCollectorRef.current ||= new DeviceBudgetCollector();
        deviceBudgetCollectorRef.current.record({
          at: performance.now(),
          latencyMs: outcome.status === "confirmed" ? performance.now() - resourceSampleStartedAt : -1,
        });
        const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
        const payload = deviceBudgetCollectorRef.current.take({
          sessionId: sessionId || 0,
          profile: edgeProfileControllerRef.current?.current || edgeProfile,
          profileGeneration: edgeProfileControllerRef.current?.generation || 0,
          deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
          effectiveType: connection?.effectiveType,
          online: navigator.onLine,
          energy: { level: batteryLevelRef.current },
        });
        if (payload && ADAPTIVE_SCHEDULER_ENABLED) {
          const qualitySamples = qualityWindowRef.current;
          const coverage = qualitySamples.length
            ? qualitySamples.filter((item) => item.quality?.observable === true).length / qualitySamples.length
            : null;
          const qualityConfidences = qualitySamples
            .map((item) => item.quality?.confidence)
            .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
          const uncertainty = qualityConfidences.length
            ? 1 - qualityConfidences.reduce((sum, value) => sum + value, 0) / qualityConfidences.length
            : null;
          adaptiveSchedulerRef.current ||= new AdaptiveScheduler({
            initialProfile: edgeProfileControllerRef.current?.current || "balanced",
          });
          const decision = adaptiveSchedulerRef.current.evaluate({
            latencyBucket: payload.latency_bucket,
            energyBucket: payload.energy_bucket,
            networkBucket: payload.network_bucket,
            cpuLoadBucket: payload.cpu_load_bucket,
            coverage,
            uncertainty,
            qualityAllowed: QUALITY_GATE_V1_ENABLED,
            consentGranted: Boolean(consentVersionRef.current && permissionSettings.enableAttentionTracking),
            privacyAllowed: true,
          });
          if (!calibrationActiveRef.current && decision.enabled && decision.changed && decision.sampleIntervalMs) {
            const selection = edgeProfileControllerRef.current?.select(decision.profile, {
              source: "local",
              reason: `adaptive_${decision.reason}`,
            });
            if (selection?.changed) {
              qualityWindowRef.current = [];
              setEdgeProfile(selection.profile);
              startFrameTimer(decision.sampleIntervalMs);
              const videoConstraints = constraintsForProfile(selection.profile).video;
              const track = (videoRef.current?.srcObject as MediaStream | null)?.getVideoTracks()[0];
              if (track && typeof videoConstraints === "object") {
                void track.applyConstraints(videoConstraints).catch(() => {
                  if (generation !== cameraGenerationRef.current) return;
                  stopCamera();
                  if (studyStateRef.current === "studying") setStudyPhase("paused");
                  setAttentionStatus("error");
                });
              }
            }
          }
        }
        if (!calibrationActiveRef.current && payload && token && DEVICE_BUDGET_TELEMETRY_ENABLED && permissionSettings.saveAnalytics) {
          void apiFetch("/api/device-budget-telemetry/", { method: "POST", body: JSON.stringify(payload) }, token)
            .catch(() => undefined);
        }
      }
      if (outcome.status === "confirmed") {
        let sample = outcome.value;
        if (calibrationActiveRef.current) {
          ocularValidationRef.current ||= new OcularLocalValidationSession();
          const calibrationSummary = ocularValidationRef.current.record(sample.features);
          setOcularValidationSummary(calibrationSummary);
          setAttentionStatus(sample.features?.iris_available === 1 ? "ok" : "no_face");
          return;
        }
        if (QUALITY_GATE_V1_ENABLED) {
          const frameQuality = evaluateFrame(sample);
          sample = { ...sample, quality: { ...sample.quality, observable: frameQuality.observable, confidence: frameQuality.confidence, reason: frameQuality.reason } };
          const cutoff = Date.parse(sample.captured_at) - 5000;
          qualityWindowRef.current = [...qualityWindowRef.current, sample].filter((item) => Date.parse(item.captured_at) >= cutoff);
          const windowQuality = evaluateWindow(qualityWindowRef.current);
          sample = { ...sample, quality: { ...sample.quality, observable: windowQuality.observable, confidence: windowQuality.confidence, reason: windowQuality.reason } };
        }
        if (NORMALIZED_FEATURES_V1_ENABLED && QUALITY_GATE_V1_ENABLED && sessionId && consentVersionRef.current) {
          const event = buildNormalizedEvent(sample, {
            sessionId,
            consentVersion: consentVersionRef.current,
            purposes: ["local_processing", ...(permissionSettings.saveAnalytics ? ["derived_persistence"] : [])],
            browserFamily: browserFamilyFromUserAgent(navigator.userAgent),
            executionProfile: edgeProfileControllerRef.current?.current || edgeProfile,
            profileGeneration: edgeProfileControllerRef.current?.generation || 0,
          });
          latestNormalizedEventRef.current = event;
          const capturedAt = Date.parse(event.captured_at);
          studyWindowStartedAtRef.current ??= capturedAt;
          const windowDuration = event.features.window_duration_ms;
          const hasFullStudyWindow = windowDuration !== null && capturedAt - studyWindowStartedAtRef.current >= windowDuration;
          const eventGeneration = cameraGenerationRef.current;
          const persistNormalizedObservation = shouldPersistNormalizedObservation({
            edgeReportingEnabled: EDGE_SHADOW_REPORTING_ENABLED,
            shadowEnabled: MASKED_GRU_SHADOW_ENABLED,
          });
          if (persistNormalizedObservation) {
            setCaptureTransportStatus("sending");
            void apiFetch(
              "/api/observations/",
              { method: "POST", body: JSON.stringify(event) },
              token || undefined,
            )
              .then(() => setCaptureTransportStatus("idle"))
              .catch(() => setCaptureTransportStatus("degraded"));
          } else {
            setCaptureTransportStatus("idle");
          }
          if (MASKED_GRU_SHADOW_ENABLED) {
            maskedGRUShadowQueueRef.current = maskedGRUShadowQueueRef.current.then(async () => {
              const canReport = () => eventGeneration === cameraGenerationRef.current
                && cameraActiveRef.current && studyStateRef.current === "studying" && !pageIsHidden();
              if (!canReport()) return;
              if (!maskedGRUShadowRef.current) {
                maskedGRUShadowLoadRef.current ||= loadMaskedGRUShadow();
                const loaded = await maskedGRUShadowLoadRef.current;
                if (!canReport()) return;
                maskedGRUShadowRef.current = loaded.engine;
                setMaskedGRUShadowStatus(loaded.status === "ready" ? "ready" : "fallback");
              }
              const result = maskedGRUShadowRef.current.update(event);
              setMaskedGRUShadowResult(result);
              if (
                eventGeneration === cameraGenerationRef.current
                && cameraActiveRef.current
                && hasFullStudyWindow
                && EDGE_SHADOW_REPORTING_ENABLED
                && permissionSettings.saveAnalytics
                && permissionSettings.researchUse
                && shouldReportEdgeShadow(lastEdgeShadowReportAtRef.current, event.captured_at)
              ) {
                const report = buildEdgeShadowReport(event, result, {
                  sampleCount: qualityWindowRef.current.length,
                });
                lastEdgeShadowReportAtRef.current = Date.parse(event.captured_at);
                setEdgeShadowReportStatus("sending");
                setCaptureTransportStatus("sending");
                void apiFetch(
                  "/api/edge-shadow-inferences/",
                  { method: "POST", body: JSON.stringify(report) },
                  token || undefined,
                )
                  .then(() => setEdgeShadowReportStatus("sent"))
                  .then(() => setCaptureTransportStatus("idle"))
                  .catch(() => {
                    setEdgeShadowReportStatus("degraded");
                    setCaptureTransportStatus("degraded");
                  });
              }
            }).catch(() => {
              if (eventGeneration !== cameraGenerationRef.current) return;
              maskedGRUShadowRef.current = null;
              maskedGRUShadowLoadRef.current = null;
              setMaskedGRUShadowStatus("fallback");
              setMaskedGRUShadowResult(null);
            });
          }
        }
        setAttentionStatus(sample.quality.observable ? "ok" : "no_face");
        if (!(NORMALIZED_FEATURES_V1_ENABLED && QUALITY_GATE_V1_ENABLED && sessionId && consentVersionRef.current)) {
          setCaptureTransportStatus("idle");
        }
      }
      if (outcome.status === "failed" || outcome.status === "timed_out") {
        setCaptureTransportStatus("degraded");
        setAttentionStatus("error");
      }
    });
  };

  const startCamera = async () => {
    if (cameraActiveRef.current || pageIsHidden()) return;
    if (!calibrationActiveRef.current && studyStateRef.current !== "studying") return;
    if (!videoRef.current) return;
    if (!BOUNDED_CAPTURE_QUEUE_ENABLED) {
      setCaptureTransportStatus("stopped");
      setAttentionStatus("error");
      return;
    }
    if (!BROWSER_EXTRACTOR_ENABLED) {
      setCaptureTransportStatus("stopped");
      setAttentionStatus("pending");
      return;
    }
    setCameraError(null);
    setAttentionStatus("pending");
    if (!ocularValidationRef.current) {
      ocularValidationRef.current = new OcularLocalValidationSession();
      ocularValidationRef.current.selectPhase("frontal");
      setOcularValidationPhase("frontal");
      setOcularValidationSummary(ocularValidationRef.current.snapshot());
    }
    const generation = ++cameraGenerationRef.current;
    try {
      edgeProfileControllerRef.current ||= new EdgeProfileController({ remoteSelection: false });
      const batteryLevel = await readBatteryLevel();
      batteryLevelRef.current = batteryLevel;
      if (generation !== cameraGenerationRef.current || pageIsHidden()) return;
      const selection = EDGE_FIXED_PROFILE
        ? edgeProfileControllerRef.current.select(EDGE_FIXED_PROFILE, { source: "local", reason: "fixed_rollback_profile" })
        : EDGE_PROFILES_ENABLED
        ? edgeProfileControllerRef.current.selectForEnvironment({
            hardwareConcurrency: navigator.hardwareConcurrency,
            deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0,
            batteryLevel: batteryLevel ?? undefined,
            hidden: pageIsHidden(),
          })
        : edgeProfileControllerRef.current.select("low", { source: "local", reason: "safe_fallback" });
      if (selection.resetWindow) qualityWindowRef.current = [];
      setEdgeProfile(selection.profile);
      const profile = EDGE_PROFILES[selection.profile];
      const media = await navigator.mediaDevices.getUserMedia(constraintsForProfile(selection.profile, selectedCameraId || undefined));
      if (generation !== cameraGenerationRef.current || pageIsHidden()) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      media.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (generation === cameraGenerationRef.current) {
            calibratedContextRef.current = null;
            stopCamera();
            if (studyStateRef.current === "studying") setStudyPhase("paused");
            setAttentionStatus("error");
            setCameraError("La cámara se desconectó o fue detenida por el navegador.");
          }
        }, { once: true });
      });
      videoRef.current.srcObject = media;
      
      // Esperar a que el video esté listo antes de empezar a capturar frames
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          videoRef.current?.removeEventListener("canplay", handleCanPlay);
          reject(new Error("Timeout esperando video"));
        }, 5000);
        const handleCanPlay = () => {
          clearTimeout(timeout);
          videoRef.current?.removeEventListener("canplay", handleCanPlay);
          resolve();
        };
        videoRef.current?.addEventListener("canplay", handleCanPlay);
      });
      
      await videoRef.current.play();
      if (generation !== cameraGenerationRef.current || pageIsHidden()) {
        media.getTracks().forEach((track) => track.stop());
        if (videoRef.current?.srcObject === media) videoRef.current.srcObject = null;
        return;
      }
      cameraActiveRef.current = true;
      setCameraRunning(true);
      captureQueueRef.current = new BoundedCaptureQueue({
        timeoutMs: CAPTURE_DEADLINE_MS,
        onState: (state) => setCaptureTransportStatus(state),
      });
      
      startFrameTimer(calibrationActiveRef.current ? OCULAR_CALIBRATION_INTERVAL_MS : profile.sampleIntervalMs);
    } catch (err) {
      console.error("[startCamera] Error al iniciar cámara:", err instanceof Error ? err.message : err);
      if (generation === cameraGenerationRef.current) {
        stopCamera();
        setAttentionStatus("error");
        if (studyStateRef.current === "studying") setStudyPhase("paused");
        setCameraError(cameraFailureMessage(err));
      }
    }
  };

  useEffect(() => {
    if (permissionSettings.enableCamera && (ocularCalibrationOpen || studyState === "studying")) {
      void startCamera();
    }
    return () => stopCamera();
  // The camera starts only for calibration or an explicitly started study block.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissionSettings.enableCamera, sessionId, userId, selectedCameraId, ocularCalibrationOpen, studyState]);

  useEffect(() => {
    const suspendStudy = () => {
      stopCamera();
      if (studyStateRef.current === "studying") setStudyPhase("paused");
      void persistContentView();
    };
    const handleVisibility = () => {
      if (pageIsHidden()) {
        suspendStudy();
      } else if (calibrationActiveRef.current && permissionSettings.enableCamera) {
        void startCamera();
      }
    };
    window.addEventListener("pagehide", suspendStudy);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", suspendStudy);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissionSettings.enableCamera, sessionId, userId, selectedCameraId, persistContentView]);

  const requestCamera = async (settings: PermissionSettings) => {
    if (!token) return;
    if (RESEARCH_SESSION_CALIBRATION_REQUIRED && !sessionId) {
      setCourseReady(false);
      setPermissionOpen(true);
      setCameraError(sessionPreparing
        ? "La sesión de investigación todavía se está preparando. Espera unos segundos e inténtalo nuevamente."
        : sessionPreparationError || "No existe una sesión de investigación preparada para iniciar la calibración.");
      return;
    }
    if (!settings.enableCamera) {
      stopCamera();
      setPermissionOpen(false);
      setCourseReady(!RESEARCH_SESSION_CALIBRATION_REQUIRED);
      return;
    }
    setCameraError(null);
    setCalibrationReuseNotice(null);
    setCameraRequestBusy(true);
    try {
      const consent = await recordConsent(token, {
        local_processing: settings.enableCamera && settings.enableAttentionTracking,
        derived_persistence: settings.saveAnalytics,
        research: settings.researchUse,
      });
      if (!consent.capture_allowed) throw new Error("Consentimiento no vigente");
      consentVersionRef.current = consent.current_version;
      if (!BROWSER_EXTRACTOR_ENABLED) {
        setPermissionSettings({ ...settings, enableCamera: false, enableAttentionTracking: false });
        setCaptureTransportStatus("stopped");
        setCameraError("El procesamiento local no está habilitado en este despliegue.");
        return;
      }
      const permissionStream = await navigator.mediaDevices.getUserMedia(constraintsForProfile(edgeProfile, selectedCameraId || undefined));
      permissionStream.getTracks().forEach((track) => track.stop());
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices
        .filter((device) => device.kind === "videoinput")
        .map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Cámara ${index + 1}` }));
      setAvailableCameras(cameras);
      const resolvedCameraId = selectedCameraId || cameras[0]?.deviceId || "";
      if (!selectedCameraId && resolvedCameraId) setSelectedCameraId(resolvedCameraId);
      stopCamera();
      setPermissionSettings(settings);
      if (RESEARCH_SESSION_CALIBRATION_REQUIRED && sessionId) {
        const saved = userId === null || typeof window === "undefined"
          ? null
          : readOcularCalibrationReuse(window.localStorage, {
              participantId: userId,
              cameraId: resolvedCameraId,
              calibrationVersion: OCULAR_CALIBRATION_VERSION,
            });
        if (saved) {
          try {
            const reused = await apiFetch<{ ready: boolean; valid_until: string | null }>(
              "/api/research-calibrations/reuse/",
              {
                method: "POST",
                body: JSON.stringify({ session_id: sessionId, reuse_token: saved.reuse_token }),
              },
              token,
            );
            const confirmed = await apiFetch<{ ready: boolean; calibration_version: string }>(
              `/api/research-calibrations/?session_id=${sessionId}`,
              {},
              token,
            );
            if (!reused.ready || !confirmed.ready || confirmed.calibration_version !== OCULAR_CALIBRATION_VERSION) {
              throw new Error("El servidor no confirmó la calibración reutilizada.");
            }
            calibratedContextRef.current = { courseId, cameraId: resolvedCameraId };
            calibrationActiveRef.current = false;
            setOcularCalibrationOpen(false);
            setPermissionOpen(false);
            setCourseReady(true);
            setCalibrationReuseNotice(reused.valid_until
              ? `Calibración anterior verificada por el servidor y reutilizada hasta ${new Date(reused.valid_until).toLocaleString()}.`
              : "Calibración anterior verificada por el servidor y reutilizada para esta sesión.");
            return;
          } catch {
            clearOcularCalibrationReuse(window.localStorage);
          }
        }
      }
      const calibrationStillValid =
        ocularValidationSummary?.calibration.status === "ready" &&
        calibratedContextRef.current?.courseId === courseId &&
        calibratedContextRef.current?.cameraId === resolvedCameraId;
      if (calibrationStillValid) {
        if (RESEARCH_SESSION_CALIBRATION_REQUIRED && sessionId) {
          const confirmed = await apiFetch<{ ready: boolean; calibration_version: string }>(
            `/api/research-calibrations/?session_id=${sessionId}`,
            {},
            token,
          );
          if (!confirmed.ready || confirmed.calibration_version !== OCULAR_CALIBRATION_VERSION) {
            throw new Error("El servidor no confirmó una calibración vigente para esta sesión.");
          }
        }
        calibrationActiveRef.current = false;
        setOcularCalibrationOpen(false);
        setPermissionOpen(false);
        setCourseReady(true);
      } else {
        resetOcularValidation();
        calibrationCameraIdRef.current = resolvedCameraId;
        setCourseReady(false);
        setPermissionOpen(false);
        setOcularCalibrationOpen(true);
      }
    } catch (err) {
      console.error("[requestCamera] No se habilitó la cámara:", err instanceof Error ? err.message : err);
      stopCamera();
      calibratedContextRef.current = null;
      setPermissionSettings((current) => ({ ...current, enableCamera: false }));
      setCourseReady(false);
      setOcularCalibrationOpen(false);
      setPermissionOpen(true);
      setCameraError(cameraFailureMessage(err));
    } finally {
      setCameraRequestBusy(false);
    }
  };

  const persistProgressNow = async (
    lessonId = progressRef.current?.last_lesson_id ?? selectedLessonId,
    completedId?: number,
    quiz?: { score: number },
  ) => {
    if (!token || !enrollmentId || !lessonId || !sortedLessons.length) return true;

    const prior = progressRef.current;
    const completed = new Set(prior?.completed_lesson_ids);
    if (completedId !== undefined) completed.add(completedId);
    const ids = sortedLessons.filter((lesson) => completed.has(lesson.id)).map((lesson) => lesson.id);
    const timestamp = new Date(Math.max(Date.now(), (Date.parse(prior?.updated_at ?? "") || 0) + 1)).toISOString();
    const progress: CourseProgress = {
      last_lesson_id: lessonId,
      completed_lesson_ids: ids,
      updated_at: timestamp,
    };
    progressRef.current = progress;
    if (completedId !== undefined) setCompletedLessonIds(ids);

    if (progressKey) {
      try {
        localStorage.setItem(progressKey, JSON.stringify(progress));
      } catch {
        // Some browser configurations disallow local storage. The API remains authoritative.
      }
    }

    const courseComplete = !enrollmentCompleted && ids.length === sortedLessons.length;
    try {
      const saved = await apiFetch<EnrollmentApi>(
        `/api/enrollments/${enrollmentId}/`,
        {
          method: "PATCH",
          keepalive: true,
          body: JSON.stringify({
            ...(courseComplete ? { status: "completed" } : {}),
            enrollment_data: {
              ...progress,
              ...(courseComplete ? { completed_at: timestamp } : {}),
              ...(quiz ? { last_quiz_score: quiz.score, last_quiz_at: timestamp } : {}),
            },
          }),
        },
        token,
      );
      if (progressRef.current === progress) {
        setProgressError(null);
        const merged = restoreCourseProgress(sortedLessons.map(({ id }) => id), saved.enrollment_data, progress, false);
        progressRef.current = merged;
        setCompletedLessonIds(merged.completed_lesson_ids);
      }
      return true;
    } catch {
      if (progressRef.current === progress) setProgressError("No se pudo sincronizar el progreso con el servidor. Se reintentará al reanudar o al terminar la sesión.");
      return false;
    }
  };

  const selectLesson = (lessonId: number) => {
    setSelectedLessonId(lessonId);
    void persistProgressNow(lessonId);
  };
  const startStudy = async () => {
    if (startStudyPending.current || !token || !sessionId || pageIsHidden()) return;
    if (studyStateRef.current !== "ready" && studyStateRef.current !== "paused") return;
    setStudyError(null);
    startStudyPending.current = true;
    setStudyStarting(true);
    const generation = cameraGenerationRef.current;
    const stillHere = () => generation === cameraGenerationRef.current && !pageIsHidden();
    try {
      if (permissionSettings.enableCamera || RESEARCH_SESSION_CALIBRATION_REQUIRED) {
        const consent = await getConsentStatus(token);
        if (!stillHere()) return;
        if (!consent.capture_allowed || consent.current_version !== consentVersionRef.current ||
            (permissionSettings.researchUse && !consent.purposes?.research?.granted)) {
          setConsentStatus(consent);
          setCameraError("Revisa los permisos antes de reanudar el estudio.");
          setPermissionOpen(true);
          return;
        }
        if (RESEARCH_SESSION_CALIBRATION_REQUIRED) {
          const calibration = await apiFetch<{ ready: boolean; calibration_version: string }>(
            `/api/research-calibrations/?session_id=${sessionId}`, {}, token,
          );
          if (!stillHere()) return;
          if (!calibration.ready || calibration.calibration_version !== OCULAR_CALIBRATION_VERSION ||
              !calibratedContextRef.current) {
            setCourseReady(false);
            setCameraError("Vuelve a validar la calibración antes de comenzar.");
            setPermissionOpen(true);
            return;
          }
        }
      }
      setStudyPhase("studying");
      if (progressError) void persistProgressNow();
    } catch (error) {
      setStudyError(error instanceof Error ? error.message : "No se pudo iniciar la sesión de estudio.");
    } finally {
      startStudyPending.current = false;
      setStudyStarting(false);
    }
  };

  const pauseStudy = () => {
    setStudyPhase("paused");
    stopCamera();
    void persistContentView();
    void persistProgressNow();
  };

  const endStudy = async () => {
    if (studyStateRef.current === "ending") return;
    setStudyPhase("ending");
    setStudyError(null);
    stopCamera();
    try {
      await persistContentView();
      const saved = await persistProgressNow();
      if (!saved) throw new Error("No se pudo confirmar el guardado del progreso. Intenta terminar de nuevo.");
      if (token && sessionRef.current) {
        sessionEndedAtRef.current ??= new Date().toISOString();
        await apiFetch(`/api/sessions/${sessionRef.current}/`, {
          method: "PATCH",
          body: JSON.stringify({ ended_at: sessionEndedAtRef.current }),
          keepalive: true,
        }, token);
        sessionRef.current = null;
        setSessionId(null);
      }
      router.push("/student");
    } catch (error) {
      setStudyPhase("paused");
      setStudyError(error instanceof Error ? error.message : "No se pudo terminar la sesión. Intenta de nuevo.");
    }
  };

  const downloadPdf = async (materialId: number, title: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/course-materials/${materialId}/download/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title || "documento"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmitQuiz = async () => {
    const questions = currentMaterial?.metadata.questions;
    if (!questions?.length) return;
    setQuizError(null);
    setQuizNotice(null);

    if (Object.keys(quizAnswers).length !== questions.length) {
      setQuizError("Responde todas las preguntas antes de enviar la evaluación.");
      return;
    }
    if (!token || !sessionId || !userId || !currentMaterial) {
      setQuizError("No existe una sesión activa para calificar la evaluación.");
      return;
    }

    try {
      const result = await apiFetch<{
        attempt_id: number;
        score: number;
        correct: number;
        total: number;
        passing_score: number;
        passed: boolean;
      }>(
        `/api/course-materials/${currentMaterial.id}/submit/`,
        {
          method: "POST",
          body: JSON.stringify({
            session_id: sessionId,
            answers: questions.map((_, index) => quizAnswers[index]),
          }),
        },
        token
      );
      setQuizScore(result.score);
      setQuizCorrectCount(result.correct);
      setQuizSubmitted(true);
      if (selectedLessonId) {
        const saved = await persistProgressNow(selectedLessonId, selectedLessonId, { score: result.score });
        if (saved && !enrollmentCompleted && new Set([...completedLessonIds, selectedLessonId]).size === sortedLessons.length) {
          if (studyStateRef.current === "studying") pauseStudy();
          setCourseCompletedOpen(true);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo guardar la evaluación";
      setQuizError(msg);
    }
  };

  const goToNextLesson = async () => {
    if (currentLessonIndex === -1 || !selectedLessonId) return;
    const next = sortedLessons[currentLessonIndex + 1];
    if (next) setSelectedLessonId(next.id);
    const saved = await persistProgressNow(next?.id ?? selectedLessonId, selectedLessonId);
    if (saved && !enrollmentCompleted && new Set([...completedLessonIds, selectedLessonId]).size === sortedLessons.length) {
      if (studyStateRef.current === "studying") pauseStudy();
      setCourseCompletedOpen(true);
    }
  };

  const hasNextLesson = currentLessonIndex >= 0 && currentLessonIndex < sortedLessons.length - 1;
  const selectOcularValidationPhase = (phase: OcularValidationPhase) => {
    ocularValidationRef.current ||= new OcularLocalValidationSession();
    setOcularValidationPhase(phase);
    setOcularValidationSummary(ocularValidationRef.current.selectPhase(phase));
  };

  const resetOcularValidation = () => {
    calibratedContextRef.current = null;
    calibrationCameraIdRef.current = selectedCameraId;
    calibrationActiveRef.current = true;
    calibrationStartedAtRef.current = Date.now();
    setCalibrationSubmitError(null);
    ocularValidationRef.current ||= new OcularLocalValidationSession();
    ocularValidationRef.current.reset();
    setOcularValidationPhase("frontal");
    setOcularValidationSummary(ocularValidationRef.current.selectPhase("frontal"));
  };

  const continueWithoutCamera = () => {
    stopCamera();
    calibratedContextRef.current = null;
    calibrationActiveRef.current = false;
    if (typeof window !== "undefined") clearOcularCalibrationReuse(window.localStorage);
    if (token) void revokeCaptureConsent(token).catch(() => undefined);
    consentVersionRef.current = null;
    setPermissionSettings((current) => ({
      ...current,
      enableCamera: false,
      enableAttentionTracking: false,
      saveAnalytics: false,
    }));
    setOcularCalibrationOpen(false);
    setPermissionOpen(false);
    setCourseReady(!RESEARCH_SESSION_CALIBRATION_REQUIRED);
    if (RESEARCH_SESSION_CALIBRATION_REQUIRED) router.push("/student");
  };

  const completeOcularCalibration = async () => {
    if (ocularValidationSummary?.calibration.status !== "ready") return;
    setCalibrationSubmitting(true);
    setCalibrationSubmitError(null);
    try {
      if (RESEARCH_SESSION_CALIBRATION_REQUIRED) {
        if (!token || !sessionId) throw new Error("No existe una sesión activa para registrar la calibración.");
        const calibration = ocularValidationSummary.calibration;
        const accepted = await apiFetch<{
          ready: boolean;
          reuse_token: string | null;
          valid_until: string | null;
          calibration_version: string;
        }>(
          "/api/research-calibrations/",
          {
            method: "POST",
            body: JSON.stringify({
              session_id: sessionId,
              calibration_version: OCULAR_CALIBRATION_VERSION,
              execution_profile: edgeProfileControllerRef.current?.current || edgeProfile,
              sample_counts: calibration.counts,
              quality: {
                status: calibration.status,
                directional_separation: calibration.directional_separation,
                center_drift: calibration.center_drift,
                center_is_between_directions: calibration.center_is_between_directions,
              },
              duration_ms: Math.max(1000, Date.now() - calibrationStartedAtRef.current),
            }),
          },
          token,
        );
        const confirmed = await apiFetch<{ ready: boolean; calibration_version: string }>(
          `/api/research-calibrations/?session_id=${sessionId}`,
          {},
          token,
        );
        if (!accepted.ready || !confirmed.ready || confirmed.calibration_version !== OCULAR_CALIBRATION_VERSION) {
          throw new Error("El servidor no confirmó la calibración para esta sesión.");
        }
        if (
          userId !== null &&
          typeof window !== "undefined" &&
          accepted.reuse_token &&
          accepted.valid_until
        ) {
          writeOcularCalibrationReuse(window.localStorage, {
            participant_id: userId,
            camera_id: calibrationCameraIdRef.current || selectedCameraId,
            calibration_version: accepted.calibration_version,
            reuse_token: accepted.reuse_token,
            valid_until: accepted.valid_until,
          });
        }
      }
      calibratedContextRef.current = {
        courseId,
        cameraId: calibrationCameraIdRef.current || selectedCameraId,
      };
      calibrationActiveRef.current = false;
      stopCamera();
      setOcularCalibrationOpen(false);
      setCourseReady(true);
      setCalibrationReuseNotice(null);
    } catch (error) {
      setCalibrationSubmitError(error instanceof Error ? error.message : "No se pudo validar la calibración.");
      setCourseReady(false);
    } finally {
      setCalibrationSubmitting(false);
    }
  };

  const courseAccessReady = enrollmentCompleted || !RESEARCH_SESSION_CALIBRATION_REQUIRED || courseReady;

  return (
    <main className="min-h-screen bg-muted">
      {courseAccessReady ? (
        <>
      <TooltipProvider>
        <div className="fixed top-4 right-4 z-50">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowCameraSettings((prev) => !prev)}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 shadow-lg transition-shadow hover:shadow-xl"
              >
                <div className="relative">
                  <Camera
                    className={`h-4 w-4 ${cameraRunning ? "text-success" : "text-muted-foreground"}`}
                  />
                  <div
                    className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ${
                      cameraRunning ? "bg-success" : "bg-muted-foreground"
                    }`}
                  />
                </div>
                <span
                  className={`text-sm ${cameraRunning ? "text-success" : "text-muted-foreground"}`}
                >
                  {cameraRunning ? "Activa" : "Inactiva"}
                </span>
                <SettingsIcon className="h-3 w-3 text-muted-foreground" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="text-sm">
                {cameraRunning
                  ? "Cámara activa. Haz clic para revisar su configuración."
                  : "Cámara inactiva. Haz clic para revisar las decisiones de privacidad."}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>

      {showCameraSettings && (
        <div className="fixed right-4 top-20 z-50 w-96 rounded-xl border border-border bg-card p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              Configuración de cámara
            </h3>
            <button
              onClick={() => setShowCameraSettings(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Cerrar configuración"
            >
              ×
            </button>
          </div>
          <div className="space-y-4">
            {cameraError && (
              <p role="alert" className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">
                {cameraError}
              </p>
            )}
            {permissionSettings.enableCamera && availableCameras.length > 0 && (
              <label className="block rounded-lg bg-muted p-3">
                <span className="block text-sm mb-2">Cámara seleccionada</span>
                <select
                  value={selectedCameraId}
                  onChange={(event) => {
                    if (event.target.value === selectedCameraId) return;
                    if (studyStateRef.current === "studying") pauseStudy();
                    stopCamera();
                    calibratedContextRef.current = null;
                    resetOcularValidation();
                    calibrationCameraIdRef.current = event.target.value;
                    setCourseReady(false);
                    setOcularCalibrationOpen(true);
                    setShowCameraSettings(false);
                    setSelectedCameraId(event.target.value);
                  }}
                  className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm"
                >
                  {availableCameras.map((camera) => (
                    <option key={camera.deviceId} value={camera.deviceId}>{camera.label}</option>
                  ))}
                </select>
              </label>
            )}
            {[
              { label: "Cámara activa", value: cameraRunning },
              { label: "Procesamiento local", value: permissionSettings.enableAttentionTracking },
              { label: "Datos derivados", value: permissionSettings.saveAnalytics },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-lg bg-muted p-3">
                <div className="flex-1">
                  <div className="text-sm mb-1">{item.label}</div>
                  <p className="text-xs text-muted-foreground">Estado actual</p>
                </div>
                <div className={`h-3 w-3 rounded-full ${item.value ? "bg-success" : "bg-muted-foreground"}`} />
              </div>
            ))}
          </div>
          <div className="mt-6 pt-4 border-t">
            <Button variant="outline" size="sm" className="w-full" onClick={() => {
              if (studyStateRef.current === "studying") pauseStudy();
              setCourseReady(false);
              setPermissionOpen(true);
              setShowCameraSettings(false);
            }}>
              Cambiar configuración
            </Button>
          </div>
          {token && (
            <div className="mt-4 border-t pt-4">
              <DemographicResearchCard token={token} />
            </div>
          )}
        </div>
      )}

      <div className="sticky top-0 z-10 border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={endStudy}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Volver
              </Button>
              <div>
                <h1 className="text-xl">{courseTitle}</h1>
                <p className="text-sm text-muted-foreground">{selectedLesson?.title || "Selecciona una lección"}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm text-muted-foreground">
                Lección {currentLessonIndex + 1} de {sortedLessons.length || 1}
              </div>
            </div>
          </div>
        {!enrollmentCompleted && !permissionOpen && !ocularCalibrationOpen && sessionId !== null && (
          <section aria-label="Controles de la sesión de estudio" className="mt-3 border-t pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={startStudy} disabled={studyStarting || studyState === "studying" || studyState === "ending"}>
                <Play className="size-4" aria-hidden="true" />
                {studyStarting ? "Verificando…" : studyState === "paused" ? "Reanudar" : "Iniciar"}
              </Button>
              <Button size="sm" variant="outline" onClick={pauseStudy} disabled={studyState !== "studying"}>
                <Pause className="size-4" aria-hidden="true" /> Pausar
              </Button>
              <Button size="sm" variant="outline" onClick={endStudy} disabled={studyState === "ending"}>
                <Square className="size-4" aria-hidden="true" /> Terminar sesión
              </Button>
              <p role="status" className="text-sm text-muted-foreground">
                {studyState === "studying" ? "Estudio en curso" : studyState === "paused" ? "Sesión en pausa" : studyState === "ending" ? "Guardando y cerrando…" : "Lista para iniciar"}
              </p>
            </div>
            {studyError && <p role="alert" className="mt-2 text-sm text-destructive">{studyError}</p>}
            {cameraError && <p role="alert" className="mt-2 text-sm text-destructive">{cameraError}</p>}
          </section>
        )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {progressError && <p role="alert" className="mb-4 text-sm text-destructive">{progressError}</p>}
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            {loading && <p className="text-sm text-muted-foreground">Cargando contenidos…</p>}
            {error && <p className="text-sm text-destructive">{error}</p>}

            {interventionSuggestion && (
              <section
                className="mb-5 rounded-xl border border-secondary/30 bg-secondary/10 p-5 text-foreground"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-semibold">Sugerencia opcional basada en señales observables</h2>
                    <p className="mt-1">{interventionSuggestion.message}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{interventionSuggestion.explanation}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Esta sugerencia no mide directamente un estado cognitivo.</p>
                  </div>
                  <button
                    type="button"
                    className="rounded border border-secondary/30 bg-card px-3 py-1 text-sm"
                    onClick={() => setInterventionSuggestion(null)}
                    aria-label="Ignorar sugerencia"
                  >
                    Ignorar
                  </button>
                </div>
              </section>
            )}

            {!currentMaterial && !loading && (
              <div className="rounded-xl bg-card p-8 text-muted-foreground shadow-sm">
                No hay contenidos disponibles para esta lección.
              </div>
            )}

            {currentMaterial?.materialType === "pdf" && (
              <div className="overflow-hidden rounded-xl bg-card shadow-sm">
                <div className="flex items-center justify-between border-b bg-muted p-4">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-primary" />
                    <span>Documento PDF</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      Tiempo de lectura: {Math.floor(readingTime / 60)}:{String(readingTime % 60).padStart(2, "0")}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadPdf(currentMaterial.id, currentMaterial.title)}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Descargar
                    </Button>
                  </div>
                </div>

                <div className="bg-card" style={{ minHeight: "600px" }}>
                  {pdfData ? (
                    <PdfCanvasViewer data={pdfData} title={currentMaterial.title || "Documento PDF"} />
                  ) : (
                    <div className="p-6 text-sm text-muted-foreground">Cargando PDF…</div>
                  )}
                </div>

                <div className="border-t bg-primary/10 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <span>Lectura en curso</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary" />
                        <span>Tiempo: {Math.floor(readingTime / 60)}:{String(readingTime % 60).padStart(2, "0")}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {currentMaterial?.materialType === "video" && (
              <div className="overflow-hidden rounded-xl bg-card shadow-sm">
                <div className="relative aspect-video bg-aten-bg-dark">
                  {currentMaterial.url ? (
                    <iframe
                      src={toYoutubeEmbed(currentMaterial.url)}
                      className="absolute inset-0 w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title={currentMaterial.title}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-[var(--aten-text-dark)]">
                      <Play className="w-20 h-20 opacity-50" />
                    </div>
                  )}

                </div>

                <div className="flex items-center justify-between bg-aten-bg-dark px-4 py-3 text-sm text-[var(--aten-text-dark)]">
                  <div className="flex items-center gap-2">
                    <Play className="w-4 h-4" />
                    Video en reproducción (YouTube)
                  </div>
                  <div className="flex items-center gap-2 text-[var(--aten-text-muted-dark)]">
                    <Volume2 className="w-4 h-4" />
                    <Maximize className="w-4 h-4" />
                  </div>
                </div>

              </div>
            )}

            {currentMaterial?.materialType === "test" && (
              <div className="rounded-xl bg-card p-8 shadow-sm">
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <ClipboardCheck className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-2xl">Evaluación del módulo</h2>
                    <p className="text-muted-foreground">El docente publicará las preguntas aquí.</p>
                  </div>
                </div>
                {currentMaterial.metadata?.questions?.length ? (
                  <div className="space-y-6">
                    {currentMaterial.metadata.questions.map((q, index: number) => (
                      <div key={q.id || index} className="border-b border-border pb-5">
                        <div className="text-sm text-muted-foreground">Pregunta {index + 1}</div>
                        <p className="mt-1 text-base text-foreground">{q.question}</p>
                        <div className="mt-3 space-y-2">
                          {(q.options || []).map((opt: string, optIndex: number) => (
                            <button
                              key={optIndex}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [index]: optIndex }))}
                              className={`w-full text-left px-4 py-2 rounded-lg border transition ${
                                quizAnswers[index] === optIndex
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-muted hover:border-primary/40"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        onClick={handleSubmitQuiz}
                        disabled={enrollmentCompleted || quizSubmitted || Object.keys(quizAnswers).length !== currentMaterial.metadata.questions.length}
                      >
                        Enviar evaluación
                      </Button>
                      <Button variant="outline" onClick={endStudy}>
                        Volver al inicio
                      </Button>
                      {quizScore !== null && (
                        <div className="rounded-lg border border-border bg-muted px-4 py-3 text-sm">
                          <div className={quizScore >= Number(currentMaterial.metadata?.passing_score ?? 70) ? "font-semibold text-success" : "font-semibold text-warning"}>
                            Calificación: {quizScore}% · {quizCorrectCount ?? 0} de {currentMaterial.metadata.questions.length} correctas
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {quizScore >= Number(currentMaterial.metadata?.passing_score ?? 70)
                              ? "Resultado aprobado"
                              : `Se requiere ${Number(currentMaterial.metadata?.passing_score ?? 70)}% para aprobar`}
                          </div>
                        </div>
                      )}
                      {quizNotice && <span className="text-sm text-muted-foreground">{quizNotice}</span>}
                      {quizError && <span className="text-sm text-destructive">{quizError}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    No hay preguntas disponibles aún para esta lección.
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="lg:col-span-1">
            <div className="sticky top-24 overflow-hidden rounded-xl bg-card shadow-sm">
              <div className="p-6 border-b">
                <h3 className="mb-2">Contenido del curso</h3>
                <p className="text-sm text-muted-foreground">
                  {completedLessons} de {sortedLessons.length} completadas
                </p>
              </div>

              <div className="divide-y">
                {groupedLessons.map((group) => (
                  <div key={group.id}>
                    <button
                      className="flex w-full items-center justify-between bg-muted px-4 py-3 text-xs uppercase tracking-wide text-muted-foreground"
                      onClick={() =>
                        setOpenModules((prev) => ({
                          ...prev,
                          [group.id]: !prev[group.id],
                        }))
                      }
                    >
                      <span>{group.title}</span>
                      {openModules[group.id] ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                    {openModules[group.id] &&
                      group.lessons.map((lesson) => (
                        <button
                          key={lesson.id}
                          onClick={() => selectLesson(lesson.id)}
                          className={`w-full p-4 text-left transition-colors hover:bg-muted ${
                            lesson.id === selectedLessonId ? "bg-primary/10" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                lesson.completed
                                  ? "bg-success/10"
                                  : lesson.id === selectedLessonId
                                    ? "bg-primary/10"
                                    : "bg-muted"
                              }`}
                            >
                              {lesson.completed ? (
                                <CheckCircle2 className="h-4 w-4 text-success" />
                              ) : lesson.materialType === "pdf" ? (
                                <FileText
                                  className={`h-4 w-4 ${lesson.id === selectedLessonId ? "text-primary" : "text-muted-foreground"}`}
                                />
                              ) : lesson.materialType === "video" ? (
                                <Video
                                  className={`h-4 w-4 ${lesson.id === selectedLessonId ? "text-primary" : "text-muted-foreground"}`}
                                />
                              ) : (
                                <ClipboardCheck
                                  className={`h-4 w-4 ${lesson.id === selectedLessonId ? "text-primary" : "text-muted-foreground"}`}
                                />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm mb-1 truncate">{lesson.title}</div>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Clock className="w-3 h-3" />
                                {lesson.duration}
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                  </div>
                ))}
              </div>

              <div className="border-t bg-muted p-6">
                <Button className="w-full" onClick={goToNextLesson} disabled={!selectedLessonId || (!hasNextLesson && completedLessonIds.includes(selectedLessonId)) || (currentMaterial?.materialType === "test" && !completedLessonIds.includes(selectedLessonId))}>
                  {hasNextLesson ? "Completar y avanzar" : selectedLessonId && completedLessonIds.includes(selectedLessonId) ? "Completada" : "Marcar como completada"}
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>
        </>
      ) : (
        <section data-testid="course-access-gate" className="flex min-h-screen items-center justify-center bg-aten-bg-dark px-6 text-[var(--aten-text-dark)]">
          <div className="max-w-lg rounded-2xl border border-border/30 bg-card/10 p-8 text-center shadow-2xl backdrop-blur">
            <Shield className="mx-auto mb-4 h-10 w-10 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-semibold">Preparando el acceso al curso</h1>
            <p className="mt-3 text-sm leading-6 text-[var(--aten-text-muted-dark)]">
              El contenido permanecerá bloqueado hasta que el servidor confirme la sesión y la calibración ocular requerida para este piloto.
            </p>
            {sessionPreparationError && (
              <p role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {sessionPreparationError}
              </p>
            )}
          </div>
        </section>
      )}

      <video ref={videoRef} style={{ display: "none" }} />

      {courseAccessReady && calibrationReuseNotice && (
        <div role="status" className="fixed bottom-4 left-1/2 z-40 w-[min(92vw,44rem)] -translate-x-1/2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-foreground shadow-lg">
          {calibrationReuseNotice}
        </div>
      )}

      <OcularCalibrationScreen
        open={ocularCalibrationOpen}
        phase={ocularValidationPhase}
        summary={ocularValidationSummary}
        cameraError={cameraError}
        submitError={calibrationSubmitError}
        submitting={calibrationSubmitting}
        researchSessionRequired={RESEARCH_SESSION_CALIBRATION_REQUIRED}
        onSelectPhase={selectOcularValidationPhase}
        onReset={resetOcularValidation}
        onComplete={completeOcularCalibration}
        onContinueWithoutCamera={continueWithoutCamera}
      />

      {permissionOpen && (
        <CameraPermissionModal
          key={[
            consentStatus?.current_version || "pending",
            consentStatus?.purposes?.local_processing?.granted ? "local" : "no-local",
            consentStatus?.purposes?.derived_persistence?.granted ? "derived" : "no-derived",
            consentStatus?.purposes?.research?.granted ? "research" : "no-research",
          ].join(":")}
          consentStatus={consentStatus}
          researchSessionRequired={RESEARCH_SESSION_CALIBRATION_REQUIRED}
          cameraError={cameraError}
          sessionError={sessionPreparationError}
          sessionReady={sessionId !== null}
          sessionPreparing={sessionPreparing}
          submitting={cameraRequestBusy}
          onAllow={(settings) => requestCamera(settings)}
          onDeny={async () => {
            stopCamera();
            if (token) await revokeCaptureConsent(token).catch(() => undefined);
            consentVersionRef.current = null;
            calibratedContextRef.current = null;
            calibrationActiveRef.current = false;
            if (typeof window !== "undefined") clearOcularCalibrationReuse(window.localStorage);
            setPermissionSettings((current) => ({ ...current, enableCamera: false }));
            setPermissionOpen(false);
            setCourseReady(!RESEARCH_SESSION_CALIBRATION_REQUIRED);
            if (RESEARCH_SESSION_CALIBRATION_REQUIRED) router.push("/student");
          }}
        />
      )}

      <Dialog open={courseCompletedOpen} onOpenChange={setCourseCompletedOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" />
              Curso completado
            </DialogTitle>
            <DialogDescription>
              Todas tus lecciones quedaron marcadas como completadas.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-foreground">
            {courseTitle}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCourseCompletedOpen(false)}>
              Cerrar
            </Button>
            <Button onClick={endStudy}>Ir al panel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

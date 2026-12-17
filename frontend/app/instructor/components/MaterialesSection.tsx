
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Upload,
  FileText,
  Video,
  ClipboardList,
  Plus,
  Trash2,
  Download,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Library,
  Layers,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { apiFetch } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type {
  AiSourceApi,
  CourseApi,
  CourseLessonApi,
  CourseMaterialApi,
  CourseModuleApi,
  MaterialMetadata,
  QuizQuestion,
} from "../../lib/api-types";

type MaterialType = "pdf" | "video" | "test";

type MaterialForm = {
  title: string;
  description: string;
  type: MaterialType;
  url: string;
  courseId: string;
  moduleId: string;
  lessonId: string;
};

type CourseMeta = {
  thumbnail: string;
  level: string;
  field: string;
  modules: ModuleBlock[];
  totalLessons: number;
  totalDurationHours: number;
};

type CourseItem = {
  id: number;
  title: string;
  description: string;
};

type ModuleBlock = {
  id: string;
  name: string;
  lessons: number;
  tests: number;
  durationMinutes: number;
};

type CourseModule = {
  id: number;
  title: string;
  order: number;
  durationMinutes: number;
  courseId: number;
  courseTitle: string;
};

type CourseLesson = {
  id: number;
  title: string;
  order: number;
  moduleId: number;
  moduleTitle: string;
  courseId: number;
};

type CourseMaterial = {
  id: number;
  title: string;
  description: string;
  materialType: MaterialType;
  url: string;
  metadata: MaterialMetadata;
  lessonId: number;
  lessonTitle: string;
  moduleId: number;
  moduleTitle: string;
  courseId: number;
  courseTitle: string;
  createdAt: string;
};

type QuizImportDocument = MaterialMetadata & {
  title?: string;
  description?: string;
};

const isModuleTestLesson = (title: string) => {
  const normalized = (title || "").toLowerCase();
  return normalized.startsWith("prueba ") || normalized.startsWith("test ");
};

const isFinalExamLesson = (title: string) => (title || "").toLowerCase().includes("examen final");

export function MaterialesSection() {
  const { token } = useAuth();
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("all");
  const [selectedType, setSelectedType] = useState<MaterialType | "all">("all");
  const [manageCourseId, setManageCourseId] = useState("");
  const [archivedCourses, setArchivedCourses] = useState<CourseApi[]>([]);
  const [updatingCourse, setUpdatingCourse] = useState(false);
  const [youtubePreview, setYoutubePreview] = useState("");
  const [status, setStatus] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQuestions, setAiQuestions] = useState<QuizQuestion[]>([]);
  const [aiSourcesOpen, setAiSourcesOpen] = useState(false);
  const [aiSources, setAiSources] = useState<AiSourceApi[]>([]);
  const sourceTypeLabels: Record<string, string> = {
    pdf: "PDF",
    video: "Video",
    lesson: "Lección",
    course: "Curso",
    module: "Módulo",
  };
  const sourceTypeIcons: Record<string, React.ReactElement> = {
    pdf: <FileText className="h-4 w-4 text-secondary" />,
    video: <Video className="h-4 w-4 text-primary" />,
    lesson: <BookOpen className="h-4 w-4 text-success" />,
    course: <Library className="h-4 w-4 text-warning" />,
    module: <Layers className="h-4 w-4 text-primary" />,
  };
  const [aiDifficulty, setAiDifficulty] = useState("media");
  const [aiNumQuestions, setAiNumQuestions] = useState(20);
  const [aiContext, setAiContext] = useState("");
  const [aiTargetCourseId, setAiTargetCourseId] = useState("");
  const [aiTargetModuleId, setAiTargetModuleId] = useState("");
  const [aiTargetTestId, setAiTargetTestId] = useState("");

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [courseModules, setCourseModules] = useState<CourseModule[]>([]);
  const [courseLessons, setCourseLessons] = useState<CourseLesson[]>([]);
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [moduleTestDrafts, setModuleTestDrafts] = useState<Record<number, number>>({});
  const [finalExamEnabled, setFinalExamEnabled] = useState(false);

  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseDesc, setNewCourseDesc] = useState("");
  const [newCourseThumb, setNewCourseThumb] = useState("");
  const [newCourseField, setNewCourseField] = useState("");
  const [newCourseLevel, setNewCourseLevel] = useState("Basico");
  const [modulesDraft, setModulesDraft] = useState<ModuleBlock[]>([
    { id: crypto.randomUUID(), name: "Modulo 1", lessons: 4, tests: 1, durationMinutes: 120 },
  ]);

  const [formData, setFormData] = useState<MaterialForm>({
    title: "",
    description: "",
    type: "pdf",
    url: "",
    courseId: "",
    moduleId: "",
    lessonId: "",
  });
  const [filePdf, setFilePdf] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string>("");
  const [editingMaterial, setEditingMaterial] = useState<CourseMaterial | null>(null);
  const [quizImport, setQuizImport] = useState<QuizImportDocument | null>(null);
  const [quizImportFileName, setQuizImportFileName] = useState("");
  const [quizImportError, setQuizImportError] = useState("");

  const totalLessons = useMemo(
    () => modulesDraft.reduce((acc, m) => acc + (m.lessons || 0), 0),
    [modulesDraft]
  );
  const totalDuration = useMemo(
    () => modulesDraft.reduce((acc, m) => acc + (m.durationMinutes || 0), 0),
    [modulesDraft]
  );
  const refreshData = useCallback(async () => {
    if (!token) return;
    try {
      const [coursesData, modulesData, lessonsData, materialsData] = await Promise.all([
        apiFetch<CourseApi[]>("/api/courses/?include_archived=true", {}, token),
        apiFetch<CourseModuleApi[]>("/api/course-modules/", {}, token),
        apiFetch<CourseLessonApi[]>("/api/course-lessons/", {}, token),
        apiFetch<CourseMaterialApi[]>("/api/course-materials/", {}, token),
      ]);

      const managedCourses = coursesData || [];
      const filteredCourses = managedCourses.filter((course) => course.is_active);
      setArchivedCourses(managedCourses.filter((course) => !course.is_active));

      const mappedModules: CourseModule[] = (modulesData || [])
        .filter((m) => Boolean(m.course))
        .map((m) => ({
          id: m.id,
          title: m.title,
          order: m.order || 0,
          durationMinutes: Math.round((m.duration_hours || 0) * 60),
          courseId: m.course.id,
          courseTitle: m.course.title || "Curso",
        }));

      const mappedLessons: CourseLesson[] = (lessonsData || [])
        .filter((l) => Boolean(l.module && l.module.course))
        .map((l) => ({
          id: l.id,
          title: l.title,
          order: l.order || 0,
          moduleId: l.module.id,
          moduleTitle: l.module.title || "Modulo",
          courseId: l.module.course.id,
        }));

      const mappedMaterials: CourseMaterial[] = (materialsData || [])
        .filter((mat) => Boolean(mat.lesson && mat.lesson.module && mat.lesson.module.course))
        .map((mat) => ({
          id: mat.id,
          title: mat.title,
          description: mat.description || "",
          materialType: mat.material_type as MaterialType,
          url: mat.url || "",
          metadata: mat.metadata || {},
          lessonId: mat.lesson.id,
          lessonTitle: mat.lesson.title || "Leccion",
          moduleId: mat.lesson.module.id,
          moduleTitle: mat.lesson.module.title || "Modulo",
          courseId: mat.lesson.module.course.id,
          courseTitle: mat.lesson.module.course.title || "Curso",
          createdAt: mat.created_at || "",
        }));

      setCourses(filteredCourses);
      setCourseModules(mappedModules);
      setCourseLessons(mappedLessons);
      setMaterials(mappedMaterials);

      const firstCourseId = filteredCourses[0] ? String(filteredCourses[0].id) : "";
      const isActiveCourse = (id: string) => filteredCourses.some((course) => String(course.id) === id);
      setFormData((previous) => isActiveCourse(previous.courseId) ? previous : {
        ...previous, courseId: firstCourseId, moduleId: "", lessonId: "",
      });
      setAiTargetCourseId((previous) => isActiveCourse(previous) ? previous : firstCourseId);
      setManageCourseId((previous) => isActiveCourse(previous) ? previous : firstCourseId);
      setSelectedCourseId((previous) => isActiveCourse(previous) ? previous : "all");
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("instructor_material_course_id");
    if (saved) {
      setManageCourseId(saved);
      setSelectedCourseId(saved);
      setFormData((prev) => ({ ...prev, courseId: saved }));
    }
  }, []);

  const moduleOptions = useMemo(() => {
    if (!formData.courseId) return [];
    return courseModules
      .filter((m) => String(m.courseId) === formData.courseId)
      .map((m) => ({ id: String(m.id), label: m.title }));
  }, [courseModules, formData.courseId]);

  const lessonOptions = useMemo(() => {
    if (!formData.moduleId) return [];
    return courseLessons
      .filter((l) => String(l.moduleId) === formData.moduleId)
      .map((l) => ({ id: String(l.id), label: l.title }));
  }, [courseLessons, formData.moduleId]);

  const aiModuleOptions = useMemo(() => {
    if (!aiTargetCourseId) return [];
    return courseModules
      .filter((m) => String(m.courseId) === aiTargetCourseId)
      .map((m) => ({ id: String(m.id), label: m.title }));
  }, [courseModules, aiTargetCourseId]);

  const getModuleTestLessons = useCallback((moduleId: number) => {
    return courseLessons
      .filter((l) => l.moduleId === moduleId && isModuleTestLesson(l.title))
      .sort((a, b) => a.order - b.order);
  }, [courseLessons]);

  const getCourseFinalExamLesson = useCallback((courseId: number) => {
    return courseLessons.find((l) => l.courseId === courseId && isFinalExamLesson(l.title));
  }, [courseLessons]);

  const aiTestOptions = useMemo(() => {
    if (!aiTargetModuleId) return [];
    const moduleId = Number(aiTargetModuleId);
    const tests = getModuleTestLessons(moduleId);
    const options = tests.map((t, idx) => ({
      id: `module:${moduleId}:test:${idx + 1}`,
      label: t.title || `Prueba ${idx + 1}`,
      lessonId: t.id,
    }));
    const courseId = Number(aiTargetCourseId || 0);
    const finalExam = courseId ? getCourseFinalExamLesson(courseId) : null;
    if (finalExam) {
      options.push({
        id: `final:${finalExam.id}`,
        label: finalExam.title || "Examen final",
        lessonId: finalExam.id,
      });
    }
    return options;
  }, [aiTargetModuleId, aiTargetCourseId, getCourseFinalExamLesson, getModuleTestLessons]);

  useEffect(() => {
    if (moduleOptions.length && !formData.moduleId) {
      setFormData((prev) => ({ ...prev, moduleId: moduleOptions[0].id }));
    }
  }, [moduleOptions, formData.moduleId]);

  useEffect(() => {
    if (lessonOptions.length && !formData.lessonId) {
      setFormData((prev) => ({ ...prev, lessonId: lessonOptions[0].id }));
    }
  }, [lessonOptions, formData.lessonId]);

  useEffect(() => {
    if (aiModuleOptions.length && !aiTargetModuleId) {
      setAiTargetModuleId(aiModuleOptions[0].id);
    }
  }, [aiModuleOptions, aiTargetModuleId]);

  useEffect(() => {
    if (aiTestOptions.length && !aiTargetTestId) {
      setAiTargetTestId(aiTestOptions[0].id);
    }
  }, [aiTestOptions, aiTargetTestId]);

  useEffect(() => {
    if (!manageCourseId) return;
    const courseId = Number(manageCourseId);
    const courseModuleIds = courseModules.filter((m) => m.courseId === courseId).map((m) => m.id);
    const draft: Record<number, number> = {};
    courseModuleIds.forEach((id) => {
      draft[id] = getModuleTestLessons(id).length;
    });
    setModuleTestDrafts(draft);
    setFinalExamEnabled(Boolean(getCourseFinalExamLesson(courseId)));
  }, [manageCourseId, courseModules, getCourseFinalExamLesson, getModuleTestLessons]);

  const addModuleDraft = () => {
    setModulesDraft((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: `Modulo ${prev.length + 1}`, lessons: 3, tests: 1, durationMinutes: 90 },
    ]);
  };

  const updateModuleDraft = (id: string, field: keyof Omit<ModuleBlock, "id">, value: string | number) => {
    setModulesDraft((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [field]: typeof value === "string" ? value : Number(value) } : m))
    );
  };

  const removeModuleDraft = (id: string) => {
    setModulesDraft((prev) => prev.filter((m) => m.id !== id));
  };

  const moveModuleDraft = (id: string, dir: "up" | "down") => {
    setModulesDraft((prev) => {
      const idx = prev.findIndex((m) => m.id === id);
      if (idx === -1) return prev;
      const swapWith = dir === "up" ? idx - 1 : idx + 1;
      if (swapWith < 0 || swapWith >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swapWith]] = [copy[swapWith], copy[idx]];
      return copy;
    });
  };
  const createCourse = async () => {
    if (!newCourseTitle.trim()) {
      setStatus("Agrega un título de curso");
      return;
    }
    if (!token) {
      setStatus("Debes iniciar sesión");
      return;
    }
    try {
      setStatus("Creando curso...");
      const meta: CourseMeta = {
        thumbnail: newCourseThumb,
        level: newCourseLevel,
        field: newCourseField,
        modules: modulesDraft,
        totalLessons,
        totalDurationHours: totalDuration,
      };
      const created = await apiFetch<CourseApi>(
        "/api/courses/",
        {
          method: "POST",
          body: JSON.stringify({
            title: newCourseTitle,
            description: `${newCourseDesc}\n\n[meta]: ${JSON.stringify(meta)}`,
            is_active: true,
          }),
        },
        token
      );

      for (let i = 0; i < modulesDraft.length; i += 1) {
        const moduleDraft = modulesDraft[i];
        const moduleRes = await apiFetch<CourseModuleApi>(
          "/api/course-modules/",
          {
            method: "POST",
            body: JSON.stringify({
              course_id: created.id,
              title: moduleDraft.name,
              order: i + 1,
              duration_hours: (moduleDraft.durationMinutes || 0) / 60,
            }),
          },
          token
        );
        const lessonsToCreate = Math.max(1, Number(moduleDraft.lessons) || 0);
        for (let j = 0; j < lessonsToCreate; j += 1) {
          await apiFetch(
            "/api/course-lessons/",
            {
              method: "POST",
              body: JSON.stringify({
                module_id: moduleRes.id,
                title: `Leccion ${j + 1}`,
                order: j + 1,
              }),
            },
            token
          );
        }
        const testsToCreate = Math.max(0, Number(moduleDraft.tests) || 0);
        for (let t = 0; t < testsToCreate; t += 1) {
          await apiFetch(
            "/api/course-lessons/",
            {
              method: "POST",
              body: JSON.stringify({
                module_id: moduleRes.id,
                title: `Prueba ${t + 1}`,
                order: lessonsToCreate + t + 1,
              }),
            },
            token
          );
        }
        if (i === modulesDraft.length - 1) {
          await apiFetch(
            "/api/course-lessons/",
            {
              method: "POST",
              body: JSON.stringify({
                module_id: moduleRes.id,
                title: "Examen final",
                order: lessonsToCreate + testsToCreate + 1,
              }),
            },
            token
          );
        }
      }

      setNewCourseTitle("");
      setNewCourseDesc("");
      setNewCourseThumb("");
      setNewCourseField("");
      setNewCourseLevel("Basico");
      setModulesDraft([{ id: crypto.randomUUID(), name: "Modulo 1", lessons: 4, tests: 1, durationMinutes: 120 }]);
      setStatus("Curso creado");
      await refreshData();
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Error creando curso";
      setStatus(msg);
    }
  };

  const filteredMaterials = materials.filter((material) => {
    const matchesCourse = selectedCourseId === "all" || String(material.courseId) === selectedCourseId;
    const matchesType = selectedType === "all" || material.materialType === selectedType;
    return matchesCourse && matchesType;
  });

  const openNewMaterial = () => {
    setEditingMaterial(null);
    setFormData({
      title: "",
      description: "",
      type: "pdf",
      url: "",
      courseId: formData.courseId || (courses[0] ? String(courses[0].id) : ""),
      moduleId: moduleOptions[0]?.id || "",
      lessonId: lessonOptions[0]?.id || "",
    });
    setFilePdf(null);
    setFileBase64("");
    setQuizImport(null);
    setQuizImportFileName("");
    setQuizImportError("");
    setYoutubePreview("");
    setShowMaterialModal(true);
  };

  const openEditMaterial = (material: CourseMaterial) => {
    setEditingMaterial(material);
    setFormData({
      title: material.title,
      description: material.description,
      type: material.materialType,
      url: material.url,
      courseId: String(material.courseId),
      moduleId: String(material.moduleId),
      lessonId: String(material.lessonId),
    });
    setFilePdf(null);
    setFileBase64("");
    setQuizImport(material.materialType === "test" ? material.metadata : null);
    setQuizImportFileName(material.materialType === "test" ? "Prueba guardada" : "");
    setQuizImportError("");
    setYoutubePreview(material.materialType === "video" && material.url ? material.url.replace("watchv=", "embed/") : "");
    setShowMaterialModal(true);
  };

  const handleQuizImport = async (file: File | null) => {
    setQuizImport(null);
    setQuizImportFileName("");
    setQuizImportError("");
    if (!file) return;
    if (file.size > 256 * 1024) {
      setQuizImportError("El archivo supera el máximo de 256 KB.");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as QuizImportDocument;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.questions) || !parsed.questions.length) {
        throw new Error("El JSON debe contener un arreglo questions con al menos una pregunta.");
      }
      setQuizImport(parsed);
      setQuizImportFileName(file.name);
      setFormData((previous) => ({
        ...previous,
        title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : previous.title,
        description:
          typeof parsed.description === "string" && parsed.description.trim()
            ? parsed.description.trim()
            : previous.description,
        url: "",
      }));
    } catch (error) {
      setQuizImportError(error instanceof Error ? error.message : "No se pudo leer el archivo JSON.");
    }
  };

  const downloadQuizTemplate = () => {
    const template = {
      schema_version: "1.0",
      title: "Prueba 1 — Título del módulo",
      description: "Evaluación de reforzamiento",
      difficulty: "media",
      passing_score: 70,
      questions: [
        {
          id: "m1-q01",
          question: "Escribe aquí la pregunta.",
          options: ["Opción A", "Opción B", "Opción C", "Opción D"],
          answer_index: 0,
          explanation: "Explicación opcional para revisión docente.",
          source_ref: "Lectura 1",
        },
      ],
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla-prueba-atendynex-v1.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!formData.lessonId) {
      setStatus("Selecciona una lección");
      return;
    }
    let finalUrl = formData.type === "test" ? "" : formData.url;
    let metadata: MaterialMetadata = {};
    if (formData.type === "pdf" && filePdf) {
      metadata.file_name = filePdf.name;
      metadata.file_size = filePdf.size;
      metadata.file_type = filePdf.type;
      finalUrl = finalUrl || "";
    }
    if (formData.type === "test") {
      if (!quizImport?.questions?.length) {
        setQuizImportError("Selecciona un JSON con al menos una pregunta válida.");
        return;
      }
      metadata = quizImport;
    }

    try {
      if (editingMaterial) {
        await apiFetch(
          `/api/course-materials/${editingMaterial.id}/`,
          {
            method: "PATCH",
            body: JSON.stringify({
              lesson_id: Number(formData.lessonId),
              material_type: formData.type,
              title: formData.title,
              description: formData.description,
              url: finalUrl,
              metadata,
              file_name: filePdf?.name || "",
              file_content_type: filePdf?.type || "",
              file_size: filePdf?.size || 0,
              file_base64: fileBase64 || "",
            }),
          },
          token
        );
        setStatus("Material actualizado");
        await refreshData();
      } else {
        await apiFetch(
          "/api/course-materials/",
          {
            method: "POST",
            body: JSON.stringify({
              lesson_id: Number(formData.lessonId),
              material_type: formData.type,
              title: formData.title,
              description: formData.description,
              url: finalUrl,
              metadata,
              file_name: filePdf?.name || "",
              file_content_type: filePdf?.type || "",
              file_size: filePdf?.size || 0,
              file_base64: fileBase64 || "",
            }),
          },
          token
        );
        setStatus("Material guardado");
        await refreshData();
      }
      setShowMaterialModal(false);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Error guardando material";
      setStatus(msg);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await apiFetch(`/api/course-materials/${id}/`, { method: "DELETE" }, token);
      setMaterials((prev) => prev.filter((m) => m.id !== id));
      setStatus("Material eliminado");
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Error eliminando material";
      setStatus(msg);
    }
  };

  const setCourseArchived = async (courseId: number, archived: boolean) => {
    if (!token || updatingCourse) return;
    setUpdatingCourse(true);
    try {
      await apiFetch(`/api/courses/${courseId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !archived }),
      }, token);
      await refreshData();
      setStatus(archived ? "Curso archivado" : "Curso restaurado");
    } catch {
      setStatus(archived ? "No se pudo archivar el curso" : "No se pudo restaurar el curso");
    } finally {
      setUpdatingCourse(false);
    }
  };

  const handleYoutubePreview = (url: string) => {
    setFormData((prev) => ({ ...prev, url }));
    const match = url.match(/(:youtu\.be\/|v=)([^&#]+)/);
    if (match && match[1]) {
      setYoutubePreview(`https://www.youtube.com/embed/${match[1]}`);
    } else {
      setYoutubePreview("");
    }
  };

  const saveModule = async (module: CourseModule) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/course-modules/${module.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: module.title,
            order: module.order,
              duration_hours: (module.durationMinutes || 0) / 60,
            }),
          },
          token
        );
      setStatus("Módulo actualizado");
    } catch (err) {
      console.error(err);
      setStatus("Error actualizando módulo");
    }
  };

  const moveModule = async (moduleId: number, dir: "up" | "down") => {
    const courseModulesForCourse = courseModules
      .filter((m) => String(m.courseId) === manageCourseId)
      .sort((a, b) => a.order - b.order);
    const idx = courseModulesForCourse.findIndex((m) => m.id === moduleId);
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= courseModulesForCourse.length) return;
    const current = courseModulesForCourse[idx];
    const target = courseModulesForCourse[swapIdx];
    const updated = courseModules.map((m) => {
      if (m.id === current.id) return { ...m, order: target.order };
      if (m.id === target.id) return { ...m, order: current.order };
      return m;
    });
    setCourseModules(updated);
    await saveModule({ ...current, order: target.order });
    await saveModule({ ...target, order: current.order });
  };

  const addModuleToCourse = async () => {
    if (!token || !manageCourseId) return;
    const courseId = Number(manageCourseId);
    const count = courseModules.filter((m) => m.courseId === courseId).length;
    try {
      const moduleRes = await apiFetch<CourseModuleApi>(
        "/api/course-modules/",
        {
          method: "POST",
          body: JSON.stringify({
            course_id: courseId,
            title: `Modulo ${count + 1}`,
            order: count + 1,
            duration_hours: 1,
          }),
        },
        token
      );
      await apiFetch(
        "/api/course-lessons/",
        {
          method: "POST",
          body: JSON.stringify({
            module_id: moduleRes.id,
            title: "Leccion 1",
            order: 1,
          }),
        },
        token
      );
      setStatus("Módulo creado");
      await refreshData();
    } catch (err) {
      console.error(err);
      setStatus("Error creando módulo");
    }
  };

  const addLesson = async (moduleId: number) => {
    if (!token) return;
    const lessonsForModule = courseLessons.filter((l) => l.moduleId === moduleId);
    const nextOrder = lessonsForModule.length + 1;
    try {
      await apiFetch(
        "/api/course-lessons/",
        {
          method: "POST",
          body: JSON.stringify({
            module_id: moduleId,
            title: `Leccion ${nextOrder}`,
            order: nextOrder,
          }),
        },
        token
      );
      setStatus("Lección creada");
      await refreshData();
    } catch (err) {
      console.error(err);
      setStatus("Error creando lección");
    }
  };

  const syncModuleTests = async (moduleId: number, desiredCount: number) => {
    if (!token) return;
    const existing = getModuleTestLessons(moduleId);
    const safeCount = Math.max(0, Math.floor(desiredCount));
    try {
      if (safeCount > existing.length) {
        const lessonsForModule = courseLessons.filter((l) => l.moduleId === moduleId);
        let nextOrder = lessonsForModule.length + 1;
        for (let i = existing.length; i < safeCount; i += 1) {
          await apiFetch(
            "/api/course-lessons/",
            {
              method: "POST",
              body: JSON.stringify({
                module_id: moduleId,
                title: `Prueba ${i + 1}`,
                order: nextOrder,
              }),
            },
            token
          );
          nextOrder += 1;
        }
      } else if (safeCount < existing.length) {
        const toRemove = existing.slice(safeCount);
        for (const lesson of toRemove) {
          await apiFetch(`/api/course-lessons/${lesson.id}/`, { method: "DELETE" }, token);
        }
      }
      setStatus("Pruebas por módulo actualizadas");
      await refreshData();
    } catch (err) {
      console.error(err);
      setStatus("Error actualizando pruebas");
    }
  };

  const toggleFinalExam = async (enabled: boolean) => {
    if (!token || !manageCourseId) return;
    const courseId = Number(manageCourseId);
    const finalLesson = getCourseFinalExamLesson(courseId);
    const modulesForCourse = courseModules
      .filter((m) => m.courseId === courseId)
      .sort((a, b) => a.order - b.order);
    const lastModule = modulesForCourse[modulesForCourse.length - 1];
    if (!lastModule) return;
    try {
      if (enabled && !finalLesson) {
        const lessonsForModule = courseLessons.filter((l) => l.moduleId === lastModule.id);
        const nextOrder = lessonsForModule.length + 1;
        await apiFetch(
          "/api/course-lessons/",
          {
            method: "POST",
            body: JSON.stringify({
              module_id: lastModule.id,
              title: "Examen final",
              order: nextOrder,
            }),
          },
          token
        );
      }
      if (!enabled && finalLesson) {
        await apiFetch(`/api/course-lessons/${finalLesson.id}/`, { method: "DELETE" }, token);
      }
      setFinalExamEnabled(enabled);
      setStatus("Examen final actualizado");
      await refreshData();
    } catch (err) {
      console.error(err);
      setStatus("Error actualizando examen final");
    }
  };

  const saveLesson = async (lesson: CourseLesson) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/course-lessons/${lesson.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: lesson.title,
            order: lesson.order,
          }),
        },
        token
      );
      setStatus("Lección actualizada");
    } catch (err) {
      console.error(err);
      setStatus("Error actualizando lección");
    }
  };

  const moveLesson = async (lessonId: number, dir: "up" | "down") => {
    const lesson = courseLessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    const lessonsForModule = courseLessons
      .filter((l) => l.moduleId === lesson.moduleId)
      .sort((a, b) => a.order - b.order);
    const idx = lessonsForModule.findIndex((l) => l.id === lessonId);
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= lessonsForModule.length) return;
    const current = lessonsForModule[idx];
    const target = lessonsForModule[swapIdx];
    const updated = courseLessons.map((l) => {
      if (l.id === current.id) return { ...l, order: target.order };
      if (l.id === target.id) return { ...l, order: current.order };
      return l;
    });
    setCourseLessons(updated);
    await saveLesson({ ...current, order: target.order });
    await saveLesson({ ...target, order: current.order });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Materiales</h3>
          <p className="text-sm text-muted-foreground">Crea cursos, organiza módulos y sube recursos.</p>
          {status && <p role="status" className="text-xs text-muted-foreground mt-1">{status}</p>}
        </div>
        <Button onClick={openNewMaterial}>
          <Plus className="w-4 h-4 mr-2" />
          Nuevo material
        </Button>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Crear curso</h3>
            <p className="text-xs text-muted-foreground">Define nivel, campo, módulos y tiempos estimados.</p>
          </div>
          <Button onClick={createCourse} className="text-sm">
            Crear curso
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Input placeholder="Título del curso" value={newCourseTitle} onChange={(e) => setNewCourseTitle(e.target.value)} />
          <Input placeholder="Descripción" value={newCourseDesc} onChange={(e) => setNewCourseDesc(e.target.value)} />
          <Input placeholder="Campo (Informática, Economía, etc.)" value={newCourseField} onChange={(e) => setNewCourseField(e.target.value)} />
          <Select value={newCourseLevel} onValueChange={(v) => setNewCourseLevel(v)}>
            <SelectTrigger>
              <SelectValue placeholder="Nivel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Basico">Básico</SelectItem>
              <SelectItem value="Intermedio">Intermedio</SelectItem>
              <SelectItem value="Avanzado">Avanzado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input placeholder="URL miniatura (opcional)" value={newCourseThumb} onChange={(e) => setNewCourseThumb(e.target.value)} />
          <div className="rounded-lg border border-border p-3 bg-muted text-sm">
            <p className="text-xs text-muted-foreground mb-1">Resumen</p>
            <p className="font-semibold text-foreground">{newCourseTitle || "Sin título"}</p>
            <p className="text-xs text-muted-foreground">Nivel: {newCourseLevel} | Campo: {newCourseField || "Sin campo"}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Módulos: {modulesDraft.length} | Lecciones: {totalLessons} | Duración: {totalDuration} min
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">Módulos</h4>
            <Button variant="outline" size="sm" onClick={addModuleDraft}>
              <Plus className="w-4 h-4 mr-1" /> Agregar módulo
            </Button>
          </div>
          <div className="space-y-2">
            {modulesDraft.map((m, idx) => (
              <div
                key={m.id}
                className="border border-border rounded-lg p-3 bg-muted flex flex-col md:flex-row md:items-center gap-3"
              >
                <div className="flex-1 space-y-2">
                  <Input value={m.name} onChange={(e) => updateModuleDraft(m.id, "name", e.target.value)} placeholder={`Módulo ${idx + 1}`} />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Lecciones</Label>
                      <Input type="number" min={0} value={m.lessons} onChange={(e) => updateModuleDraft(m.id, "lessons", Number(e.target.value))} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Pruebas por módulo</Label>
                      <Input type="number" min={0} value={m.tests} onChange={(e) => updateModuleDraft(m.id, "tests", Number(e.target.value))} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Duración (min)</Label>
                      <Input type="number" min={0} value={m.durationMinutes} onChange={(e) => updateModuleDraft(m.id, "durationMinutes", Number(e.target.value))} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" aria-label="Mover módulo arriba" onClick={() => moveModuleDraft(m.id, "up")} disabled={idx === 0}>
                    <ArrowUp className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" aria-label="Mover módulo abajo" onClick={() => moveModuleDraft(m.id, "down")} disabled={idx === modulesDraft.length - 1}>
                    <ArrowDown className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => removeModuleDraft(m.id)} disabled={modulesDraft.length <= 1}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Gestión de módulos y lecciones</h3>
            <p className="text-xs text-muted-foreground">Edita nombres, orden, pruebas por módulo y examen final.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={addModuleToCourse} disabled={!manageCourseId}>
              + Módulo
            </Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Curso</Label>
            <Select
              value={manageCourseId}
              onValueChange={(value) => {
                setManageCourseId(value);
                if (typeof window !== "undefined") {
                  window.localStorage.setItem("instructor_material_course_id", value);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona curso" />
              </SelectTrigger>
              <SelectContent>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={String(course.id)}>
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-2">
            <Button
              variant="outline"
              disabled={!manageCourseId || updatingCourse}
              onClick={() => {
                if (!window.confirm("El curso se ocultará para los estudiantes. Podrás restaurarlo conservando el contenido y las matrículas.")) return;
                void setCourseArchived(Number(manageCourseId), true);
              }}
            >
              Archivar curso
            </Button>
          </div>
        </div>

        {archivedCourses.length > 0 && (
          <div className="rounded-lg border border-border px-4 py-3">
            <h4 className="text-sm font-semibold">Cursos archivados</h4>
            <ul className="mt-2 divide-y divide-border">
              {archivedCourses.map((course) => (
                <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{course.title}</span>
                  <Button type="button" variant="outline" size="sm" disabled={updatingCourse}
                    onClick={() => void setCourseArchived(course.id, false)}>
                    Restaurar
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {manageCourseId && (
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-foreground">Examen final del curso</p>
              <p className="text-xs text-muted-foreground">Habilita o elimina el examen final en el último módulo.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleFinalExam(!finalExamEnabled)}
            >
              {finalExamEnabled ? "Quitar examen final" : "Crear examen final"}
            </Button>
          </div>
        )}

        {!manageCourseId && (
          <p className="text-xs text-muted-foreground">Selecciona un curso para administrar sus módulos.</p>
        )}

        {manageCourseId &&
          courseModules
            .filter((m) => String(m.courseId) === manageCourseId)
            .sort((a, b) => a.order - b.order)
            .map((module, idx) => (
              <div key={module.id} className="border border-border rounded-lg p-3 bg-muted space-y-3">
                <div className="flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-1 space-y-2">
                    <Input
                      value={module.title}
                      onChange={(e) =>
                        setCourseModules((prev) =>
                          prev.map((m) => (m.id === module.id ? { ...m, title: e.target.value } : m))
                        )
                      }
                    />
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Duración (min)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={module.durationMinutes}
                        onChange={(e) =>
                          setCourseModules((prev) =>
                            prev.map((m) =>
                              m.id === module.id ? { ...m, durationMinutes: Number(e.target.value) } : m
                            )
                          )
                        }
                      />
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="text-xs text-muted-foreground">Pruebas del módulo</Label>
                        <Input
                          type="number"
                          min={0}
                          value={moduleTestDrafts[module.id] ?? 0}
                          onChange={(e) =>
                            setModuleTestDrafts((prev) => ({
                              ...prev,
                              [module.id]: Number(e.target.value),
                            }))
                          }
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => syncModuleTests(module.id, moduleTestDrafts[module.id] ?? 0)}
                        >
                          Actualizar
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" aria-label="Mover módulo arriba" onClick={() => moveModule(module.id, "up")} disabled={idx === 0}>
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Mover módulo abajo"
                      onClick={() => moveModule(module.id, "down")}
                      disabled={idx === courseModules.filter((m) => String(m.courseId) === manageCourseId).length - 1}
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => saveModule(module)}>
                      Guardar
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => addLesson(module.id)}>
                      + Lección
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  {courseLessons
                    .filter((lesson) => lesson.moduleId === module.id)
                    .sort((a, b) => a.order - b.order)
                    .map((lesson, lessonIdx) => (
                      <div key={lesson.id} className="flex flex-col md:flex-row md:items-center gap-2">
                        <Input
                          value={lesson.title}
                          onChange={(e) =>
                            setCourseLessons((prev) =>
                              prev.map((l) => (l.id === lesson.id ? { ...l, title: e.target.value } : l))
                            )
                          }
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            aria-label="Mover lección arriba"
                            onClick={() => moveLesson(lesson.id, "up")}
                            disabled={lessonIdx === 0}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            aria-label="Mover lección abajo"
                            onClick={() => moveLesson(lesson.id, "down")}
                            disabled={
                              lessonIdx ===
                              courseLessons.filter((l) => l.moduleId === module.id).length - 1
                            }
                          >
                            <ArrowDown className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => saveLesson(lesson)}>
                            Guardar
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
      </div>

      <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Curso</Label>
          <Select value={selectedCourseId} onValueChange={(value) => setSelectedCourseId(value)}>
            <SelectTrigger>
              <SelectValue placeholder="Curso" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {courses.map((course) => (
                <SelectItem key={course.id} value={String(course.id)}>
                  {course.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Tipo</Label>
          <Select value={selectedType} onValueChange={(value) => setSelectedType(value as MaterialType | "all")}>
            <SelectTrigger>
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="video">Video</SelectItem>
              <SelectItem value="test">Test</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="bg-card rounded-2xl shadow-sm p-6 border border-border">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Generar prueba con IA</h3>
            <p className="text-sm text-muted-foreground">Genera un borrador de preguntas para revisión docente y permite guardarlo en una prueba del módulo o examen final.</p>
          </div>
          <span className="text-xs px-3 py-1 rounded-full bg-muted text-muted-foreground border border-border">Borrador</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Curso</Label>
            <Select value={aiTargetCourseId} onValueChange={(v) => setAiTargetCourseId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Curso" />
              </SelectTrigger>
              <SelectContent>
                {!courses.length && <SelectItem value="nocourse">Sin cursos</SelectItem>}
                {courses.map((course) => (
                  <SelectItem key={course.id} value={String(course.id)}>
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Dificultad</Label>
            <Select value={aiDifficulty} onValueChange={(v) => setAiDifficulty(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Dificultad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="baja">Baja</SelectItem>
                <SelectItem value="media">Media</SelectItem>
                <SelectItem value="alta">Alta</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Número de preguntas (máx. 20)</Label>
            <Input type="number" min={1} max={20} value={aiNumQuestions} onChange={(e) => setAiNumQuestions(Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>Contexto / notas</Label>
            <Textarea value={aiContext} onChange={(e) => setAiContext(e.target.value)} placeholder="Resumen del contenido, objetivos, temas clave..." rows={3} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          <div className="space-y-2">
            <Label>Módulo destino</Label>
            <Select value={aiTargetModuleId} onValueChange={(v) => setAiTargetModuleId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Módulo" />
              </SelectTrigger>
              <SelectContent>
                {aiModuleOptions.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Prueba destino</Label>
            <Select value={aiTargetTestId} onValueChange={(v) => setAiTargetTestId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Prueba" />
              </SelectTrigger>
              <SelectContent>
                {aiTestOptions.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button
              onClick={async () => {
                if (!token) {
                  alert("Inicia sesión para usar IA.");
                  return;
                }
                try {
                  setAiLoading(true);
                  const res = await apiFetch<{ questions: QuizQuestion[]; sources: AiSourceApi[] }>(
                    "/api/ai/generate-test/",
                    {
                      method: "POST",
                      body: JSON.stringify({
                        course_id: aiTargetCourseId,
                        module_id: aiTargetModuleId || null,
                        difficulty: aiDifficulty,
                        num_questions: aiNumQuestions,
                        context: aiContext,
                        include_materials: true,
                      }),
                    },
                    token
                  );
                  setAiQuestions(res.questions || []);
                  setAiSources(res.sources || []);
                } catch (err: unknown) {
                  alert(err instanceof Error ? err.message : "Error generando prueba");
                } finally {
                  setAiLoading(false);
                }
              }}
              disabled={aiLoading}
              className="w-full"
            >
              {aiLoading ? "Generando..." : "Generar borrador con IA"}
            </Button>
          </div>
        </div>

        {aiQuestions.length > 0 && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-foreground">Borrador de preguntas ({aiQuestions.length})</h4>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAiSourcesOpen(true)}
                  disabled={!aiSources.length}
                >
                  Ver fuentes consideradas
                </Button>
              </div>
              <Button
                variant="outline"
                onClick={async () => {
                  if (!token || !aiTargetTestId) return;
                  try {
                    let lessonId: number | null = null;
                    if (aiTargetTestId.startsWith("final:")) {
                      const finalId = Number(aiTargetTestId.split(":")[1]);
                      lessonId = Number.isNaN(finalId) ? null : finalId;
                    } else if (aiTargetTestId.startsWith("module:")) {
                      const parts = aiTargetTestId.split(":");
                      const moduleId = Number(parts[1]);
                      const testIndex = Number(parts[3]);
                      const existing = getModuleTestLessons(moduleId);
                      const target = existing[testIndex - 1];
                      if (target?.id) {
                        lessonId = target.id;
                      } else {
                        const lessonsForModule = courseLessons.filter((l) => l.moduleId === moduleId);
                        const nextOrder = lessonsForModule.length + 1;
                        const created = await apiFetch<CourseLessonApi>(
                          "/api/course-lessons/",
                          {
                            method: "POST",
                            body: JSON.stringify({
                              module_id: moduleId,
                              title: `Prueba ${testIndex}`,
                              order: nextOrder,
                            }),
                          },
                          token
                        );
                        lessonId = created.id || null;
                      }
                    }
                    if (!lessonId) return;
                    await apiFetch(
                      "/api/course-materials/",
                      {
                        method: "POST",
                        body: JSON.stringify({
                          lesson_id: Number(lessonId),
                          material_type: "test",
                          title: "Prueba IA",
                          description: "Prueba generada automaticamente",
                          url: "",
                          metadata: {
                            questions: aiQuestions,
                            difficulty: aiDifficulty,
                            num_questions: aiNumQuestions,
                          },
                        }),
                      },
                      token
                    );
                    setStatus("Borrador guardado en el curso para revisión docente");
                    await refreshData();
                  } catch (err) {
                    console.error(err);
                    setStatus("No se pudo exportar la prueba");
                  }
                }}
              >
                Exportar al curso
              </Button>
            </div>
            <div className="space-y-2 max-h-80 overflow-auto pr-2">
              {aiQuestions.map((q, idx) => (
                <div key={idx} className="rounded-xl border border-border bg-muted p-3">
                  <p className="text-sm font-semibold text-foreground">
                    {idx + 1}. {q.question}
                  </p>
                  <div className="text-xs text-muted-foreground mb-2">Dificultad: {q.difficulty}</div>
                  <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                    {q.options.map((opt: string, i: number) => (
                      <li key={i}>{opt}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-success mt-1">Respuesta sugerida: {q.answer}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <Dialog open={aiSourcesOpen} onOpenChange={setAiSourcesOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Fuentes consideradas para generar el borrador</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-[420px] overflow-y-auto">
              {!aiSources.length && (
                <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                  No hay materiales detectados para este módulo.
                </div>
              )}
              {aiSources.map((item, idx) => (
                <div key={`${item.type}-${idx}`} className="rounded-lg border border-border bg-card px-4 py-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {sourceTypeIcons[item.type] || <ClipboardList className="h-4 w-4 text-muted-foreground" />}
                    <span>{item.title}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Tipo: {sourceTypeLabels[item.type] || item.type}
                  </div>
                  {item.detail && <div className="text-xs text-muted-foreground mt-1">{item.detail}</div>}
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAiSourcesOpen(false)}>
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMaterials.map((material) => (
          <div key={material.id} className="bg-card rounded-2xl border border-border shadow-sm p-4 flex flex-col gap-3 transition transform hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {material.materialType === "pdf" && <FileText className="w-4 h-4 text-secondary" />}
                {material.materialType === "video" && <Video className="w-4 h-4 text-primary" />}
                {material.materialType === "test" && <ClipboardList className="w-4 h-4 text-success" />}
                <p className="text-sm font-semibold text-foreground">{material.title}</p>
              </div>
              <div className="flex gap-2">
                <button className="p-1 rounded-full hover:bg-muted" title="Descargar / abrir" onClick={() => window.open(material.url || "#", "_blank")}>
                  <Download className="w-4 h-4 text-muted-foreground" />
                </button>
                <button className="p-1 rounded-full hover:bg-muted" title="Eliminar" onClick={() => handleDelete(material.id)}>
                  <Trash2 className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{material.courseTitle}</p>
            <p className="text-xs text-muted-foreground">{material.moduleTitle} - {material.lessonTitle}</p>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{material.createdAt ? new Date(material.createdAt).toLocaleDateString() : ""}</span>
              <Button variant="outline" size="sm" onClick={() => openEditMaterial(material)}>Editar</Button>
            </div>
            {material.materialType === "video" && material.url && (
              <div className="rounded-lg overflow-hidden border border-border">
                <iframe
                  src={material.url.replace("watchv=", "embed/")}
                  className="w-full h-40"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title={material.title}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      {showMaterialModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-aten-bg-dark/50">
          <div className="bg-card rounded-2xl shadow-2xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-5 border border-border">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {editingMaterial ? "Editar material" : "Nuevo material"}
                </h3>
                <p className="text-sm text-muted-foreground">Sube un PDF, video de YouTube o un test.</p>
              </div>
              <Button variant="ghost" aria-label="Cerrar modal" onClick={() => setShowMaterialModal(false)}>
                Cerrar
              </Button>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label>Título</Label>
                <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Descripción</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Detalles del material" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Curso</Label>
                  <Select value={formData.courseId} onValueChange={(value) => setFormData({ ...formData, courseId: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar curso" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={String(course.id)}>
                          {course.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => {
                      const nextType = value as MaterialType;
                      setFormData({ ...formData, type: nextType, url: nextType === "test" ? "" : formData.url });
                      setQuizImportError("");
                      if (nextType !== "test") {
                        setQuizImport(null);
                        setQuizImportFileName("");
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pdf">PDF</SelectItem>
                      <SelectItem value="video">Video</SelectItem>
                      <SelectItem value="test">Test</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Módulo</Label>
                  <Select value={formData.moduleId} onValueChange={(value) => setFormData({ ...formData, moduleId: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar módulo" />
                    </SelectTrigger>
                    <SelectContent>
                      {moduleOptions.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Lección</Label>
                  <Select value={formData.lessonId} onValueChange={(value) => setFormData({ ...formData, lessonId: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar lección" />
                    </SelectTrigger>
                    <SelectContent>
                      {lessonOptions.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {formData.type !== "test" && (
                <div className="space-y-2">
                  <Label>URL / recurso</Label>
                  <Input
                    value={formData.url}
                    onChange={(e) =>
                      formData.type === "video"
                        ? handleYoutubePreview(e.target.value)
                        : setFormData({ ...formData, url: e.target.value })
                    }
                    placeholder={formData.type === "video" ? "https://... (YouTube)" : "https://... (opcional si subes PDF)"}
                    required={formData.type === "video"}
                  />
                </div>
              )}

              {formData.type === "pdf" && (
                <div className="space-y-2">
                  <Label>Archivo PDF (local)</Label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setFilePdf(file);
                      setFileBase64("");
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const result = typeof reader.result === "string" ? reader.result : "";
                        const base64 = result.includes(",") ? result.split(",")[1] : result;
                        setFileBase64(base64 || "");
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">Si adjuntas un PDF local, la URL es opcional.</p>
                </div>
              )}

              {formData.type === "test" && (
                <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label>Prueba en formato JSON</Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Formato de prueba AtenDynex 1.0 · hasta 20 preguntas · cuatro opciones por pregunta.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={downloadQuizTemplate}>
                      <Download className="mr-2 h-4 w-4" />
                      Descargar plantilla
                    </Button>
                  </div>
                  <Input
                    type="file"
                    accept="application/json,.json"
                    onChange={(event) => handleQuizImport(event.target.files?.[0] || null)}
                  />
                  {quizImportError && <p className="text-sm text-destructive">{quizImportError}</p>}
                  {quizImport?.questions?.length ? (
                    <div className="rounded-lg border border-primary/20 bg-card p-3 text-sm">
                      <p className="font-semibold text-foreground">
                        {quizImportFileName || "Prueba cargada"}: {quizImport.questions.length} preguntas
                      </p>
                      <ul className="mt-2 space-y-1 text-muted-foreground">
                        {quizImport.questions.slice(0, 3).map((question, index) => (
                          <li key={String(question.id || index)}>
                            {index + 1}. {question.question || "Pregunta sin texto"}
                          </li>
                        ))}
                      </ul>
                      {quizImport.questions.length > 3 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Y {quizImport.questions.length - 3} preguntas adicionales.
                        </p>
                      )}
                      <p className="mt-2 text-xs text-muted-foreground">
                        El servidor realizará la validación estructural antes de guardar.
                      </p>
                    </div>
                  ) : null}
                </div>
              )}

              {youtubePreview && formData.type === "video" && (
                <div className="rounded-xl overflow-hidden border border-border shadow-sm">
                  <iframe
                    src={youtubePreview}
                    title="Vista previa de YouTube"
                    className="w-full h-52"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowMaterialModal(false)}>
                  Cancelar
                </Button>
                <Button type="submit">
                  <Upload className="w-4 h-4 mr-2" />
                  Guardar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

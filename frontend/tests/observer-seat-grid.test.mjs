import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  MAX_SEAT_COLUMNS,
  MAX_SEAT_ROWS,
  addObservedSeatCode,
  buildSeatGrid,
  isValidSeatLayout,
  sanitizeObservedSeatCodes,
  seatRowLabel,
} from "../app/lib/seat-grid.mjs";
import { getRoundParticipants, reconcileRoundEntries, sanitizeRoundEntries } from "../app/lib/observation-round.mjs";

const observerPanelSource = readFileSync(
  new URL("../app/components/ObserverPanel.tsx", import.meta.url),
  "utf8",
);

test("genera códigos de asiento ordenados por fila", () => {
  assert.deepEqual(buildSeatGrid(2, 3), [
    { code: "A1", row: 1, column: 1 },
    { code: "A2", row: 1, column: 2 },
    { code: "A3", row: 1, column: 3 },
    { code: "B1", row: 2, column: 1 },
    { code: "B2", row: 2, column: 2 },
    { code: "B3", row: 2, column: 3 },
  ]);
});

test("los códigos generados cumplen el contrato location_code", () => {
  for (const seat of buildSeatGrid(MAX_SEAT_ROWS, MAX_SEAT_COLUMNS)) {
    assert.match(seat.code, /^[A-Z0-9-]{2,16}$/);
  }
  assert.equal(seatRowLabel(0), "A");
  assert.equal(seatRowLabel(19), "T");
});

test("rechaza dimensiones vacías, negativas, decimales o excesivas", () => {
  for (const [rows, columns] of [
    [0, 4],
    [4, 0],
    [-1, 4],
    [4.5, 4],
    [MAX_SEAT_ROWS + 1, 4],
    [4, MAX_SEAT_COLUMNS + 1],
  ]) {
    assert.equal(isValidSeatLayout(rows, columns), false);
    assert.throws(() => buildSeatGrid(rows, columns), RangeError);
  }
});

test("registra cada puesto observado una sola vez sin aceptar valores ajenos a la cuadrícula", () => {
  assert.deepEqual(addObservedSeatCode(["A1", "A1"], "B3"), ["A1", "B3"]);
  assert.deepEqual(addObservedSeatCode(["A1"], "student@example.com"), ["A1"]);
  assert.deepEqual(sanitizeObservedSeatCodes(["A1", "T20", "U1", "A0", 3, null]), ["A1", "T20"]);
  assert.deepEqual(sanitizeObservedSeatCodes({ A1: true }), []);
});

test("marca el progreso local solo en el panel docente y permite iniciar otra ronda", () => {
  assert.match(observerPanelSource, /if \(allowScheduling && roundEntry\)/);
  assert.match(observerPanelSource, /Anotación docente registrada/);
  assert.match(observerPanelSource, /Iniciar nueva ronda/);
  assert.match(observerPanelSource, /bg-success\/15 text-foreground/);
  assert.doesNotMatch(observerPanelSource, /peer_category|category.*observedSeat/);
});

test("oculta estudiantes con anotación confirmada solo en su curso y durante su ronda", () => {
  const entries = sanitizeRoundEntries([
    { assignmentId: "a", participantId: 10, courseId: "1", completed: false },
    { assignmentId: "b", participantId: 11, courseId: "1", completed: false },
    { assignmentId: "c", participantId: 12, courseId: "2", completed: true },
    { assignmentId: "bad", participantId: "10", courseId: "1", completed: true },
  ]);
  const statuses = [
    { assignment_id: "a", status: "submitted" },
    { assignment_id: "b", status: "ready" },
  ];
  const stored = reconcileRoundEntries(entries, statuses);
  assert.deepEqual(getRoundParticipants(stored, "1", statuses), { completed: new Set([10]), pending: new Set([11]) });
  assert.deepEqual(getRoundParticipants(stored, "2", []), { completed: new Set([12]), pending: new Set() });
  assert.deepEqual(getRoundParticipants(stored, "1", []).completed, new Set([10]));

  const newRound = stored.filter((entry) => entry.courseId !== "1");
  assert.deepEqual(getRoundParticipants(newRound, "1", []).completed, new Set());
  assert.deepEqual(getRoundParticipants(newRound, "2", []).completed, new Set([12]));
});

test("una ventana sin anotación se puede volver a programar cuando expira", () => {
  const entry = { assignmentId: "a", participantId: 10, courseId: "1", completed: false };
  for (const status of ["expired", "consent_unavailable"]) {
    const statuses = [{ assignment_id: "a", status }];
    assert.deepEqual(reconcileRoundEntries([entry], statuses), []);
    assert.deepEqual(getRoundParticipants([entry], "1", statuses), { completed: new Set(), pending: new Set() });
  }
});

"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ActionIcon, Group, Stack } from "@mantine/core";
import { IconEdit } from "@tabler/icons-react";
import { useDisclosure } from "@mantine/hooks";
import EditSchoolDesktopModal from "../modals/EditSchoolDesktopModal";
import SchoolLogo from "./SchoolLogo";
import {
  ApplyOptionBadge,
  DeadlineChip,
  GrayBadge,
  ProgramMarks,
  StatusBadge,
  type SchoolRow,
} from "./school-list";
import { OFFER_PENDING, cardStyle, formatDate, offerPending, ui } from "../theme";
import { groupByBatch, isSubmitted, type Batch } from "@/lib/batches";

/** One batch's slice of the (already sorted) active list. */
export interface BatchSection {
  key: string;
  /** null for the trailing "No deadline" group. */
  batch: Batch | null;
  items: SchoolRow[];
  submitted: number;
}

/**
 * Splits a sorted list into batch sections, keeping the incoming order inside
 * each. Empty batches are dropped, so a search never leaves a bare heading.
 */
export function batchSections(schools: SchoolRow[]): BatchSection[] {
  const { groups, unscheduled } = groupByBatch(schools);
  const sections: BatchSection[] = groups
    .filter((group) => group.items.length > 0)
    .map((group) => ({ key: `batch-${group.batch.id}`, ...group }));
  if (unscheduled.length > 0) {
    sections.push({
      key: "no-deadline",
      batch: null,
      items: unscheduled,
      submitted: unscheduled.filter((school) => isSubmitted(school.status)).length,
    });
  }
  return sections;
}

/** "● Batch 1 · Nov – Dec 2026   11 of 11 submitted" */
export function BatchHeading({ section }: { section: BatchSection }) {
  const { batch, items, submitted } = section;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontSize: 13,
        flexWrap: "wrap",
      }}
    >
      <span
        className="batch-dot"
        style={{ "--batch": batch?.color ?? ui.muted } as CSSProperties}
      />
      <span style={{ fontWeight: 600, color: batch?.color ?? ui.body }}>
        {batch?.label ?? "No deadline"}
      </span>
      {batch && <span style={{ color: ui.body }}>· {batch.range}</span>}
      <span style={{ color: ui.muted, fontSize: 12, marginLeft: 4 }}>
        {submitted} of {items.length} submitted
      </span>
    </div>
  );
}

interface MobileSchoolsViewProps {
  /** Already filtered and sorted by the page — this view only paints. */
  activeSchools: SchoolRow[];
  removedSchools: SchoolRow[];
  onSchoolChanged?: () => void;
  /** Wording depends on whether the list is empty or merely filtered out. */
  emptyLabel?: string;
}

export default function MobileSchoolsView({
  activeSchools,
  removedSchools,
  onSchoolChanged,
  emptyLabel = "No schools yet",
}: MobileSchoolsViewProps) {
  const router = useRouter();
  const [editOpened, { open: openEdit, close: closeEdit }] =
    useDisclosure(false);
  const [editTarget, setEditTarget] = useState<SchoolRow | null>(null);

  const renderCard = (school: SchoolRow, isRemoved: boolean) => {
    const note = school.apply_option_note?.trim();

    return (
      <div
        key={school.id}
        role="link"
        tabIndex={0}
        onClick={() => router.push(`/schools/${school.id}`)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            router.push(`/schools/${school.id}`);
          }
        }}
        style={{
          ...cardStyle,
          padding: 16,
          cursor: "pointer",
          opacity: isRemoved ? 0.6 : 1,
        }}
      >
        <Stack gap={10}>
          <Group
            justify="space-between"
            align="flex-start"
            wrap="nowrap"
            gap={12}
          >
            <SchoolLogo school={school} size={32} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: isRemoved ? ui.body : ui.ink,
                }}
              >
                {school.name}
              </div>
              <div style={{ fontSize: 12, color: ui.muted, marginTop: 2 }}>
                {school.location}
                {isRemoved && school.removal_reason
                  ? ` · ${school.removal_reason}`
                  : ""}
              </div>
            </div>
            <ActionIcon
              variant="subtle"
              size="lg"
              radius={6}
              aria-label={`Edit ${school.name}`}
              style={{ color: ui.body }}
              onClick={(event) => {
                event.stopPropagation();
                setEditTarget(school);
                openEdit();
              }}
            >
              <IconEdit size={18} />
            </ActionIcon>
          </Group>

          <Group gap={6}>
            <StatusBadge status={school.status} />
            <ApplyOptionBadge option={school.apply_option} />
            {school.duration && <GrayBadge>{school.duration}</GrayBadge>}
          </Group>

          {/* What the school offers, as the same two marks the desktop table
              gives a column each. */}
          <ProgramMarks school={school} />

          {/* No hover on touch, so the apply-option note gets its own line
              instead of the desktop tooltip. */}
          {note && (
            <div style={{ fontSize: 12, color: ui.muted, lineHeight: 1.4 }}>
              {note}
            </div>
          )}

          {offerPending(school) ? (
            <Group gap={8} wrap="nowrap">
              <span style={{ fontSize: 12, color: ui.body }}>
                Reply by {formatDate(school.offer_deadline)}
              </span>
              <DeadlineChip deadline={school.offer_deadline} status={OFFER_PENDING} />
            </Group>
          ) : school.deadline ? (
            <Group gap={8} wrap="nowrap">
              <span style={{ fontSize: 12, color: ui.body }}>
                {formatDate(school.deadline)}
              </span>
              <DeadlineChip deadline={school.deadline} status={school.status} />
            </Group>
          ) : null}
        </Stack>
      </div>
    );
  };

  return (
    <>
      {editTarget && (
        <EditSchoolDesktopModal
          opened={editOpened}
          onClose={closeEdit}
          onSchoolEdited={onSchoolChanged}
          isMobile
          schoolIdProp={editTarget.id}
          schoolNameProp={editTarget.name}
          schoolLocationProp={editTarget.location}
          schoolStatusProp={editTarget.status}
          schoolApplyOptionProp={editTarget.apply_option}
          schoolApplyOptionNoteProp={editTarget.apply_option_note}
          schoolRemovedProp={editTarget.removed}
          schoolGreProp={editTarget.gre}
          schoolRecommendationCountProp={editTarget.recommendation_count}
          schoolNonThesisOptionProp={editTarget.non_thesis_option}
          schoolProfessionalMastersProp={editTarget.professional_masters}
          schoolDurationProp={editTarget.duration}
        />
      )}

      <Stack gap={12}>
        {batchSections(activeSchools).map((section, index) => (
          <Stack key={section.key} gap={10} mt={index > 0 ? 8 : 0}>
            <div style={{ padding: "0 2px" }}>
              <BatchHeading section={section} />
            </div>
            {section.items.map((school) => renderCard(school, false))}
          </Stack>
        ))}

        {activeSchools.length === 0 && removedSchools.length === 0 && (
          <div
            style={{
              ...cardStyle,
              padding: 20,
              textAlign: "center",
              color: ui.muted,
              fontSize: 13,
            }}
          >
            {emptyLabel}
          </div>
        )}

        {removedSchools.length > 0 && (
          <div
            style={{
              borderTop: `1px solid ${ui.border}`,
              padding: "12px 2px 0",
              fontWeight: 600,
              color: ui.muted,
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              marginTop: 4,
            }}
          >
            Removed · {removedSchools.length}
          </div>
        )}

        {removedSchools.map((school) => renderCard(school, true))}
      </Stack>
    </>
  );
}

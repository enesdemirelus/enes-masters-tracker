"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { ActionIcon, Button, Group, Loader, Text, Tooltip } from "@mantine/core";
import { IconDownload, IconFileTypePdf, IconTrash, IconUpload } from "@tabler/icons-react";
import {
  errorMessage,
  formatDate,
  notifyError,
  notifySuccess,
  secondaryButtonStyle,
  ui,
} from "@/app/theme";
import { DetailCard } from "./DetailCard";

type DocumentRow = {
  id: string;
  filename: string;
  size: number;
  created_at: string;
};

const MAX_BYTES = 10 * 1024 * 1024;

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** PDFs attached to a school — acceptance letters, scholarship offers, … */
export default function DocumentsCard({ schoolId }: { schoolId: string }) {
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/schools/${schoolId}/documents`);
      if (!response.ok) throw new Error(`Failed to load documents: ${response.status}`);
      setDocuments((await response.json()) as DocumentRow[]);
    } catch (error) {
      setDocuments([]);
      notifyError("Could not load documents", errorMessage(error, "Try again later."));
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (files: File[]) => {
    const pdfs = files.filter(
      (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name)
    );
    if (pdfs.length === 0) {
      notifyError("Not a PDF", "Only PDF files can be uploaded.");
      return;
    }
    setUploading(true);
    for (const file of pdfs) {
      if (file.size > MAX_BYTES) {
        notifyError("File too large", `${file.name} is over 10 MB.`);
        continue;
      }
      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch(`/api/schools/${schoolId}/documents`, {
          method: "POST",
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof data?.error === "string" ? data.error : "Upload failed");
        }
        notifySuccess("Uploaded", `${file.name} added.`);
      } catch (error) {
        notifyError("Could not upload", errorMessage(error, `${file.name} failed.`));
      }
    }
    setUploading(false);
    await load();
  };

  const remove = async (doc: DocumentRow) => {
    setConfirmId(null);
    try {
      const response = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      setDocuments((current) => current?.filter((d) => d.id !== doc.id) ?? null);
      notifySuccess("Deleted", `${doc.filename} removed.`);
    } catch (error) {
      notifyError("Could not delete", errorMessage(error, "Try again."));
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!uploading) upload(Array.from(event.dataTransfer.files));
  };

  return (
    <DetailCard
      title="Documents"
      right={
        <Button
          size="xs"
          variant="default"
          style={secondaryButtonStyle}
          leftSection={uploading ? <Loader size={12} color={ui.muted} /> : <IconUpload size={14} stroke={1.6} />}
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          Upload PDF
        </Button>
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) upload(files);
        }}
      />

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{
          borderRadius: 8,
          outline: dragging ? `1.5px dashed ${ui.ink}` : "none",
          outlineOffset: 4,
        }}
      >
        {documents === null ? (
          <Group justify="center" py={10}>
            <Loader size="xs" color={ui.muted} />
          </Group>
        ) : documents.length === 0 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            style={{
              width: "100%",
              padding: "18px 12px",
              border: `1px dashed ${ui.inputBorder}`,
              borderRadius: 8,
              background: "transparent",
              color: ui.muted,
              fontSize: 13,
              cursor: "pointer",
              textAlign: "center",
            }}
          >
            Drop an acceptance letter or other PDF here
            <div style={{ fontSize: 11, marginTop: 2 }}>PDF only · up to 10 MB</div>
          </button>
        ) : (
          <div>
            {documents.map((doc, index) => (
              <div
                key={doc.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 0",
                  borderTop: index === 0 ? "none" : `1px solid ${ui.border}`,
                }}
              >
                <IconFileTypePdf size={22} stroke={1.4} color={ui.danger} style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <a
                    href={`/api/documents/${doc.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "block",
                      color: ui.ink,
                      fontSize: 13,
                      fontWeight: 500,
                      textDecoration: "none",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={doc.filename}
                  >
                    {doc.filename}
                  </a>
                  <Text size="xs" c={ui.muted}>
                    {formatSize(doc.size)} · {formatDate(doc.created_at)}
                  </Text>
                </div>
                {confirmId === doc.id ? (
                  <Group gap={4} wrap="nowrap">
                    <Button size="compact-xs" color="red" onClick={() => remove(doc)}>
                      Delete
                    </Button>
                    <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setConfirmId(null)}>
                      Cancel
                    </Button>
                  </Group>
                ) : (
                  <Group gap={2} wrap="nowrap">
                    <Tooltip label="Download" withArrow>
                      <ActionIcon
                        component="a"
                        href={`/api/documents/${doc.id}?download=1`}
                        variant="subtle"
                        color="gray"
                        size="sm"
                        aria-label={`Download ${doc.filename}`}
                      >
                        <IconDownload size={15} stroke={1.5} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Delete" withArrow>
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        size="sm"
                        aria-label={`Delete ${doc.filename}`}
                        onClick={() => setConfirmId(doc.id)}
                      >
                        <IconTrash size={15} stroke={1.5} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DetailCard>
  );
}
